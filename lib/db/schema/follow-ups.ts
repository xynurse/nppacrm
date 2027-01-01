import {
  boolean,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { events } from "./events";
import { eventCompanies } from "./event-companies";

export const followUpRules = pgTable(
  "follow_up_rules",
  {
    eventId: uuid("event_id")
      .primaryKey()
      .references(() => events.id, { onDelete: "cascade" }),
    enabled: boolean("enabled").notNull().default(false),
    delayDays: integer("delay_days").notNull().default(14),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check("follow_up_rules_delay_days_check", sql`${t.delayDays} in (7,14,30)`),
  ],
);

export const followUpClaims = pgTable(
  "follow_up_claims",
  {
    eventCompanyId: uuid("event_company_id")
      .notNull()
      .references(() => eventCompanies.id, { onDelete: "cascade" }),
    triggerKind: text("trigger_kind").notNull(),
    triggerAt: timestamp("trigger_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.eventCompanyId, t.triggerKind, t.triggerAt] }),
  ],
);
