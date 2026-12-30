import { and, desc, gte, isNotNull, sql } from "drizzle-orm";
import { AI_FEATURE_KEYS, type AiFeature } from "@/lib/ai/models";
import { db } from "@/lib/db";
import { isUndefinedTableError } from "@/lib/db/errors";
import { aiSettings, aiUsage } from "@/lib/db/schema";
import {
  featureSettingSchema,
  globalSettingSchema,
  type AiSettings,
} from "@/lib/schemas/ai-settings";

/** Saved settings over defaults. Before migration 0020 it's all defaults. */
export async function getAiSettings(): Promise<
  AiSettings & { ready: boolean }
> {
  let rows: { key: string; value: unknown }[] = [];
  let ready = true;
  try {
    rows = await db
      .select({ key: aiSettings.key, value: aiSettings.value })
      .from(aiSettings);
  } catch (err) {
    if (!isUndefinedTableError(err)) throw err;
    ready = false;
  }

  const saved = new Map(rows.map((r) => [r.key, r.value]));
  const features = Object.fromEntries(
    AI_FEATURE_KEYS.map((key) => {
      const value = saved.get(key);
      const parsed = featureSettingSchema.safeParse(value);
      if (parsed.success) return [key, parsed.data];
      // A model that has since left the list falls back to the default, but
      // a feature an admin switched off must stay off.
      const off = (value as { enabled?: unknown } | undefined)?.enabled === false;
      return [key, { enabled: !off, model: null }];
    }),
  ) as Record<AiFeature, AiSettings["features"][AiFeature]>;

  const savedGlobal = saved.get("global") as
    | { dailyCapUsd?: unknown; backupModel?: unknown }
    | undefined;
  const cap = globalSettingSchema.shape.dailyCapUsd.safeParse(
    savedGlobal?.dailyCapUsd,
  );
  const backup = globalSettingSchema.shape.backupModel.safeParse(
    savedGlobal?.backupModel,
  );
  return {
    ready,
    features,
    global: {
      dailyCapUsd: cap.success ? cap.data : null,
      backupModel: backup.success ? backup.data : null,
    },
  };
}

/** Usage summary for the admin page. Days are UTC, like the daily cap. */
export async function getAiUsageSummary() {
  const since = (days: number) => {
    const d = new Date();
    d.setUTCHours(0, 0, 0, 0);
    d.setUTCDate(d.getUTCDate() - (days - 1));
    return d;
  };
  const day = sql<string>`to_char(${aiUsage.createdAt} at time zone 'UTC', 'YYYY-MM-DD')`;
  const cost = sql<number>`sum(${aiUsage.costUsd})::float8`;
  const calls = sql<number>`count(*)::int`;
  const failed = sql<number>`count(${aiUsage.error})::int`;

  const [byDay, byFeature, errors] = await Promise.all([
    db
      .select({ day, calls, failed, cost })
      .from(aiUsage)
      .where(gte(aiUsage.createdAt, since(7)))
      .groupBy(sql`1`)
      .orderBy(sql`1 desc`),
    db
      .select({
        feature: aiUsage.feature,
        model: aiUsage.model,
        calls,
        failed,
        cost,
      })
      .from(aiUsage)
      .where(gte(aiUsage.createdAt, since(30)))
      .groupBy(aiUsage.feature, aiUsage.model)
      .orderBy(desc(cost)),
    db
      .select({
        id: aiUsage.id,
        feature: aiUsage.feature,
        model: aiUsage.model,
        error: aiUsage.error,
        createdAt: aiUsage.createdAt,
      })
      .from(aiUsage)
      .where(and(isNotNull(aiUsage.error), gte(aiUsage.createdAt, since(30))))
      .orderBy(desc(aiUsage.createdAt))
      .limit(10),
  ]);
  return { byDay, byFeature, errors };
}

export type AiUsageSummary = Awaited<ReturnType<typeof getAiUsageSummary>>;
