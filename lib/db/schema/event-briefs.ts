import { sql } from "drizzle-orm";
import {
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { EventBrief } from "@/lib/schemas/event-brief";
import { prospectuses } from "./ai";
import { events } from "./events";
import { users } from "./users";

/** Sponsor research brief. At most one draft and one approved per event. */
export const eventBriefs = pgTable(
  "event_briefs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    status: text("status").$type<"draft" | "approved">().notNull(),
    content: jsonb("content").$type<EventBrief>().notNull(),
    /** Prospectus the AI read, to spot briefs older than the current PDF. */
    prospectusId: uuid("prospectus_id").references(() => prospectuses.id, {
      onDelete: "set null",
    }),
    updatedBy: uuid("updated_by").references(() => users.id, {
      onDelete: "set null",
    }),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (table) => [
    uniqueIndex("event_briefs_event_status_unique").on(
      table.eventId,
      table.status,
    ),
  ],
);
