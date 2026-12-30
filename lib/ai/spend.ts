import { and, gte, inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { isUndefinedTableError } from "@/lib/db/errors";
import { agentRuns, aiUsage, auditLog, enrichmentJobs } from "@/lib/db/schema";
import { env } from "@/lib/env";
import type { AiSettings } from "@/lib/schemas/ai-settings";

function startOfDayUtc(): Date {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

/** Every model call, from `ai_usage`. Zero until migration 0020 is applied. */
async function meteredSpend(since: Date): Promise<number> {
  try {
    const [row] = await db
      .select({ total: sql<string>`coalesce(sum(${aiUsage.costUsd}), 0)` })
      .from(aiUsage)
      .where(gte(aiUsage.createdAt, since));
    return Number(row?.total ?? 0);
  } catch (err) {
    if (isUndefinedTableError(err)) return 0;
    throw err;
  }
}

/** Costs kept on job, run and audit rows. The only record before 0020. */
async function recordedSpend(since: Date): Promise<number> {
  const [[jobs], [agents], [audited]] = await Promise.all([
    db
      .select({
        total: sql<string>`coalesce(sum(${enrichmentJobs.costUsd}), 0)`,
      })
      .from(enrichmentJobs)
      .where(gte(enrichmentJobs.createdAt, since)),
    db
      .select({
        total: sql<string>`coalesce(sum(${agentRuns.costUsd}), 0)`,
      })
      .from(agentRuns)
      .where(gte(agentRuns.createdAt, since)),
    db
      .select({
        total: sql<string>`coalesce(sum((${auditLog.changes}->>'costUsd')::numeric), 0)`,
      })
      .from(auditLog)
      .where(
        and(
          inArray(auditLog.action, [
            "ai.nl_update_propose",
            "ai.test",
            "email.draft",
          ]),
          gte(auditLog.createdAt, since),
        ),
      ),
  ]);
  return (
    Number(jobs?.total ?? 0) +
    Number(agents?.total ?? 0) +
    Number(audited?.total ?? 0)
  );
}

/** An admin can lower the cap; the environment sets the most it can be. */
export function effectiveCapUsd(settings: Pick<AiSettings, "global">): number {
  return Math.min(
    settings.global.dailyCapUsd ?? env.AI_DAILY_SPEND_CAP_USD,
    env.AI_DAILY_SPEND_CAP_USD,
  );
}

/** Spend since midnight UTC against the daily cap. */
export async function checkSpendCap(
  settings: Pick<AiSettings, "global">,
): Promise<{ ok: boolean; spentUsd: number; capUsd: number }> {
  const since = startOfDayUtc();
  const [metered, recorded] = await Promise.all([
    meteredSpend(since),
    recordedSpend(since),
  ]);
  // The two overlap, so take the larger instead of adding them.
  const spentUsd = Math.max(metered, recorded);
  const capUsd = effectiveCapUsd(settings);
  return { ok: spentUsd < capUsd, spentUsd, capUsd };
}
