import { sql } from "drizzle-orm";
import {
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { contacts } from "./contacts";
import { eventCompanies } from "./event-companies";
import { interactions } from "./interactions";
import { users } from "./users";

/**
 * A mailbox that pushes sponsor email into the CRM (Google Apps Script running
 * in the owner's account). Only the SHA-256 of the push token is stored.
 */
export const emailConnections = pgTable(
  "email_connections",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** Reported by the script on first sync. */
    mailbox: text("mailbox"),
    tokenHash: text("token_hash").notNull(),
    lastSyncAt: timestamp("last_sync_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .default(sql`now()`),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("email_connections_token_hash_unique").on(table.tokenHash),
    uniqueIndex("email_connections_active_user_unique")
      .on(table.userId)
      .where(sql`${table.revokedAt} IS NULL`),
  ],
);

export const INBOX_EMAIL_STATUS_VALUES = [
  "pending",
  "logged",
  "dismissed",
] as const;
export type InboxEmailStatus = (typeof INBOX_EMAIL_STATUS_VALUES)[number];

/**
 * Review queue. Private to the mailbox owner until they log the email, which
 * copies it into `interactions` for the whole team. Dismissing drops the body.
 */
export const inboxEmails = pgTable(
  "inbox_emails",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    gmailId: text("gmail_id").notNull(),
    eventCompanyId: uuid("event_company_id")
      .notNull()
      .references(() => eventCompanies.id, { onDelete: "cascade" }),
    contactId: uuid("contact_id").references(() => contacts.id, {
      onDelete: "set null",
    }),
    direction: text("direction").$type<"inbound" | "outbound">().notNull(),
    fromAddress: text("from_address").notNull(),
    subject: text("subject"),
    body: text("body"),
    sentAt: timestamp("sent_at", { withTimezone: true }).notNull(),
    status: text("status")
      .$type<InboxEmailStatus>()
      .notNull()
      .default("pending"),
    interactionId: uuid("interaction_id").references(() => interactions.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .default(sql`now()`),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("inbox_emails_user_gmail_unique").on(
      table.userId,
      table.gmailId,
    ),
    index("inbox_emails_user_status_idx").on(
      table.userId,
      table.status,
      table.sentAt,
    ),
  ],
);

export type InboxEmail = typeof inboxEmails.$inferSelect;
