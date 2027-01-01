import { sql } from "drizzle-orm";
import {
  pgTable,
  uuid,
  text,
  jsonb,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import type { PlaybookStep } from "@/lib/playbooks";
import { events } from "./events";
export const outreachPlaybooks = pgTable(
  "outreach_playbooks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    steps: jsonb("steps").$type<PlaybookStep[]>().notNull(),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("outreach_playbooks_event_name")
      .on(t.eventId, sql`lower(${t.name})`)
      .where(sql`${t.archivedAt} is null`),
  ],
);
