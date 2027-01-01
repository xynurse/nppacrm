import Link from "next/link";
import { and, eq, gte, isNull, lt } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  companies,
  eventCompanies,
  interactions,
  type Event,
} from "@/lib/db/schema";
import { todayInTimeZone } from "@/lib/dates";

export async function ActivityCalendar({
  event,
  mode,
  month,
}: {
  event: Event;
  mode: "actions" | "interactions";
  month?: string;
}) {
  const today = todayInTimeZone(event.timezone);
  const selected =
    month && /^[12]\d{3}-(0[1-9]|1[012])$/.test(month)
      ? month
      : today.slice(0, 7);
  const start = new Date(selected + "-01T00:00:00Z");
  const offset = (months: number) =>
    new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + months, 1));
  const href = (months: number) =>
    `/calendar?show=${mode}&month=${offset(months).toISOString().slice(0, 7)}` as const;
  // Pad both ends for timezone offsets, then group by the exact event-local day.
  const from = new Date(start.getTime() - 86400000);
  const until = new Date(offset(1).getTime() + 86400000);
  const scope = and(
    eq(eventCompanies.eventId, event.id),
    isNull(eventCompanies.deletedAt),
    isNull(companies.deletedAt),
  );
  const fields = { id: eventCompanies.id, name: companies.name };
  const rows =
    mode === "actions"
      ? await db
          .select({
            ...fields,
            at: eventCompanies.nextActionAt,
            label: eventCompanies.status,
          })
          .from(eventCompanies)
          .innerJoin(companies, eq(companies.id, eventCompanies.companyId))
          .where(
            and(
              scope,
              gte(eventCompanies.nextActionAt, from),
              lt(eventCompanies.nextActionAt, until),
            ),
          )
          .orderBy(eventCompanies.nextActionAt)
      : await db
          .select({
            ...fields,
            at: interactions.occurredAt,
            label: interactions.type,
          })
          .from(interactions)
          .innerJoin(
            eventCompanies,
            eq(eventCompanies.id, interactions.eventCompanyId),
          )
          .innerJoin(companies, eq(companies.id, eventCompanies.companyId))
          .where(
            and(
              scope,
              eq(interactions.eventId, event.id),
              gte(interactions.occurredAt, from),
              lt(interactions.occurredAt, until),
            ),
          )
          .orderBy(interactions.occurredAt);
  const byDay = new Map<
    string,
    { id: string; name: string; label: string }[]
  >();
  for (const row of rows) {
    if (!row.at) continue;
    const day = todayInTimeZone(event.timezone, row.at);
    if (!day.startsWith(selected)) continue;
    if (!byDay.has(day)) byDay.set(day, []);
    byDay.get(day)!.push(row);
  }
  return (
    <section className="space-y-4">
      <h1 className="text-xl font-semibold">
        {mode === "actions" ? "Next actions" : "Interactions"} · {event.name}
      </h1>
      <div className="flex flex-wrap items-center gap-4 text-sm">
        <Link href={href(-1)}>← Previous</Link>
        <strong>
          {start.toLocaleDateString("en-US", {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          })}
        </strong>
        <Link href={href(1)}>Next →</Link>
        <Link className="text-brand-600" href={`/calendar?show=${mode}`}>
          Today
        </Link>
        <span className="text-zinc-500">{event.timezone}</span>
      </div>
      {!byDay.size && (
        <p className="text-sm">
          No {mode === "actions" ? "next actions" : "interactions"} this month.
        </p>
      )}
      <div className="grid gap-px overflow-hidden rounded-lg bg-zinc-200 md:grid-cols-7">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((label) => (
          <div
            className="hidden bg-zinc-100 p-2 text-xs font-semibold text-zinc-700 md:block"
            key={label}
          >
            {label}
          </div>
        ))}
        {Array.from({ length: start.getUTCDay() }, (_, i) => (
          <div className="hidden bg-zinc-100 md:block" key={i} />
        ))}
        {Array.from(
          { length: new Date(offset(1).getTime() - 1).getUTCDate() },
          (_, i) => {
            const day = selected + "-" + String(i + 1).padStart(2, "0");
            const entries = byDay.get(day);
            return (
              <div
                key={day}
                className={
                  (!entries ? "hidden md:block " : "") +
                  "space-y-1 bg-white p-2 text-xs md:min-h-28 dark:bg-zinc-900"
                }
              >
                <time
                  dateTime={day}
                  className={
                    today === day ? "font-bold text-brand-600 underline" : ""
                  }
                >
                  {i + 1}
                </time>
                {entries?.map((entry, n) => (
                  <Link
                    key={n}
                    href={`/companies?record=${entry.id}`}
                    className="block break-words rounded bg-blue-50 p-1.5 text-blue-900 hover:underline"
                  >
                    <strong>{entry.name}</strong> ·{" "}
                    {entry.label.replaceAll("_", " ")}
                  </Link>
                ))}
              </div>
            );
          },
        )}
      </div>
    </section>
  );
}
