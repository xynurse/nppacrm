"use server";

import { randomBytes } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { auditInsert, auditRows } from "@/lib/audit";
import { db } from "@/lib/db";
import { runAtomic } from "@/lib/db/batch";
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

async function loadEventCompany(eventCompanyId: string) {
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
  await requireAdmin();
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

type MintedLink = { path: string; tokenPrefix: string; createdAt: string };

/** Mint a link, revoking `replacing` in the same transaction so a failed
 * insert can't leave the sponsor without a working link. */
async function mintLink(
  userId: string,
  ec: { id: string; eventId: string },
  replacing: { id: string } | null,
): Promise<MintedLink> {
  const token = randomBytes(24).toString("base64url");
  const tokenPrefix = token.slice(0, 8);
  const id = crypto.randomUUID();
  const now = new Date();

  const audit = await auditRows([
    ...(replacing
      ? [
          {
            userId,
            eventId: ec.eventId,
            action: "sponsorPortal.revoke",
            entityType: "sponsorPortalLink",
            entityId: replacing.id,
            changes: { reason: "regenerate", eventCompanyId: ec.id },
          },
        ]
      : []),
    {
      userId,
      eventId: ec.eventId,
      action: "sponsorPortal.create",
      entityType: "sponsorPortalLink",
      entityId: id,
      changes: {
        eventCompanyId: ec.id,
        tokenPrefix,
        ...(replacing ? { regenerated: true } : {}),
      },
    },
  ]);

  await runAtomic([
    replacing
      ? db
          .update(sponsorPortalLinks)
          .set({ revokedAt: now, deletedAt: now })
          .where(eq(sponsorPortalLinks.id, replacing.id))
      : null,
    db.insert(sponsorPortalLinks).values({
      id,
      eventCompanyId: ec.id,
      tokenHash: hashPortalToken(token),
      tokenPrefix,
      createdBy: userId,
      createdAt: now,
    }),
    auditInsert(audit),
  ]);

  revalidatePath("/companies");
  revalidatePath("/fulfillment");
  return {
    path: `/sponsor/${token}`,
    tokenPrefix,
    createdAt: now.toISOString(),
  };
}

async function createOrReplace(
  raw: unknown,
  mode: "create" | "regenerate",
): Promise<ActionResult<MintedLink>> {
  const session = await requireAdmin();
  const parsed = eventCompanyIdSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Invalid input" };

  const ec = await loadEventCompany(parsed.data.eventCompanyId);
  if (!ec) return { ok: false, error: "Prospect not found" };
  if (!(PORTAL_ELIGIBLE_STATUSES as readonly string[]).includes(ec.status)) {
    return {
      ok: false,
      error: "Portal links are only for committed or confirmed sponsors.",
    };
  }

  const existing = await getActivePortalLinkMeta(ec.id);
  if (existing && mode === "create") {
    return {
      ok: false,
      error: "A portal link already exists. Revoke or regenerate it.",
    };
  }

  return { ok: true, ...(await mintLink(session.user.id, ec, existing)) };
}

export async function createSponsorPortalLink(raw: unknown) {
  return createOrReplace(raw, "create");
}

export async function regenerateSponsorPortalLink(raw: unknown) {
  return createOrReplace(raw, "regenerate");
}

export async function revokeSponsorPortalLink(
  raw: unknown,
): Promise<ActionResult> {
  const session = await requireAdmin();
  const parsed = eventCompanyIdSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Invalid input" };

  const ec = await loadEventCompany(parsed.data.eventCompanyId);
  if (!ec) return { ok: false, error: "Prospect not found" };

  const existing = await getActivePortalLinkMeta(ec.id);
  if (!existing) return { ok: false, error: "No active portal link" };

  const now = new Date();
  const audit = await auditRows({
    userId: session.user.id,
    eventId: ec.eventId,
    action: "sponsorPortal.revoke",
    entityType: "sponsorPortalLink",
    entityId: existing.id,
    changes: { eventCompanyId: ec.id },
  });
  await runAtomic([
    db
      .update(sponsorPortalLinks)
      .set({ revokedAt: now, deletedAt: now })
      .where(eq(sponsorPortalLinks.id, existing.id)),
    auditInsert(audit),
  ]);

  revalidatePath("/companies");
  revalidatePath("/fulfillment");
  return { ok: true };
}
