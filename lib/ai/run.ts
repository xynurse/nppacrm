import {
  generateObject,
  generateText,
  NoObjectGeneratedError,
  type LanguageModel,
  type LanguageModelUsage,
  type SystemModelMessage,
} from "ai";
import type { z } from "zod";
import {
  aiAccess,
  aiConfigurationStatus,
  defaultModelId,
  resolveModel,
} from "@/lib/ai/gateway";
import {
  AI_FEATURES,
  calculateCostUsd,
  isModelReachable,
  type AiFeature,
  type TokenUsage,
} from "@/lib/ai/models";
import { checkSpendCap } from "@/lib/ai/spend";
import { db } from "@/lib/db";
import { isUndefinedTableError } from "@/lib/db/errors";
import { getAiSettings } from "@/lib/db/queries/ai-settings";
import { aiUsage } from "@/lib/db/schema";

/** Per attempt. Two attempts still fit in Vercel's 300s limit. */
const ATTEMPT_TIMEOUT_MS = 140_000;
/** Newer models count their thinking against this, so leave plenty of room. */
const MAX_OUTPUT_TOKENS = 16_000;

type Gate =
  | { ok: true; model: string; backupModel: string | null }
  | { ok: false; error: string };

/**
 * May this feature call a model now, and which one? Checks credentials, the
 * admin on/off switch and the daily cap. `runAiObject`/`runAiText` call it
 * themselves; call it first only to fail before creating a job row.
 */
export async function aiGate(feature: AiFeature): Promise<Gate> {
  const config = aiConfigurationStatus();
  if (!config.ok) return { ok: false, error: config.reason! };

  const settings = await getAiSettings();
  const { enabled, model } = settings.features[feature];
  if (!enabled) {
    const label = AI_FEATURES.find((f) => f.key === feature)!.label;
    return { ok: false, error: `${label} is turned off in Admin → AI settings.` };
  }

  const cap = await checkSpendCap(settings);
  if (!cap.ok) {
    return {
      ok: false,
      error: `Daily AI spend cap reached ($${cap.spentUsd.toFixed(2)} of $${cap.capUsd.toFixed(2)}). It resets at midnight UTC.`,
    };
  }

  const access = aiAccess();
  const chosen =
    model && isModelReachable(model, access) ? model : defaultModelId(feature);
  const { backupModel } = settings.global;
  return {
    ok: true,
    model: chosen,
    backupModel:
      backupModel && backupModel !== chosen && isModelReachable(backupModel, access)
        ? backupModel
        : null,
  };
}

function toTokenUsage(u: LanguageModelUsage | undefined): TokenUsage {
  return {
    promptTokens: u?.inputTokens ?? 0,
    cachedPromptTokens:
      u?.inputTokenDetails?.cacheReadTokens ?? u?.cachedInputTokens ?? 0,
    cacheWriteTokens: u?.inputTokenDetails?.cacheWriteTokens ?? 0,
    completionTokens: u?.outputTokens ?? 0,
  };
}

/** Best effort: a lost log row must not fail work the user already paid for. */
async function logUsage(row: {
  feature: string;
  model: string;
  userId: string | null;
  eventId: string | null;
  usage: TokenUsage;
  costUsd: number;
  error?: string;
}) {
  try {
    await db.insert(aiUsage).values({
      feature: row.feature,
      model: row.model,
      userId: row.userId,
      eventId: row.eventId,
      promptTokens: row.usage.promptTokens,
      cachedPromptTokens: row.usage.cachedPromptTokens,
      completionTokens: row.usage.completionTokens,
      costUsd: row.costUsd.toFixed(6),
      error: row.error?.slice(0, 500) ?? null,
    });
  } catch (err) {
    if (!isUndefinedTableError(err)) console.error("ai_usage insert failed", err);
  }
}

type CallOptions = {
  system: string;
  prompt: string;
  userId: string | null;
  eventId?: string | null;
  abortSignal?: AbortSignal;
};

type AiResult<T> = {
  value: T;
  model: string;
  usage: TokenUsage;
  costUsd: number;
};

type SharedArgs = {
  model: LanguageModel;
  system: SystemModelMessage;
  prompt: string;
  maxOutputTokens: number;
  abortSignal: AbortSignal;
  providerOptions: {
    anthropic: { structuredOutputMode?: "outputFormat" };
    openai: { strictJsonSchema: boolean };
  };
};

async function attempt<T>(
  logAs: string,
  modelId: string,
  opts: CallOptions,
  call: (
    args: SharedArgs,
  ) => Promise<{ value: T; usage: LanguageModelUsage }>,
): Promise<AiResult<T>> {
  const log = {
    feature: logAs,
    model: modelId,
    userId: opts.userId,
    eventId: opts.eventId ?? null,
  };
  const timeout = AbortSignal.timeout(ATTEMPT_TIMEOUT_MS);
  try {
    const { value, usage: raw } = await call({
      model: await resolveModel(modelId),
      // The breakpoint sits on the system prompt because that is the part
      // repeated between calls; the user prompt differs every time.
      system: {
        role: "system",
        content: opts.system,
        providerOptions: { anthropic: { cacheControl: { type: "ephemeral" } } },
      },
      prompt: opts.prompt,
      maxOutputTokens: MAX_OUTPUT_TOKENS,
      abortSignal: opts.abortSignal
        ? AbortSignal.any([opts.abortSignal, timeout])
        : timeout,
      providerOptions: {
        // The installed Anthropic provider doesn't know the newest models and
        // would force a tool call, which they reject.
        anthropic:
          aiAccess() === "anthropic"
            ? { structuredOutputMode: "outputFormat" }
            : {},
        // Our schemas have optional fields, which strict mode refuses.
        openai: { strictJsonSchema: false },
      },
    });
    const usage = toTokenUsage(raw);
    const costUsd = calculateCostUsd(modelId, usage);
    await logUsage({ ...log, usage, costUsd });
    return { value, model: modelId, usage, costUsd };
  } catch (err) {
    // Output that failed validation was still generated and billed.
    const usage = toTokenUsage(
      NoObjectGeneratedError.isInstance(err) ? err.usage : undefined,
    );
    await logUsage({
      ...log,
      usage,
      costUsd: calculateCostUsd(modelId, usage),
      error: err instanceof Error ? err.message : String(err),
    });
    throw err;
  }
}

async function runFeature<T>(
  feature: AiFeature,
  opts: CallOptions,
  call: Parameters<typeof attempt<T>>[3],
): Promise<AiResult<T>> {
  const gate = await aiGate(feature);
  if (!gate.ok) throw new Error(gate.error);
  try {
    return await attempt(feature, gate.model, opts, call);
  } catch (err) {
    if (!gate.backupModel || opts.abortSignal?.aborted) throw err;
    return attempt(feature, gate.backupModel, opts, call);
  }
}

function objectCall<S extends z.ZodType>(schema: S) {
  return async (args: SharedArgs) => {
    const { object, usage } = await generateObject({ ...args, schema });
    return { value: object as z.infer<S>, usage };
  };
}

/** Structured output from the feature's configured model, metered. */
export function runAiObject<S extends z.ZodType>(
  feature: AiFeature,
  schema: S,
  opts: CallOptions,
): Promise<AiResult<z.infer<S>>> {
  return runFeature(feature, opts, objectCall(schema));
}

/** Plain text from the feature's configured model, metered. */
export function runAiText(
  feature: AiFeature,
  opts: CallOptions,
): Promise<AiResult<string>> {
  return runFeature(feature, opts, async (args) => {
    const { text, usage } = await generateText(args);
    if (!text.trim()) throw new Error("The model returned an empty reply.");
    return { value: text, usage };
  });
}

/** One small structured call to a specific model, with no backup. */
export async function testModel<S extends z.ZodType>(
  modelId: string,
  schema: S,
  opts: CallOptions,
) {
  const config = aiConfigurationStatus();
  if (!config.ok) throw new Error(config.reason);
  const cap = await checkSpendCap(await getAiSettings());
  if (!cap.ok) throw new Error("Daily AI spend cap reached.");
  return attempt("test", modelId, opts, objectCall(schema));
}
