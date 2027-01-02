import { and, eq, isNull, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { isUndefinedTableError } from "@/lib/db/errors";
import {
  representativeRequests as requests,
  companies,
  eventCompanies as ec,
  sponsorPortalLinks as links,
} from "@/lib/db/schema";

export async function pendingRepresentatives(eventId: string) {
  try {
    return await db
      .select({
        id: requests.id,
        name: companies.name,
        names: requests.names,
        current: ec.repNames,
        submitted: requests.submittedAt,
      })
      .from(requests)
      .innerJoin(links, eq(links.id, requests.linkId))
      .innerJoin(ec, eq(ec.id, links.eventCompanyId))
      .innerJoin(companies, eq(companies.id, ec.companyId))
      .where(
        and(
          eq(ec.eventId, eventId),
          isNull(ec.deletedAt),
          isNull(companies.deletedAt),
          isNull(links.revokedAt),
          isNull(links.deletedAt),
          inArray(ec.status, ["committed", "confirmed"]),
        ),
      )
      .orderBy(requests.submittedAt);
  } catch (e) {
    if (isUndefinedTableError(e)) return [];
    throw e;
  }
}
export async function hasRequest(linkId: string) {
  try {
    const [row] = await db
      .select({ id: requests.id })
      .from(requests)
      .where(eq(requests.linkId, linkId));
    return !!row;
  } catch (e) {
    if (isUndefinedTableError(e)) return null;
    throw e;
  }
}
