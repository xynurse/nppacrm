"use server";

import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { auditInsert, auditRows } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { runAtomic } from "@/lib/db/batch";
import {
  emailConnections,
  eventCompanies,
  inboxEmails,
  interactions,
} from "@/lib/db/schema";
import { inboxIdsSchema } from "@/lib/schemas/email-inbox";
import { hashToken, mintToken } from "@/lib/tokens";

type ActionResult<T = unknown> =
  | ({ ok: true } & T)
  | { ok: false; error: string };

function revokeActive(userId: string) {
  return db
    .update(emailConnections)
    .set({ revokedAt: new Date() })
    .where(
      and(eq(emailConnections.userId, userId), isNull(emailConnections.revokedAt)),
    );
}

/** Issue a push token for the caller's mailbox, replacing any earlier one.
 * The raw token is returned once and never stored. */
export async function connectMailbox(): Promise<ActionResult<{ token: string }>> {
  const { user } = await requireAdmin();
  const token = mintToken();
  const id = crypto.randomUUID();
  await runAtomic([
    revokeActive(user.id),
    db
      .insert(emailConnections)
      .values({ id, userId: user.id, tokenHash: hashToken(token) }),
    auditInsert(
      await auditRows({
        userId: user.id,
        action: "email.connect",
        entityType: "emailConnection",
        entityId: id,
      }),
    ),
  ]);
  return { ok: true, token };
}

export async function disconnectMailbox(): Promise<ActionResult> {
  const { user } = await requireAdmin();
  await runAtomic([
    revokeActive(user.id),
    auditInsert(
      await auditRows({
        userId: user.id,
        action: "email.disconnect",
        entityType: "user",
        entityId: user.id,
      }),
    ),
  ]);
  revalidatePath("/admin/inbox");
  return { ok: true };
}

/** Copy the caller's pending emails onto their companies' timelines. */
export async function logInboxEmails(
  raw: unknown,
): Promise<ActionResult<{ count: number }>> {
  const { user } = await requireAdmin();
  const parsed = inboxIdsSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Invalid input" };

  const rows = await db
    .select({ email: inboxEmails, eventId: eventCompanies.eventId })
    .from(inboxEmails)
    .innerJoin(eventCompanies, eq(eventCompanies.id, inboxEmails.eventCompanyId))
    .where(
      and(
        inArray(inboxEmails.id, parsed.data.ids),
        eq(inboxEmails.userId, user.id),
        eq(inboxEmails.status, "pending"),
        isNull(eventCompanies.deletedAt),
      ),
    );
  if (rows.length === 0) {
    return { ok: false, error: "Already reviewed, or the company was removed." };
  }

  const now = new Date();
  const audit = await auditRows(
    rows.map(({ email, eventId }) => ({
      userId: user.id,
      eventId,
      action: "interaction.log",
      entityType: "interaction",
      entityId: email.id,
      changes: {
        type: "email",
        source: "gmail",
        eventCompanyId: email.eventCompanyId,
        subject: email.subject,
      },
    })),
  );

  await runAtomic([
    // Reusing the email's id makes a double submit fail instead of duplicating.
    db.insert(interactions).values(
      rows.map(({ email, eventId }) => ({
        id: email.id,
        eventId,
        eventCompanyId: email.eventCompanyId,
        contactId: email.contactId,
        userId: user.id,
        type: "email" as const,
        subject: email.subject,
        body: email.body,
        occurredAt: email.sentAt,
      })),
    ),
    // Backfilled mail can be old: only ever widen the contact window.
    ...rows.map(({ email }) => {
      const at = sql`${email.sentAt.toISOString()}::timestamptz`;
      return db
        .update(eventCompanies)
        .set({
          lastContactedAt: sql`greatest(${eventCompanies.lastContactedAt}, ${at})`,
          firstContactedAt: sql`least(${eventCompanies.firstContactedAt}, ${at})`,
          updatedAt: now,
          updatedBy: user.id,
        })
        .where(eq(eventCompanies.id, email.eventCompanyId));
    }),
    db
      .update(inboxEmails)
      .set({
        status: "logged",
        interactionId: sql`${inboxEmails.id}`,
        body: null,
        reviewedAt: now,
      })
      .where(
        inArray(
          inboxEmails.id,
          rows.map((r) => r.email.id),
        ),
      ),
    auditInsert(audit),
  ]);

  revalidatePath("/admin/inbox");
  revalidatePath("/companies");
  return { ok: true, count: rows.length };
}

/** Drop emails from the queue and erase their stored text. The Gmail id stays
 * so the next sync does not bring them back. */
export async function dismissInboxEmails(
  raw: unknown,
): Promise<ActionResult<{ count: number }>> {
  const { user } = await requireAdmin();
  const parsed = inboxIdsSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Invalid input" };

  const audit = await auditRows({
    userId: user.id,
    action: "email.dismiss",
    entityType: "user",
    entityId: user.id,
    changes: { ids: parsed.data.ids },
  });
  await runAtomic([
    db
      .update(inboxEmails)
      .set({
        status: "dismissed",
        subject: null,
        body: null,
        reviewedAt: new Date(),
      })
      .where(
        and(
          inArray(inboxEmails.id, parsed.data.ids),
          eq(inboxEmails.userId, user.id),
          eq(inboxEmails.status, "pending"),
        ),
      ),
    auditInsert(audit),
  ]);

  revalidatePath("/admin/inbox");
  return { ok: true, count: parsed.data.ids.length };
}
