import { sql } from "drizzle-orm";
import {
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { eventCompanies } from "./event-companies";
import { users } from "./users";

/**
 * Opaque magic-link access for confirmed/committed sponsors.
 * Only the SHA-256 hash of the token is stored; the raw token is shown once
 * at create/regenerate time.
 */
export const sponsorPortalLinks = pgTable(
  "sponsor_portal_links",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventCompanyId: uuid("event_company_id")
      .notNull()
      .references(() => eventCompanies.id, { onDelete: "cascade" }),
    /** SHA-256 hex of the raw URL token. */
    tokenHash: text("token_hash").notNull(),
    /** First 8 chars of the raw token for staff recognition (not secret). */
    tokenPrefix: text("token_prefix").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .default(sql`now()`),
    createdBy: uuid("created_by").references(() => users.id, {
      onDelete: "set null",
    }),
    lastAccessedAt: timestamp("last_accessed_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("sponsor_portal_links_active_ec_unique")
      .on(table.eventCompanyId)
      .where(sql`${table.deletedAt} IS NULL AND ${table.revokedAt} IS NULL`),
    uniqueIndex("sponsor_portal_links_token_hash_unique").on(table.tokenHash),
    index("sponsor_portal_links_ec_idx").on(table.eventCompanyId),
    index("sponsor_portal_links_deleted_at_idx").on(table.deletedAt),
  ],
);

export type SponsorPortalLink = typeof sponsorPortalLinks.$inferSelect;
export type NewSponsorPortalLink = typeof sponsorPortalLinks.$inferInsert;
