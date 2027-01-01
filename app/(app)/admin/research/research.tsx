"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import {
  approvePerson,
  approveScores,
  researchSponsor,
} from "@/lib/actions/sponsor-research";
import {
  dimensions,
  weights,
  weightedScore,
  type Scorecard,
  type Candidate,
} from "@/lib/ai/sponsor-research";

type Row = {
  id: string;
  name: string;
  status: string;
  ratings: Scorecard | null;
};
const colors = [
  "",
  "bg-rose-100 text-rose-900",
  "bg-orange-100 text-orange-900",
  "bg-zinc-100 text-zinc-700",
  "bg-teal-100 text-teal-900",
  "bg-teal-700 text-white",
];
const field =
  "rounded-md border border-zinc-300 bg-white p-2 text-sm text-zinc-900";

export function Research({
  event,
  roles,
  rows,
  ready,
}: {
  event: string;
  roles: string[] | null;
  rows: Row[];
  ready: boolean;
}) {
  const [query, setQuery] = useState("");
  const [unrated, setUnrated] = useState(false);
  const [selected, select] = useState("");
  const current = rows.find((row) => row.id === selected);
  const ranked = rows
    .filter(
      (r) =>
        (!unrated || !r.ratings) &&
        r.name.toLowerCase().includes(query.trim().toLowerCase()),
    )
    .map((row) => ({
      ...row,
      total: row.ratings ? weightedScore(row.ratings) : 0,
    }))
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <header>
        <p className="text-xs font-medium text-zinc-500">
          {event} · {rows.filter((r) => r.ratings).length} of {rows.length}{" "}
          scored
        </p>
        <h1 className="mt-1 text-2xl font-semibold">Sponsor heat map</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Select a company to review evidence or find contacts. Scores range
          from 1 (weak) to 5 (strong).
        </p>
      </header>
      {!ready && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          Scoring requires migration 0022.
        </p>
      )}
      {roles === null && (
        <p className="text-sm">
          Approve a sponsor brief to enable AI suggestions and Contact Finder.
        </p>
      )}
      <div className="flex flex-wrap items-center gap-4 text-sm">
        <input
          className={field}
          aria-label="Search companies"
          placeholder="Search companies"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <label>
          <input
            type="checkbox"
            checked={unrated}
            onChange={(e) => setUnrated(e.target.checked)}
          />{" "}
          Unscored only
        </label>
        <span className="text-zinc-500">{ranked.length} results</span>
      </div>
      {current && (
        <Review
          key={current.id}
          row={current}
          roles={roles}
          ready={ready}
          close={() => select("")}
        />
      )}
      <div className="overflow-x-auto rounded-xl border border-zinc-200">
        <table className="w-full text-center text-sm">
          <thead className="bg-zinc-100 text-xs text-zinc-700">
            <tr>
              <th className="p-3 text-left">Company</th>
              <th>Score</th>
              {dimensions.map((label, i) => (
                <th className="p-3" key={label}>
                  {label} {weights[i] === 2 && "×2"}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ranked.map((r) => (
              <tr
                className="border-t border-zinc-200 hover:bg-zinc-500/5"
                key={r.id}
              >
                <td className="min-w-44 p-3 text-left">
                  <button
                    className="font-semibold text-brand-600 hover:underline"
                    onClick={() => {
                      select(r.id);
                      document.querySelector("main")?.scrollTo(0, 0);
                    }}
                  >
                    {r.name}
                  </button>
                  <div className="text-xs text-zinc-500">
                    {r.status.replaceAll("_", " ")}
                  </div>
                </td>
                <td className="font-semibold tabular-nums">
                  {r.total ? r.total.toFixed(2) : "—"}
                </td>
                {dimensions.map((d, i) => {
                  const item = r.ratings?.[i];
                  return (
                    <td key={d} className="p-1">
                      {item ? (
                        <span
                          title={item.evidence}
                          className={
                            "block rounded-md py-2 font-medium " +
                            colors[item.score]
                          }
                        >
                          {item.score}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        {!ranked.length && (
          <p className="p-5 text-sm">No companies match this view.</p>
        )}
      </div>
    </div>
  );
}

function Review({
  row,
  roles,
  ready,
  close,
}: {
  row: Row;
  roles: string[] | null;
  ready: boolean;
  close: () => void;
}) {
  const router = useRouter();
  const [ratings, setRatings] = useState(
    row.ratings ?? dimensions.map(() => ({ score: 0, evidence: "" })),
  );
  const [role, setRole] = useState(roles?.[0] ?? "Corporate partnerships");
  const [people, setPeople] = useState<Candidate[]>([]);
  const [message, notify] = useState("");
  const [pending, start] = useTransition();
  function run(task: () => Promise<void>) {
    notify("");
    start(async () => {
      try {
        await task();
      } catch {
        notify(
          "Could not complete the request. Refresh to verify the saved state.",
        );
      }
    });
  }
  function suggest(searchRole?: string) {
    run(async () => {
      if (searchRole) setPeople([]);
      const result = await researchSponsor(row.id, searchRole);
      if ("error" in result) return notify(result.error);
      if ("ratings" in result) {
        setRatings(result.ratings);
        notify(
          "AI draft. Verify each rating and replace unknowns before approval.",
        );
      } else {
        setPeople(result.contacts);
        notify(
          result.contacts.length
            ? "Check each source before adding a contact."
            : "No matches with verifiable names and titles.",
        );
      }
    });
  }
  return (
    <section className="space-y-4 rounded-xl border border-zinc-300 p-4 text-sm">
      <div className="flex items-center justify-between gap-3">
        <Link
          className="text-lg font-semibold hover:underline"
          href={`/companies?record=${row.id}`}
        >
          {row.name} ↗
        </Link>
        <Button variant="ghost" disabled={pending} onClick={close}>
          Close
        </Button>
      </div>
      <fieldset
        disabled={pending}
        className="grid gap-6 lg:grid-cols-[3fr_2fr]"
      >
        {ready && (
          <form
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              run(async () => {
                const error = await approveScores(row.id, ratings);
                if (!error) router.refresh();
                notify(error ?? "Scores approved and saved.");
              });
            }}
          >
            {dimensions.map((label, i) => (
              <div
                key={label}
                className="grid grid-cols-[1fr_4rem] items-center gap-2 sm:grid-cols-[9rem_4rem_1fr]"
              >
                <label htmlFor={"score-" + i}>{label}</label>
                <select
                  className={field}
                  required
                  id={"score-" + i}
                  value={ratings[i]!.score || ""}
                  onChange={(e) =>
                    setRatings(
                      ratings.map((r, j) =>
                        i === j ? { ...r, score: Number(e.target.value) } : r,
                      ),
                    )
                  }
                >
                  <option value="">—</option>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
                <textarea
                  className={field + " col-span-2 sm:col-span-1"}
                  rows={2}
                  required
                  maxLength={500}
                  placeholder="Evidence or source"
                  aria-label={label + " evidence"}
                  value={ratings[i]!.evidence}
                  onChange={(e) =>
                    setRatings(
                      ratings.map((r, j) =>
                        i === j ? { ...r, evidence: e.target.value } : r,
                      ),
                    )
                  }
                />
              </div>
            ))}
            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit">Approve scores</Button>
              <Button
                type="button"
                variant="outline"
                disabled={!roles}
                onClick={() => suggest()}
              >
                Suggest with AI
              </Button>
              {ratings.every((r) => r.score) && (
                <strong>{weightedScore(ratings).toFixed(2)} / 5</strong>
              )}
            </div>
          </form>
        )}
        <div className="min-w-0 space-y-3">
          <h2 className="font-semibold">Contact Finder</h2>
          <p>
            Search public sources for a role. Only approved names and job titles
            are added to the company.
          </p>
          <input
            className={field + " w-full"}
            list="roles"
            aria-label="Contact role"
            maxLength={100}
            value={role}
            onChange={(e) => {
              setRole(e.target.value);
              setPeople([]);
            }}
          />
          <datalist id="roles">
            {roles?.map((r) => (
              <option key={r} value={r} />
            ))}
          </datalist>
          <Button
            variant="outline"
            disabled={!roles || role.trim().length < 2}
            onClick={() => suggest(role.trim())}
          >
            Find contacts
          </Button>
          {people.map((c) => (
            <article
              key={c.firstName + " " + c.lastName}
              className="space-y-2 rounded-md border p-3"
            >
              <strong>
                {c.firstName} {c.lastName} · {c.title}
              </strong>
              <blockquote className="break-words">{c.quote}</blockquote>
              <a
                href={c.url}
                target="_blank"
                rel="noopener noreferrer"
                className="block underline"
              >
                Check source ↗
              </a>
              <Button
                onClick={() =>
                  run(async () => {
                    const error = await approvePerson(row.id, c);
                    if (!error) setPeople(people.filter((p) => p !== c));
                    notify(error ?? "Contact saved.");
                  })
                }
              >
                Approve contact
              </Button>
            </article>
          ))}
        </div>
      </fieldset>
      <p role="status" className="font-medium">
        {pending ? "Working…" : message}
      </p>
    </section>
  );
}
