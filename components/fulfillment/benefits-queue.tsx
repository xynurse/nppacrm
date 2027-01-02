"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type {
  FulfillmentRow,
  fulfillmentBenefits,
} from "@/lib/db/queries/fulfillment";
import {
  updateBenefitDueAt,
  updateBenefitStatus,
  instantiateBenefits,
} from "@/lib/actions/benefits";
import { addCalendarDays } from "@/lib/dates";
import { Button } from "@/components/ui/button";

type Row = Awaited<ReturnType<typeof fulfillmentBenefits>>[number];
const labels = {
  pending: "Pending",
  in_progress: "In progress",
  delivered: "Delivered",
  skipped: "Skipped",
};
export function BenefitsQueue({
  rows,
  sponsors,
  today,
}: {
  rows: Row[];
  sponsors: FulfillmentRow[];
  today: string;
}) {
  const [filter, choose] = useState("Open");
  const [search, setSearch] = useState("");
  const [pending, start] = useTransition();
  const [message, notify] = useState("");
  const router = useRouter();
  const week = addCalendarDays(today, 7);
  const tracked = new Set(rows.map((r) => r.companyId));
  const missing = sponsors.filter((s) => !tracked.has(s.id));
  function matches(r: Row, f: string) {
    const open = r.status === "in_progress" || r.status === "pending";
    switch (f) {
      case "Open":
        return open;
      case "Overdue":
        return open && r.due && r.due < today;
      case "Due within a week":
        return open && r.due && r.due >= today && r.due <= week;
      case "Unscheduled":
        return open && !r.due;
      case "Closed":
        return !open;
      default:
        return true;
    }
  }
  const visible = rows.filter(
    (r) =>
      matches(r, filter) &&
      [r.name, r.owner, r.label]
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  function update(
    call: () => Promise<
      { ok: true; created?: number } | { ok: false; error: string }
    >,
  ) {
    notify("");
    start(async () => {
      try {
        const result = await call();
        notify(
          result.ok
            ? result.created === undefined
              ? "Benefit saved."
              : `Added ${result.created} benefits from the confirmed tier.`
            : result.error,
        );
        router.refresh();
      } catch {
        notify("Could not save. Refresh and try again.");
      }
    });
  }
  if (!sponsors.length) return null;
  return (
    <section className="space-y-3 text-sm">
      <h2 className="text-lg font-semibold">Sponsor deliverables</h2>
      {missing.length > 0 && (
        <details className="surface-card p-3">
          <summary className="cursor-pointer">
            {missing.length} sponsors without benefit checklists
          </summary>
          {missing.map((s) => (
            <div
              key={s.id}
              className="mt-2 flex flex-wrap items-center justify-between gap-2"
            >
              <Link
                className="text-brand-600 hover:underline"
                href={`/companies?record=${s.id}`}
              >
                {s.companyName}
              </Link>
              {s.tierName ? (
                <Button
                  size="sm"
                  disabled={pending}
                  onClick={() =>
                    update(() => instantiateBenefits({ eventCompanyId: s.id }))
                  }
                >
                  Load {s.tierName} benefits
                </Button>
              ) : (
                <span>Set a confirmed tier first</span>
              )}
            </div>
          ))}
        </details>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {[
          "Open",
          "Overdue",
          "Due within a week",
          "Unscheduled",
          "Closed",
          "All",
        ].map((f) => (
          <button
            key={f}
            aria-pressed={filter === f}
            onClick={() => choose(f)}
            className={
              "rounded-full px-3 py-1.5 text-xs " +
              (filter === f
                ? "bg-brand-600 text-white"
                : "bg-zinc-100 text-zinc-700")
            }
          >
            {f} · {rows.filter((r) => matches(r, f)).length}
          </button>
        ))}
        <input
          type="search"
          className="rounded border p-2"
          aria-label="Search deliverables"
          placeholder="Sponsor, owner or benefit"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      <p role="status">{pending ? "Saving…" : message}</p>
      <div className="divide-y rounded-xl border border-zinc-200">
        {visible.map((r) => (
          <div
            key={r.id}
            className="grid items-center gap-3 p-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_10rem_10rem]"
          >
            <div>
              <Link
                href={`/companies?record=${r.companyId}`}
                className="font-medium text-brand-600 hover:underline"
              >
                {r.name}
              </Link>
              <div className="text-xs text-zinc-500">
                {r.owner ?? "Unassigned"}
              </div>
            </div>
            <div>
              {r.label}
              {matches(r, "Overdue") && (
                <span className="ml-2 text-xs text-red-700">Overdue</span>
              )}
            </div>
            <input
              type="date"
              disabled={pending}
              className="rounded border p-2"
              aria-label={`Due date for ${r.name} ${r.label}`}
              key={r.due ?? ""}
              defaultValue={r.due ?? ""}
              onBlur={(e) => {
                const dueAt = e.target.value || null;
                if (dueAt !== r.due) {
                  e.target.value = r.due ?? "";
                  update(() => updateBenefitDueAt({ id: r.id, dueAt }));
                }
              }}
            />
            <select
              aria-label={`Status for ${r.name} ${r.label}`}
              className="rounded border p-2"
              value={r.status}
              disabled={pending}
              onChange={(e) => {
                const status = e.target.value;
                update(() => updateBenefitStatus({ id: r.id, status }));
              }}
            >
              {Object.entries(labels).map(([key, label]) => (
                <option value={key} key={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        ))}
        {!visible.length && (
          <p className="p-4 text-zinc-500">No matching deliverables.</p>
        )}
      </div>
    </section>
  );
}
