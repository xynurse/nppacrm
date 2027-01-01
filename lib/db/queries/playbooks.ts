import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { isUndefinedTableError } from "@/lib/db/errors";
import {
  companies,
  eventCompanies,
  outreachPlaybooks as books,
} from "@/lib/db/schema";
import { listActiveEvents } from "./events";
import type { Playbook } from "@/lib/playbooks";

export async function playbookEvent(activeId?: string | null) {
  const events = await listActiveEvents();
  return events.find((e) => e.id === activeId) ?? events[0];
}

export async function eventPlaybooks(
  eventId: string,
): Promise<Playbook[] | null> {
  try {
    return await db
      .select({
        id: books.id,
        name: books.name,
        description: books.description,
        steps: books.steps,
      })
      .from(books)
      .where(and(eq(books.eventId, eventId), isNull(books.archivedAt)))
      .orderBy(books.name);
  } catch (error) {
    if (isUndefinedTableError(error)) return null;
    throw error;
  }
}

export function playbookCompanies(eventId: string, id?: string) {
  return db
    .select({ id: eventCompanies.id, name: companies.name })
    .from(eventCompanies)
    .innerJoin(companies, eq(companies.id, eventCompanies.companyId))
    .where(
      and(
        eq(eventCompanies.eventId, eventId),
        isNull(eventCompanies.deletedAt),
        isNull(companies.deletedAt),
        id ? eq(eventCompanies.id, id) : undefined,
      ),
    )
    .orderBy(companies.name);
}
