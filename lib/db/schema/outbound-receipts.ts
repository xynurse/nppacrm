import { index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { contacts } from "./contacts";
import { eventCompanies } from "./event-companies";
import { users } from "./users";
export const outboundReceipts = pgTable(
  "outbound_receipts",
  {
    id: uuid("id").primaryKey(),
    eventCompanyId: uuid("event_company_id")
      .notNull()
      .references(() => eventCompanies.id, { onDelete: "cascade" }),
    contactId: uuid("contact_id").references(() => contacts.id, {
      onDelete: "set null",
    }),
    userId: uuid("user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    status: text("status").notNull().default("pending"),
    providerId: text("provider_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("outbound_receipts_company_idx").on(t.eventCompanyId, t.createdAt),
  ],
);
