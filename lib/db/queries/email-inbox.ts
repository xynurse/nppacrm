import { and, asc, desc, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  companies,
  contacts,
  emailConnections,
  eventCompanies,
  events,
  inboxEmails,
  users,
} from "@/lib/db/schema";
import type { KnownContact } from "@/lib/email/match";
import { hashToken } from "@/lib/tokens";

export type EmailConnectionMeta = {
  mailbox: string | null;
  lastSyncAt: Date | null;
  createdAt: Date;
};

export type InboxEmailRow = {
  id: string;
  eventCompanyId: string;
  companyName: string;
  contactName: string | null;
  direction: "inbound" | "outbound";
  fromAddress: string;
  subject: string | null;
  body: string | null;
  sentAt: Date;
};

export async function getEmailConnection(
  userId: string,
): Promise<EmailConnectionMeta | null> {
  const [row] = await db
    .select({
      mailbox: emailConnections.mailbox,
      lastSyncAt: emailConnections.lastSyncAt,
      createdAt: emailConnections.createdAt,
    })
    .from(emailConnections)
    .where(
      and(eq(emailConnections.userId, userId), isNull(emailConnections.revokedAt)),
    )
    .limit(1);
  return row ?? null;
}

/** Resolve a push token. The owner must still be an active admin. */
export async function getConnectionByToken(
  token: string,
): Promise<{ id: string; userId: string } | null> {
  const [row] = await db
    .select({ id: emailConnections.id, userId: emailConnections.userId })
    .from(emailConnections)
    .innerJoin(users, eq(users.id, emailConnections.userId))
    .where(
      and(
        eq(emailConnections.tokenHash, hashToken(token)),
        isNull(emailConnections.revokedAt),
        eq(users.isActive, true),
        eq(users.role, "admin"),
      ),
    )
    .limit(1);
  return row ?? null;
}

/** Contacts with an email at companies on active events, keyed by address.
 * An address on several events resolves to the latest one. */
export async function listKnownContacts(): Promise<Map<string, KnownContact>> {
  const rows = await db
    .select({
      email: contacts.email,
      contactId: contacts.id,
      eventCompanyId: eventCompanies.id,
    })
    .from(contacts)
    .innerJoin(companies, eq(companies.id, contacts.companyId))
    .innerJoin(eventCompanies, eq(eventCompanies.companyId, companies.id))
    .innerJoin(events, eq(events.id, eventCompanies.eventId))
    .where(
      and(
        isNotNull(contacts.email),
        isNull(contacts.deletedAt),
        isNull(companies.deletedAt),
        isNull(eventCompanies.deletedAt),
        eq(events.status, "active"),
      ),
    )
    .orderBy(sql`${events.startDate} desc nulls last`, asc(contacts.createdAt));

  const known = new Map<string, KnownContact>();
  for (const row of rows) {
    const email = row.email?.trim().toLowerCase();
    if (!email || known.has(email)) continue;
    known.set(email, { ...row, email });
  }
  return known;
}

export async function filterUnseenGmailIds(
  userId: string,
  ids: string[],
): Promise<string[]> {
  if (ids.length === 0) return [];
  const rows = await db
    .select({ gmailId: inboxEmails.gmailId })
    .from(inboxEmails)
    .where(and(eq(inboxEmails.userId, userId), inArray(inboxEmails.gmailId, ids)));
  const seen = new Set(rows.map((r) => r.gmailId));
  return ids.filter((id) => !seen.has(id));
}

export async function listPendingEmails(
  userId: string,
  limit = 100,
): Promise<InboxEmailRow[]> {
  return db
    .select({
      id: inboxEmails.id,
      eventCompanyId: inboxEmails.eventCompanyId,
      companyName: companies.name,
      contactName: contacts.fullName,
      direction: inboxEmails.direction,
      fromAddress: inboxEmails.fromAddress,
      subject: inboxEmails.subject,
      body: inboxEmails.body,
      sentAt: inboxEmails.sentAt,
    })
    .from(inboxEmails)
    .innerJoin(eventCompanies, eq(eventCompanies.id, inboxEmails.eventCompanyId))
    .innerJoin(companies, eq(companies.id, eventCompanies.companyId))
    .leftJoin(contacts, eq(contacts.id, inboxEmails.contactId))
    .where(
      and(
        eq(inboxEmails.userId, userId),
        eq(inboxEmails.status, "pending"),
        isNull(eventCompanies.deletedAt),
        isNull(companies.deletedAt),
      ),
    )
    .orderBy(desc(inboxEmails.sentAt))
    .limit(limit);
}
