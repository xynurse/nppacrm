import { and, eq, isNull } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { companies, eventCompanies } from "@/lib/db/schema";
import { listActiveEvents } from "./events";

export async function researchScope() {
  const { user } = await requireAdmin();
  const events = await listActiveEvents();
  const event = events.find((e) => e.id === user.activeEventId) ?? events[0];
  return { user, event };
}

export function prospects(eventId: string, id?: string) {
  return db
    .select({
      id: eventCompanies.id,
      companyId: companies.id,
      name: companies.name,
      website: companies.website,
      status: eventCompanies.status,
      context: eventCompanies.companyContext,
      relationship: eventCompanies.relationshipNotes,
    })
    .from(eventCompanies)
    .innerJoin(companies, eq(companies.id, eventCompanies.companyId))
    .where(
      and(
        eq(eventCompanies.eventId, eventId),
        id ? eq(eventCompanies.id, id) : undefined,
        isNull(eventCompanies.deletedAt),
        isNull(companies.deletedAt),
      ),
    );
}
