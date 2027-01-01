import { pgTable, uuid, timestamp, jsonb } from "drizzle-orm/pg-core";
import type { Scorecard } from "@/lib/ai/sponsor-research";
import { eventCompanies } from "./event-companies";
import { users } from "./users";

export const sponsorScores = pgTable("sponsor_scores", {
  eventCompanyId: uuid("event_company_id")
    .primaryKey()
    .references(() => eventCompanies.id, { onDelete: "cascade" }),
  ratings: jsonb("ratings").$type<Scorecard>().notNull(),
  reviewedBy: uuid("reviewed_by").references(() => users.id, {
    onDelete: "set null",
  }),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});
