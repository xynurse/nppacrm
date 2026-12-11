"use server";

import { randomBytes } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import { recordAudit } from "@/lib/audit";
import { db } from "@/lib/db";
import { eventCompanies, sponsorPortalLinks } from "@/lib/db/schema";
import {
  getActivePortalLinkMeta,
  hashPortalToken,
  PORTAL_ELIGIBLE_STATUSES,
} from "@/lib/db/queries/sponsor-portal";
import { eventCompanyIdSchema } from "@/lib/schemas/sponsor-portal";

type ActionResult<T = unknown> =
  | ({ ok: true } & T)
  | { ok: false; error: string };

function mintRawToken(): string {
  return randomBytes(24).toString("base64url");
}

async function loadEligibleEventCompany(eventCompanyId: string) {
  const [row] = await db
    .select({
      id: eventCompanies.id,
      eventId: eventCompanies.eventId,
      status: eventCompanies.status,
    })
    .from(eventCompanies)
    .where(
      and(
        eq(eventCompanies.id, eventCompanyId),
        isNull(eventCompanies.deletedAt),
      ),
    )
    .limit(1);
  return row ?? null;
}

export async function getSponsorPortalLinkStatus(
  raw: unknown,
): Promise<
  ActionResult<{
    link: {
      id: string;
      tokenPrefix: string;
      createdAt: string;
      lastAccessedAt: string | null;
    } | null;
  }>
> {
  await requireSession();
  const parsed = eventCompanyIdSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Invalid input" };

  const link = await getActivePortalLinkMeta(parsed.data.eventCompanyId);
  if (!link) return { ok: true, link: null };
  return {
    ok: true,
    link: {
      id: link.id,
      tokenPrefix: link.tokenPrefix,
      createdAt: link.createdAt.toISOString(),
      lastAccessedAt: link.lastAccessedAt?.toISOString() ?? null,
    },
  };
}

export async function createSponsorPortalLink(
  raw: unknown,
): Promise<
  ActionResult<{
    path: string;
    tokenPrefix: string;
    createdAt: string;
  }>
> {
  const session = await requireSession();
  const parsed = eventCompanyIdSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Invalid input" };

  const ec = await loadEligibleEventCompany(parsed.data.eventCompanyId);
  if (!ec) return { ok: false, error: "Prospect not found" };
  if (
    !(PORTAL_ELIGIBLE_STATUSES as readonly string[]).includes(ec.status)
  ) {
    return {
      ok: false,
      error: "Portal links are only for committed or confirmed sponsors.",
    };
  }

  const existing = await getActivePortalLinkMeta(ec.id);
  if (existing) {
    return {
      ok: false,
      error: "A portal link already exists. Revoke or regenerate it.",
    };
  }

  const token = mintRawToken();
  const id = crypto.randomUUID();
  const now = new Date();

  await db.insert(sponsorPortalLinks).values({
    id,
    eventCompanyId: ec.id,
    tokenHash: hashPortalToken(token),
    tokenPrefix: token.slice(0, 8),
    createdBy: session.user.id,
    createdAt: now,
  });

  await recordAudit({
    userId: session.user.id,
    eventId: ec.eventId,
    action: "sponsorPortal.create",
    entityType: "sponsorPortalLink",
    entityId: id,
    changes: {
      eventCompanyId: ec.id,
      tokenPrefix: token.slice(0, 8),
    },
  });

  revalidatePath("/companies");
  revalidatePath("/fulfillment");
  return {
    ok: true,
    path: `/sponsor/${token}`,
    tokenPrefix: token.slice(0, 8),
    createdAt: now.toISOString(),
  };
}

export async function regenerateSponsorPortalLink(
  raw: unknown,
): Promise<
  ActionResult<{
    path: string;
    tokenPrefix: string;
    createdAt: string;
  }>
> {
  const session = await requireSession();
  const parsed = eventCompanyIdSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Invalid input" };

  const ec = await loadEligibleEventCompany(parsed.data.eventCompanyId);
  if (!ec) return { ok: false, error: "Prospect not found" };
  if (
    !(PORTAL_ELIGIBLE_STATUSES as readonly string[]).includes(ec.status)
  ) {
    return {
      ok: false,
      error: "Portal links are only for committed or confirmed sponsors.",
    };
  }

  const existing = await getActivePortalLinkMeta(ec.id);
  const now = new Date();

  if (existing) {
    await db
      .update(sponsorPortalLinks)
      .set({ revokedAt: now, deletedAt: now })
      .where(eq(sponsorPortalLinks.id, existing.id));

    await recordAudit({
      userId: session.user.id,
      eventId: ec.eventId,
      action: "sponsorPortal.revoke",
      entityType: "sponsorPortalLink",
      entityId: existing.id,
      changes: { reason: "regenerate", eventCompanyId: ec.id },
    });
  }

  const token = mintRawToken();
  const id = crypto.randomUUID();

  await db.insert(sponsorPortalLinks).values({
    id,
    eventCompanyId: ec.id,
    tokenHash: hashPortalToken(token),
    tokenPrefix: token.slice(0, 8),
    createdBy: session.user.id,
    createdAt: now,
  });

  await recordAudit({
    userId: session.user.id,
    eventId: ec.eventId,
    action: "sponsorPortal.create",
    entityType: "sponsorPortalLink",
    entityId: id,
    changes: {
      eventCompanyId: ec.id,
      tokenPrefix: token.slice(0, 8),
      regenerated: true,
    },
  });

  revalidatePath("/companies");
  revalidatePath("/fulfillment");
  return {
    ok: true,
    path: `/sponsor/${token}`,
    tokenPrefix: token.slice(0, 8),
    createdAt: now.toISOString(),
  };
}

export async function revokeSponsorPortalLink(
  raw: unknown,
): Promise<ActionResult> {
  const session = await requireSession();
  const parsed = eventCompanyIdSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Invalid input" };

  const ec = await loadEligibleEventCompany(parsed.data.eventCompanyId);
  if (!ec) return { ok: false, error: "Prospect not found" };

  const existing = await getActivePortalLinkMeta(ec.id);
  if (!existing) return { ok: false, error: "No active portal link" };

  const now = new Date();
  await db
    .update(sponsorPortalLinks)
    .set({ revokedAt: now, deletedAt: now })
    .where(eq(sponsorPortalLinks.id, existing.id));

  await recordAudit({
    userId: session.user.id,
    eventId: ec.eventId,
    action: "sponsorPortal.revoke",
    entityType: "sponsorPortalLink",
    entityId: existing.id,
    changes: { eventCompanyId: ec.id },
  });

  revalidatePath("/companies");
  revalidatePath("/fulfillment");
  return { ok: true };
}
