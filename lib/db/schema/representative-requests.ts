import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { sponsorPortalLinks } from "./sponsor-portal";
export const representativeRequests = pgTable("representative_requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  linkId: uuid("link_id")
    .notNull()
    .unique()
    .references(() => sponsorPortalLinks.id, { onDelete: "cascade" }),
  names: text("names").notNull(),
  submittedAt: timestamp("submitted_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});
