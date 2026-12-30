"use server";

import { z } from "zod";
import { aiAccess } from "@/lib/ai/gateway";
import { AI_FEATURE_KEYS, isModelReachable } from "@/lib/ai/models";
import { testModel } from "@/lib/ai/run";
import { auditInsert, auditRows, recordAudit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { runAtomic } from "@/lib/db/batch";
import { isUndefinedTableError } from "@/lib/db/errors";
import { getAiSettings } from "@/lib/db/queries/ai-settings";
import { aiSettings } from "@/lib/db/schema";
import { env } from "@/lib/env";
import { aiSettingsSchema } from "@/lib/schemas/ai-settings";

type Result<T = unknown> = ({ ok: true } & T) | { ok: false; error: string };

export async function saveAiSettings(raw: unknown): Promise<Result> {
  const session = await requireAdmin();
  const parsed = aiSettingsSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }
  const next = parsed.data;

  const ceiling = env.AI_DAILY_SPEND_CAP_USD;
  if (next.global.dailyCapUsd !== null && next.global.dailyCapUsd > ceiling) {
    return {
      ok: false,
      error: `The daily cap can't go above $${ceiling.toFixed(2)}. Raise AI_DAILY_SPEND_CAP_USD in Vercel first.`,
    };
  }

  const current = await getAiSettings();
  const entries: [string, Record<string, unknown>, Record<string, unknown>][] = [
    ...AI_FEATURE_KEYS.map(
      (key) =>
        [key, current.features[key], next.features[key]] as [
          string,
          Record<string, unknown>,
          Record<string, unknown>,
        ],
    ),
    ["global", current.global, next.global],
  ];
  const changed = entries.filter(([, from, to]) =>
    Object.keys(to).some((k) => from[k] !== to[k]),
  );
  if (changed.length === 0) return { ok: true };

  const updatedAt = new Date();
  const updatedBy = session.user.id;
  try {
    await runAtomic([
      ...changed.map(([key, , value]) =>
        db
          .insert(aiSettings)
          .values({ key, value, updatedBy, updatedAt })
          .onConflictDoUpdate({
            target: aiSettings.key,
            set: { value, updatedBy, updatedAt },
          }),
      ),
      auditInsert(
        await auditRows(
          changed.map(([key, from, to]) => ({
            userId: updatedBy,
            action: "ai.settings_update",
            entityType: "aiSettings",
            entityId: key,
            changes: { from, to },
          })),
        ),
      ),
    ]);
  } catch (err) {
    if (isUndefinedTableError(err)) {
      return { ok: false, error: "Apply database migration 0020 first." };
    }
    throw err;
  }

  return { ok: true };
}

const testSchema = z.object({ model: z.string().min(1).max(200) });

/** Ask a model for one tiny structured answer to prove key, id and format. */
export async function testAiModel(
  raw: unknown,
): Promise<Result<{ ms: number; costUsd: number }>> {
  const session = await requireAdmin();
  const parsed = testSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Invalid input" };
  const { model } = parsed.data;
  if (!isModelReachable(model, aiAccess())) {
    return { ok: false, error: "No key is set for this model's provider." };
  }

  const started = Date.now();
  try {
    const { costUsd } = await testModel(
      model,
      z.object({ reply: z.string() }),
      {
        system: "You are checking that a connection works.",
        prompt: 'Set "reply" to the word ready.',
        userId: session.user.id,
      },
    );
    await recordAudit({
      userId: session.user.id,
      action: "ai.test",
      entityType: "aiSettings",
      entityId: "test",
      changes: { model, costUsd },
    });
      return { ok: true, ms: Date.now() - started, costUsd };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Test failed",
    };
  }
}
