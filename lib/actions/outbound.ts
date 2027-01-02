"use server";
import { and, eq, isNull, desc } from "drizzle-orm";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import {
  companies,
  contacts,
  eventCompanies as ec,
  outboundReceipts as receipts,
} from "@/lib/db/schema";
import { isUndefinedTableError } from "@/lib/db/errors";
import { playbookEvent } from "@/lib/db/queries/playbooks";
import { deliver, outboundSchema, redactLinks } from "@/lib/outbound";
import { markEmailSent } from "./email";

async function audience(id: string, active: string | null) {
  const event = await playbookEvent(active);
  if (!event || !z.uuid().safeParse(id).success) return [];
  return db
    .select({
      id: contacts.id,
      name: contacts.fullName,
      email: contacts.email,
      tags: companies.tagsCache,
      status: ec.status,
    })
    .from(ec)
    .innerJoin(companies, eq(ec.companyId, companies.id))
    .innerJoin(contacts, eq(contacts.companyId, companies.id))
    .where(
      and(
        eq(ec.eventId, event.id),
        eq(ec.id, id),
        isNull(ec.deletedAt),
        isNull(companies.deletedAt),
        isNull(contacts.deletedAt),
      ),
    )
    .orderBy(desc(contacts.isPrimary), contacts.fullName);
}
function blocked(person: { tags: string[]; status: string }) {
  return (
    person.tags.some((t) =>
      ["BOUNCED", "DEFERRED"].includes(t.toUpperCase()),
    ) || ["declined", "past_sponsor"].includes(person.status)
  );
}
export async function outreachOptions(id: string) {
  const { user } = await requireAdmin();
  const people = await audience(id, user.activeEventId);
  const choices = people.flatMap((p) =>
    p.email && z.email().safeParse(p.email).success
      ? [{ id: p.id, email: p.email, name: p.name }]
      : [],
  );
  const base = { choices, from: env.OUTREACH_FROM ?? null };
  try {
    const [recent] = await db
      .select({ status: receipts.status, at: receipts.createdAt })
      .from(receipts)
      .where(eq(receipts.eventCompanyId, id))
      .orderBy(desc(receipts.createdAt))
      .limit(1);
    return {
      ...base,
      recent,
      enabled:
        !!(env.RESEND_API_KEY && env.OUTREACH_FROM) &&
        !!people[0] &&
        !blocked(people[0]),
    };
  } catch (e) {
    if (!isUndefinedTableError(e)) throw e;
    return { ...base, recent: null, enabled: false };
  }
}
export async function sendOutreach(raw: unknown) {
  const { user } = await requireAdmin();
  const parsed = outboundSchema.safeParse(raw);
  if (!parsed.success || !env.RESEND_API_KEY || !env.OUTREACH_FROM)
    return "Message or email configuration is incomplete.";
  const msg = parsed.data;
  const person = (await audience(msg.eventCompanyId, user.activeEventId)).find(
    (p) => p.id === msg.contactId,
  );
  if (!person || blocked(person) || person.email !== msg.recipient)
    return "Recipient is no longer eligible. Refresh before continuing.";
  const [claim] = await db
    .insert(receipts)
    .values({
      id: msg.id,
      userId: user.id,
      eventCompanyId: msg.eventCompanyId,
      contactId: person.id,
    })
    .onConflictDoNothing()
    .returning({ id: receipts.id });
  if (!claim)
    return "Already submitted. Check the provider before sending again.";
  const update = (status: string, providerId?: string) =>
    db
      .update(receipts)
      .set({ status, providerId })
      .where(eq(receipts.id, msg.id));
  let accepted = false;
  try {
    const providerId = await deliver(
      msg,
      env.OUTREACH_FROM,
      env.RESEND_API_KEY,
    );
    if (!providerId) {
      await update("rejected");
      return "Provider rejected this message. Check sender and recipient details.";
    }
    accepted = true;
    await update("accepted", providerId);
    const log = await markEmailSent({
      eventCompanyId: msg.eventCompanyId,
      contactId: person.id,
      subject: redactLinks(msg.subject),
      body: redactLinks(msg.body),
    });
    if (!log.ok)
      return "Accepted by provider. Check the timeline before logging manually. Do not resend.";
    return "Accepted by provider and logged on the company timeline.";
  } catch {
    if (accepted)
      return "Accepted by provider. Check the timeline. Do not resend.";
    await update("unknown");
    return "Delivery status unknown. Check the provider before retrying.";
  }
}
