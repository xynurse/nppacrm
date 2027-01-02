"use client";
import { OutreachComposer } from "@/components/companies/outreach-composer";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type {
  proposalCompanies,
  proposalHistory,
} from "@/lib/db/queries/proposals";
import { Button } from "@/components/ui/button";
import { manageProposal } from "@/lib/actions/proposals";
import { markProposalSent } from "@/lib/actions/pipeline";
import { addCalendarDays } from "@/lib/dates";
import { formatCurrency } from "@/lib/format";
import { expiringSoon, linkState } from "@/lib/proposals";
import { buildMailtoUrl } from "@/lib/mailto";

type Company = Awaited<ReturnType<typeof proposalCompanies>>[number];
type History = NonNullable<Awaited<ReturnType<typeof proposalHistory>>>;
type Props = {
  event: string;
  rows: Company[];
  history: History | null;
  today: string;
  admin: boolean;
  initial: string;
};
const field =
  "rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900";
function state(row: Company, link: History[number] | undefined, today: string) {
  if (!link) return "Untracked";
  if (link.revokedAt) return "Revoked";
  if (
    ["declined", "past_sponsor"].includes(row.status) ||
    (row.sentAt && row.sentAt >= link.createdAt && row.url !== link.destination)
  )
    return "Inactive";
  return linkState(link, today);
}
const stamp = (date: Date | null) =>
  date ? date.toISOString().slice(0, 16).replace("T", " ") + " UTC" : "—";

export function Tracker({
  rows,
  history,
  event,
  today,
  admin,
  initial,
}: Props) {
  const [id, select] = useState(initial);
  const [filter, setFilter] = useState("All");
  const [query, search] = useState("");
  const selected = rows.find((r) => r.id === id);
  const grouped = new Map<string, History>();
  for (const link of history ?? []) {
    if (!grouped.has(link.companyId)) grouped.set(link.companyId, []);
    grouped.get(link.companyId)!.push(link);
  }
  const proposals = rows
    .flatMap((row) => {
      const link = grouped.get(row.id)?.[0];
      if (!link && !row.sentAt && !row.url) return [];
      const status = state(row, link, today);
      const until = link?.validUntil ?? row.until;
      return [
        {
          row,
          link,
          status,
          until,
          soon:
            expiringSoon(until, today) &&
            !["Inactive", "Revoked"].includes(status),
        },
      ];
    })
    .sort((a, b) => (a.until ?? "9999").localeCompare(b.until ?? "9999"));
  const filters = [
    "All",
    "No clicks",
    "Opened",
    "Expiring soon",
    "Expired",
    "Revoked",
    "Inactive",
    "Untracked",
  ];
  function matches(item: (typeof proposals)[number], label: string) {
    return (
      label === "All" ||
      item.status === label ||
      (label === "Expiring soon" && item.soon)
    );
  }
  const visible = proposals.filter(
    (p) =>
      matches(p, filter) &&
      [p.row.name, p.row.owner]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-xl font-semibold">Proposal tracker</h1>
        <p className="text-sm text-zinc-500">
          {event} · Counts include repeated clicks on Open proposal. They don’t
          confirm a document was read.
        </p>
      </header>
      {!history && <p>Apply migration 0025 to enable tracked links.</p>}
      <div className="flex flex-wrap gap-2">
        <select
          className={field + " max-w-full"}
          aria-label="Proposal company"
          value={id}
          onChange={(e) => select(e.target.value)}
        >
          <option value="">Choose a company</option>
          {rows.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
        <input
          className={field}
          type="search"
          aria-label="Search proposals"
          placeholder="Company or owner"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </div>
      {selected && (
        <Detail
          key={id}
          row={selected}
          links={grouped.get(id) ?? []}
          event={event}
          today={today}
          admin={admin && !!history}
          close={() => select("")}
        />
      )}
      <div className="flex flex-wrap gap-2">
        {filters.map((label) => (
          <button
            key={label}
            aria-pressed={filter === label}
            onClick={() => setFilter(label)}
            className={
              "rounded-full px-3 py-1.5 text-xs font-medium " +
              (filter === label
                ? "bg-brand-600 text-white"
                : "bg-zinc-100 text-zinc-700")
            }
          >
            {label} · {proposals.filter((p) => matches(p, label)).length}
          </button>
        ))}
      </div>
      <div className="overflow-x-auto rounded-xl border border-zinc-200">
        <table className="w-full whitespace-nowrap text-left text-sm">
          <thead className="bg-zinc-100 text-xs text-zinc-700">
            <tr>
              {[
                "Company",
                "Owner",
                "Proposed",
                "Last sent",
                "Link",
                "Clicks",
                "Last click",
                "Valid through",
              ].map((h) => (
                <th className="p-3" key={h}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map(({ row, link, status, until, soon }) => (
              <tr className="border-t border-zinc-200" key={row.id}>
                <td className="p-3">
                  <button
                    className="font-medium text-brand-600 hover:underline"
                    onClick={() => {
                      select(row.id);
                      document.querySelector("main")?.scrollTo(0, 0);
                    }}
                  >
                    {row.name}
                  </button>
                </td>
                <td className="p-3">{row.owner ?? "Unassigned"}</td>
                <td className="p-3">
                  {formatCurrency(row.amount, row.currency)}
                </td>
                <td className="p-3">{stamp(row.sentAt)}</td>
                <td className="p-3">{status}</td>
                <td className="p-3">{link?.openCount ?? "—"}</td>
                <td className="p-3">{stamp(link?.last ?? null)}</td>
                <td
                  className={
                    "p-3 " + (soon ? "font-semibold text-amber-700" : "")
                  }
                >
                  {until ?? "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!visible.length && (
          <p className="p-5 text-sm">
            No matching proposals. Choose a company above to get started.
          </p>
        )}
      </div>
    </div>
  );
}

function Detail({
  row,
  links,
  today,
  event,
  admin,
  close,
}: {
  row: Company;
  links: History;
  today: string;
  event: string;
  admin: boolean;
  close: () => void;
}) {
  const router = useRouter();
  const current = links.find((l) => !l.revokedAt);
  const status = state(row, current, today);
  const active = current && (status === "Opened" || status === "No clicks");
  const [fresh, setFresh] = useState("");
  const [note, notify] = useState("");
  const [pending, start] = useTransition();
  const closed = ["confirmed", "declined", "past_sponsor"].includes(row.status);
  const sent =
    current &&
    row.sentAt &&
    row.sentAt >= current.createdAt &&
    row.url === current.destination;
  function change(form?: FormData) {
    if (
      current &&
      !confirm(
        form
          ? "Replace the link? The previous link will stop working."
          : "Revoke this link?",
      )
    )
      return;
    start(async () => {
      try {
        const result = await manageProposal({
          eventCompanyId: row.id,
          mode: form ? "create" : "revoke",
          previous: current?.id ?? null,
          destination: form?.get("url"),
          validUntil: form?.get("until"),
        });
        if ("error" in result) return notify(result.error);
        setFresh(result.path ? window.location.origin + result.path : "");
        notify(
          result.path
            ? "Copy this private link now. It is shown only once."
            : "Link revoked.",
        );
        router.refresh();
      } catch {
        notify("Could not confirm the change. Refresh to check link status.");
      }
    });
  }
  return (
    <section className="surface-card space-y-3 p-4 text-sm">
      <div className="flex items-center justify-between">
        <Link
          className="font-semibold text-brand-600 hover:underline"
          href={`/companies?record=${row.id}`}
        >
          {row.name} ↗
        </Link>
        <Button variant="ghost" onClick={close} disabled={pending}>
          Close
        </Button>
      </div>
      {admin && !closed && (
        <form
          key={current?.id ?? "new"}
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            change(new FormData(e.currentTarget));
          }}
        >
          <label className="grid min-w-48 flex-1 gap-1">
            Proposal document URL
            <input
              className={field}
              type="url"
              name="url"
              placeholder="https://"
              required
              defaultValue={
                status === "Inactive"
                  ? (row.url ?? "")
                  : (current?.destination ?? row.url ?? "")
              }
            />
          </label>
          <label className="grid gap-1">
            Valid through
            <input
              className={field}
              type="date"
              name="until"
              min={today}
              required
              defaultValue={
                active
                  ? current.validUntil
                  : row.until && row.until >= today
                    ? row.until
                    : addCalendarDays(today, 30)
              }
            />
          </label>
          <Button disabled={pending} type="submit">
            {current ? "Replace link" : "Create tracked link"}
          </Button>
        </form>
      )}
      {admin && current && (
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" disabled={pending} onClick={() => change()}>
            Revoke link
          </Button>
          {active && !closed && !sent && (
            <Button
              disabled={pending}
              onClick={() => {
                if (
                  !confirm(
                    "Already sent this proposal? This records the send, moves it to Proposal sent and creates a 7-day follow-up.",
                  )
                )
                  return;
                start(async () => {
                  const r = await markProposalSent({
                    id: row.id,
                    proposalUrl: current.destination,
                    proposalValidUntil: current.validUntil,
                  });
                  notify(
                    r.ok ? "Send recorded. Follow-up due in 7 days." : r.error,
                  );
                  router.refresh();
                });
              }}
            >
              Mark proposal sent
            </Button>
          )}
        </div>
      )}
      <p role="status">{note}</p>
      {fresh && (
        <div className="flex flex-wrap items-center gap-2">
          <input
            className={field + " flex-1"}
            aria-label="Tracked link"
            readOnly
            value={fresh}
            onFocus={(e) => e.target.select()}
          />
          <Button
            variant="outline"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(fresh);
                notify("Link copied.");
              } catch {
                notify("Select and copy the link manually.");
              }
            }}
          >
            Copy link
          </Button>
          <a
            className="text-brand-600 underline"
            href={
              buildMailtoUrl({
                subject: `Sponsorship proposal for ${event}`,
                body: `Please review the sponsorship proposal for ${row.name}:\n\n${fresh}`,
              }).href
            }
          >
            Draft in mail app
          </a>
        </div>
      )}
      {admin && (
        <OutreachComposer
          key={fresh}
          id={row.id}
          subject={`Sponsorship proposal for ${event}`}
          body={
            fresh
              ? `Please review the sponsorship proposal for ${row.name}:\n\n${fresh}`
              : ""
          }
        />
      )}
      {links.length > 0 && (
        <details>
          <summary className="cursor-pointer">
            Link history ({links.length})
          </summary>
          {links.map((l) => (
            <p className="mt-2" key={l.id}>
              {stamp(l.createdAt)} · {state(row, l, today)} · {l.openCount}{" "}
              clicks · First {stamp(l.first)} · Last {stamp(l.last)} · Expires{" "}
              {l.validUntil}
            </p>
          ))}
        </details>
      )}
    </section>
  );
}
