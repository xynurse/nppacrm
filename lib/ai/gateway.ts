import type { LanguageModel } from "ai";
import {
  directAnthropicId,
  normalizeModelId,
  WATCH_DEFAULT_MODEL,
  type AiAccess,
  type AiFeature,
} from "@/lib/ai/models";
import { env } from "@/lib/env";

/**
 * Which credentials this deployment has:
 *  1. AI_GATEWAY_API_KEY, or VERCEL_OIDC_TOKEN (injected by `vercel env pull`
 *     locally or when the deployment has OIDC wired) → AI Gateway
 *  2. ANTHROPIC_API_KEY → the Anthropic API directly
 *
 * Do NOT treat bare `process.env.VERCEL` as configured — that made every
 * production deploy report "AI ready" and route through the Gateway with no
 * key, while ignoring a user-supplied ANTHROPIC_API_KEY.
 */
export function aiAccess(): AiAccess {
  if (env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN) return "gateway";
  if (env.ANTHROPIC_API_KEY) return "anthropic";
  return "none";
}

export function aiConfigurationStatus(): {
  ok: boolean;
  reason?: string;
} {
  if (aiAccess() !== "none") return { ok: true };
  return {
    ok: false,
    reason:
      "AI is not configured. Set AI_GATEWAY_API_KEY (Vercel → AI tab) or ANTHROPIC_API_KEY.",
  };
}

/** Model used until an admin picks one. Override with AI_MODEL_ID. */
export function defaultModelId(feature?: AiFeature): string {
  return feature === "watch"
    ? WATCH_DEFAULT_MODEL
    : normalizeModelId(env.AI_MODEL_ID);
}

/** AI SDK model for a "provider/model" id, using whichever key is set. */
export async function resolveModel(modelId: string): Promise<LanguageModel> {
  const access = aiAccess();
  // AI SDK v6 sends plain "provider/model" strings through the Gateway.
  if (access === "gateway") return normalizeModelId(modelId);

  const direct = directAnthropicId(modelId);
  if (access === "anthropic" && direct) {
    const { anthropic } = await import("@ai-sdk/anthropic");
    return anthropic(direct);
  }
  throw new Error(
    access === "none"
      ? "No AI credentials available. Set AI_GATEWAY_API_KEY or ANTHROPIC_API_KEY."
      : `${modelId} needs AI Gateway. Set AI_GATEWAY_API_KEY.`,
  );
}
