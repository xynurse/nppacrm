import { and, asc, desc, eq, isNull, notInArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { isUndefinedTableError } from "@/lib/db/errors";
import {
  companies,
  eventCompanies as ec,
  events,
  proposalLinks as links,
  users,
  notifications,
} from "@/lib/db/schema";
import { hashPortalToken } from "./sponsor-portal";
import { destinationSchema } from "@/lib/proposals";
import { todayInTimeZone } from "@/lib/dates";

export function proposalCompanies(eventId: string, id?: string) {
  return db
    .select({
      id: ec.id,
      name: companies.name,
      status: ec.status,
      owner: users.name,
      url: ec.proposalUrl,
      sentAt: ec.proposalSentAt,
      until: ec.proposalValidUntil,
      amount: ec.proposedAmount,
      currency: ec.currency,
    })
    .from(ec)
    .innerJoin(companies, eq(companies.id, ec.companyId))
    .leftJoin(users, eq(users.id, ec.ownerId))
    .where(
      and(
        eq(ec.eventId, eventId),
        isNull(ec.deletedAt),
        isNull(companies.deletedAt),
        id ? eq(ec.id, id) : undefined,
      ),
    )
    .orderBy(asc(companies.name));
}

export async function proposalHistory(eventId: string) {
  try {
    return await db
      .select({
        id: links.id,
        companyId: links.eventCompanyId,
        createdAt: links.createdAt,
        validUntil: links.validUntil,
        destination: links.destination,
        revokedAt: links.revokedAt,
        openCount: links.openCount,
        first: links.firstOpenedAt,
        last: links.lastOpenedAt,
      })
      .from(links)
      .innerJoin(ec, eq(ec.id, links.eventCompanyId))
      .innerJoin(companies, eq(companies.id, ec.companyId))
      .where(
        and(
          eq(ec.eventId, eventId),
          isNull(ec.deletedAt),
          isNull(companies.deletedAt),
        ),
      )
      .orderBy(desc(links.createdAt));
  } catch (e) {
    if (isUndefinedTableError(e)) return null;
    throw e;
  }
}

export async function resolveProposal(token: string, count: boolean) {
  if (!/^[A-Za-z0-9_-]{32}$/.test(token)) return null;
  try {
    const live = and(
      eq(links.tokenHash, hashPortalToken(token)),
      isNull(links.revokedAt),
      eq(events.status, "active"),
      isNull(companies.deletedAt),
      isNull(ec.deletedAt),
      notInArray(ec.status, ["declined", "past_sponsor"]),
      sql`(${ec.proposalSentAt} is null or ${ec.proposalSentAt} < ${links.createdAt} or ${ec.proposalUrl} = ${links.destination})`,
    );
    const [row] = await db
      .select({
        id: links.id,
        owner: ec.ownerId,
        name: companies.name,
        eventCompanyId: ec.id,
        url: links.destination,
        until: links.validUntil,
        timezone: events.timezone,
      })
      .from(links)
      .innerJoin(ec, eq(ec.id, links.eventCompanyId))
      .innerJoin(companies, eq(companies.id, ec.companyId))
      .innerJoin(events, eq(events.id, ec.eventId))
      .where(live)
      .limit(1);
    if (
      !row ||
      row.until < todayInTimeZone(row.timezone) ||
      !destinationSchema.safeParse(row.url).success
    )
      return null;
    if (count) {
      const [updated] = await db
        .update(links)
        .set({
          openCount: sql`${links.openCount}+1`,
          firstOpenedAt: sql`coalesce(${links.firstOpenedAt},now())`,
          lastOpenedAt: sql`now()`,
        })
        .where(and(eq(links.id, row.id), isNull(links.revokedAt)))
        .returning({ id: links.id, count: links.openCount });
      if (!updated) return null;
      if (updated.count === 1 && row.owner) {
        await db
          .insert(notifications)
          .values({
            userId: row.owner,
            type: "proposal.open",
            title: "Proposal link opened",
            body: row.name,
            entityType: "proposal_link",
            entityId: row.id,
            href: `/proposals?company=${row.eventCompanyId}`,
          })
          .catch(() => undefined);
      }
    }
    return new URL(row.url);
  } catch (e) {
    if (isUndefinedTableError(e)) return null;
    throw e;
  }
}
