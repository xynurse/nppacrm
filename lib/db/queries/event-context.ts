import { and, asc, eq, isNull } from "drizzle-orm";
import type { EventContext } from "@/lib/ai/event-context";
import { db } from "@/lib/db";
import { getApprovedBrief } from "@/lib/db/queries/event-briefs";
import { events, prospectuses, sponsorshipTiers } from "@/lib/db/schema";

/** Everything the AI features may know about an event. */
export async function getEventContext(eventId: string): Promise<
  | (EventContext & {
      prospectus: { id: string; textContent: string } | null;
    })
  | null
> {
  const [[event], tiers, [prospectus], brief] = await Promise.all([
    db
      .select({
        name: events.name,
        startDate: events.startDate,
        endDate: events.endDate,
        location: events.location,
        description: events.description,
        goals: events.goals,
        attendeeGoal: events.attendeeGoal,
      })
      .from(events)
      .where(eq(events.id, eventId))
      .limit(1),
    db
      .select({
        name: sponsorshipTiers.name,
        suggestedAmount: sponsorshipTiers.suggestedAmount,
      })
      .from(sponsorshipTiers)
      .where(eq(sponsorshipTiers.eventId, eventId))
      .orderBy(asc(sponsorshipTiers.displayOrder)),
    db
      .select({ id: prospectuses.id, textContent: prospectuses.textContent })
      .from(prospectuses)
      .where(
        and(eq(prospectuses.eventId, eventId), isNull(prospectuses.deletedAt)),
      )
      .limit(1),
    getApprovedBrief(eventId),
  ]);
  return event ? { event, tiers, brief, prospectus: prospectus ?? null } : null;
}
