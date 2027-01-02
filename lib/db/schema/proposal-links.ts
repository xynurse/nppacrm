import { sql } from "drizzle-orm";
import {
  date,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { eventCompanies } from "./event-companies";
export const proposalLinks = pgTable(
  "proposal_links",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventCompanyId: uuid("event_company_id")
      .notNull()
      .references(() => eventCompanies.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    destination: text("destination").notNull(),
    validUntil: date("valid_until").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    openCount: integer("open_count").notNull().default(0),
    firstOpenedAt: timestamp("first_opened_at", { withTimezone: true }),
    lastOpenedAt: timestamp("last_opened_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("proposal_links_current")
      .on(t.eventCompanyId)
      .where(sql`${t.revokedAt} is null`),
  ],
);
