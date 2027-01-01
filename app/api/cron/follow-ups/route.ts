import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { isUndefinedTableError } from "@/lib/db/errors";
import { followUpRules } from "@/lib/db/schema";
import { createFollowUps } from "@/lib/db/queries/follow-ups";
import { env } from "@/lib/env";

export const maxDuration = 300;
export async function GET(req: Request) {
  if (
    !env.CRON_SECRET ||
    req.headers.get("authorization") !== `Bearer ${env.CRON_SECRET}`
  )
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const rules = await db
      .select()
      .from(followUpRules)
      .where(eq(followUpRules.enabled, true));
    let created = 0;
    for (const rule of rules)
      created += await createFollowUps(rule.eventId, rule.delayDays, null);
    return Response.json({ events: rules.length, created });
  } catch (e) {
    if (isUndefinedTableError(e))
      return Response.json({ skipped: "Migration 0023 pending" });
    throw e;
  }
}
