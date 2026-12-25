import { createHash } from "node:crypto";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  companies,
  eventCompanies,
  events,
  prospectuses,
  sponsorPortalLinks,
  sponsorshipTiers,
} from "@/lib/db/schema";

export const PORTAL_ELIGIBLE_STATUSES = ["confirmed", "committed"] as const;

export type SponsorPortalLinkMeta = {
  id: string;
  eventCompanyId: string;
  tokenPrefix: string;
  createdAt: Date;
  lastAccessedAt: Date | null;
};

export type SponsorPortalView = {
  linkId: string;
  companyName: string;
  eventName: string;
  eventStartDate: string | null;
  eventEndDate: string | null;
  eventLocation: string | null;
  status: string;
  tierName: string | null;
  tierColor: string | null;
  confirmedAmount: string | null;
  currency: string;
  agreementSignedAt: Date | null;
  invoiceSentAt: Date | null;
  paidAt: Date | null;
  boothNumber: string | null;
  repNames: string | null;
  proposalUrl: string | null;
  prospectus: {
    fileName: string;
    blobUrl: string;
    fileSize: number;
  } | null;
};

export function hashPortalToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export async function getActivePortalLinkMeta(
  eventCompanyId: string,
): Promise<SponsorPortalLinkMeta | null> {
  const [row] = await db
    .select({
      id: sponsorPortalLinks.id,
      eventCompanyId: sponsorPortalLinks.eventCompanyId,
      tokenPrefix: sponsorPortalLinks.tokenPrefix,
      createdAt: sponsorPortalLinks.createdAt,
      lastAccessedAt: sponsorPortalLinks.lastAccessedAt,
    })
    .from(sponsorPortalLinks)
    .where(
      and(
        eq(sponsorPortalLinks.eventCompanyId, eventCompanyId),
        isNull(sponsorPortalLinks.deletedAt),
        isNull(sponsorPortalLinks.revokedAt),
      ),
    )
    .limit(1);
  return row ?? null;
}

export async function getSponsorPortalByToken(
  token: string,
): Promise<SponsorPortalView | null> {
  const tokenHash = hashPortalToken(token);

  const [row] = await db
    .select({
      linkId: sponsorPortalLinks.id,
      companyName: companies.name,
      eventName: events.name,
      eventStartDate: events.startDate,
      eventEndDate: events.endDate,
      eventLocation: events.location,
      status: eventCompanies.status,
      tierName: sponsorshipTiers.name,
      tierColor: sponsorshipTiers.color,
      confirmedAmount: eventCompanies.confirmedAmount,
      currency: eventCompanies.currency,
      agreementSignedAt: eventCompanies.agreementSignedAt,
      invoiceSentAt: eventCompanies.invoiceSentAt,
      paidAt: eventCompanies.paidAt,
      boothNumber: eventCompanies.boothNumber,
      repNames: eventCompanies.repNames,
      proposalUrl: eventCompanies.proposalUrl,
      eventId: eventCompanies.eventId,
    })
    .from(sponsorPortalLinks)
    .innerJoin(
      eventCompanies,
      eq(eventCompanies.id, sponsorPortalLinks.eventCompanyId),
    )
    .innerJoin(companies, eq(companies.id, eventCompanies.companyId))
    .innerJoin(events, eq(events.id, eventCompanies.eventId))
    .leftJoin(
      sponsorshipTiers,
      eq(sponsorshipTiers.id, eventCompanies.confirmedTierId),
    )
    .where(
      and(
        eq(sponsorPortalLinks.tokenHash, tokenHash),
        isNull(sponsorPortalLinks.deletedAt),
        isNull(sponsorPortalLinks.revokedAt),
        isNull(eventCompanies.deletedAt),
        isNull(companies.deletedAt),
        inArray(eventCompanies.status, [...PORTAL_ELIGIBLE_STATUSES]),
      ),
    )
    .limit(1);

  if (!row) return null;

  const [prospectus] = await db
    .select({
      fileName: prospectuses.fileName,
      blobUrl: prospectuses.blobUrl,
      fileSize: prospectuses.fileSize,
    })
    .from(prospectuses)
    .where(
      and(eq(prospectuses.eventId, row.eventId), isNull(prospectuses.deletedAt)),
    )
    .limit(1);

  return {
    linkId: row.linkId,
    companyName: row.companyName,
    eventName: row.eventName,
    eventStartDate: row.eventStartDate,
    eventEndDate: row.eventEndDate,
    eventLocation: row.eventLocation,
    status: row.status,
    tierName: row.tierName,
    tierColor: row.tierColor,
    confirmedAmount: row.confirmedAmount,
    currency: row.currency,
    agreementSignedAt: row.agreementSignedAt,
    invoiceSentAt: row.invoiceSentAt,
    paidAt: row.paidAt,
    boothNumber: row.boothNumber,
    repNames: row.repNames,
    // Rendered as a public href; older rows predate the http(s)-only check.
    proposalUrl:
      row.proposalUrl && /^https?:\/\//i.test(row.proposalUrl)
        ? row.proposalUrl
        : null,
    prospectus: prospectus
      ? {
          fileName: prospectus.fileName,
          blobUrl: prospectus.blobUrl,
          fileSize: prospectus.fileSize,
        }
      : null,
  };
}

export async function touchPortalLinkAccess(linkId: string): Promise<void> {
  await db
    .update(sponsorPortalLinks)
    .set({ lastAccessedAt: new Date() })
    .where(eq(sponsorPortalLinks.id, linkId));
}
