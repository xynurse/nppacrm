import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { isUndefinedTableError } from "@/lib/db/errors";
import { eventBriefs, users } from "@/lib/db/schema";
import type { EventBrief } from "@/lib/schemas/event-brief";

export type EventBriefRow = {
  content: EventBrief;
  prospectusId: string | null;
  updatedAt: Date;
  updatedByName: string | null;
};

/** `ready` is false until migration 0021 is applied. */
export async function getEventBriefs(eventId: string): Promise<{
  ready: boolean;
  draft: EventBriefRow | null;
  approved: EventBriefRow | null;
}> {
  try {
    const rows = await db
      .select({
        status: eventBriefs.status,
        content: eventBriefs.content,
        prospectusId: eventBriefs.prospectusId,
        updatedAt: eventBriefs.updatedAt,
        updatedByName: users.name,
      })
      .from(eventBriefs)
      .leftJoin(users, eq(users.id, eventBriefs.updatedBy))
      .where(eq(eventBriefs.eventId, eventId));
    const pick = (status: "draft" | "approved") =>
      rows.find((r) => r.status === status) ?? null;
    return { ready: true, draft: pick("draft"), approved: pick("approved") };
  } catch (err) {
    if (!isUndefinedTableError(err)) throw err;
    return { ready: false, draft: null, approved: null };
  }
}

/** The only brief other AI features may use. */
export async function getApprovedBrief(
  eventId: string,
): Promise<EventBrief | null> {
  return (await getEventBriefs(eventId)).approved?.content ?? null;
}
