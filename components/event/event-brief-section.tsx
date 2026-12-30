"use client";

import { ClipboardList } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  analyzeEvent,
  discardEventBriefDraft,
  saveEventBrief,
} from "@/lib/actions/event-briefs";
import type { EventBriefRow } from "@/lib/db/queries/event-briefs";
import { formatRelativeDate } from "@/lib/format";
import type { EventBrief } from "@/lib/schemas/event-brief";

const FIELDS: { key: keyof EventBrief; label: string; hint?: string }[] = [
  { key: "summary", label: "Summary" },
  { key: "audience", label: "Audience" },
  { key: "sponsorValue", label: "What sponsors get", hint: "One per line" },
  { key: "idealSponsors", label: "Good-fit sponsors", hint: "One per line" },
  { key: "buyerRoles", label: "People to approach", hint: "One per line" },
  { key: "exclusions", label: "Do not approach", hint: "One per line" },
  {
    key: "searchQueries",
    label: "Discovery searches",
    hint: "One per line, up to 6",
  },
];

type FormState = Record<keyof EventBrief, string>;

const toForm = (brief: EventBrief) =>
  Object.fromEntries(
    FIELDS.map(({ key }) => {
      const value = brief[key];
      return [key, Array.isArray(value) ? value.join("\n") : value];
    }),
  ) as FormState;

const toLines = (text: string) =>
  text
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);

const toBrief = (form: FormState): EventBrief => ({
  summary: form.summary,
  audience: form.audience,
  sponsorValue: toLines(form.sponsorValue),
  idealSponsors: toLines(form.idealSponsors),
  buyerRoles: toLines(form.buyerRoles),
  exclusions: toLines(form.exclusions),
  searchQueries: toLines(form.searchQueries),
});

type Busy = "analyze" | "save" | "approve" | "discard" | null;

export function EventBriefSection({
  eventId,
  isAdmin,
  ready,
  draft,
  approved,
  currentProspectusId,
}: {
  eventId: string;
  isAdmin: boolean;
  ready: boolean;
  draft: EventBriefRow | null;
  approved: EventBriefRow | null;
  currentProspectusId: string | null;
}) {
  const router = useRouter();
  // An open form means there is something to review; null shows the brief.
  const [form, setForm] = useState<FormState | null>(
    isAdmin && draft ? toForm(draft.content) : null,
  );
  const [hasDraft, setHasDraft] = useState(!!draft);
  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const run = async (kind: Exclude<Busy, null>, work: () => Promise<string | null>) => {
    setBusy(kind);
    setError(null);
    setNote(null);
    try {
      const failure = await work();
      if (failure) setError(failure);
      else router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setBusy(null);
    }
  };

  const analyze = () => {
    if (form && !window.confirm("Replace this draft with a new analysis?")) return;
    void run("analyze", async () => {
      const res = await analyzeEvent({ eventId });
      if (!res.ok) return res.error;
      setForm(toForm(res.content));
      setHasDraft(true);
      return null;
    });
  };

  const save = (approve: boolean) =>
    void run(approve ? "approve" : "save", async () => {
      if (!form) return null;
      const res = await saveEventBrief({
        eventId,
        content: toBrief(form),
        approve,
      });
      if (!res.ok) return res.error;
      setHasDraft(!approve);
      if (approve) setForm(null);
      else setNote("Draft saved");
      return null;
    });

  const discard = () => {
    if (hasDraft && !window.confirm("Discard this draft?")) return;
    void run("discard", async () => {
      if (hasDraft) {
        const res = await discardEventBriefDraft({ eventId });
        if (!res.ok) return res.error;
      }
      setHasDraft(false);
      setForm(null);
      return null;
    });
  };

  if (!isAdmin && !approved) return null;

  const outdated =
    !!approved &&
    !!currentProspectusId &&
    approved.prospectusId !== currentProspectusId;

  return (
    <section className="surface-card p-4 dark:bg-zinc-900">
      <div className="flex flex-wrap items-center gap-2">
        <ClipboardList className="h-4 w-4 text-slate-400" aria-hidden />
        <h2 className="text-sm font-semibold">Sponsor brief</h2>
        {form ? (
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-900 dark:bg-amber-950 dark:text-amber-200">
            {hasDraft ? "Draft" : "Editing"}
          </span>
        ) : null}
        {isAdmin && ready ? (
          <div className="ml-auto flex gap-2">
            {approved && !form ? (
              <Button
                size="sm"
                variant="outline"
                disabled={busy !== null}
                onClick={() => setForm(toForm(approved.content))}
              >
                Edit
              </Button>
            ) : null}
            <Button
              size="sm"
              variant={approved || form ? "outline" : "default"}
              loading={busy === "analyze"}
              disabled={busy !== null}
              onClick={analyze}
            >
              {approved || form ? "Analyze again" : "Analyze event"}
            </Button>
          </div>
        ) : null}
      </div>

      {error ? (
        <p role="alert" className="mt-2 text-xs text-red-600 dark:text-red-400">
          {error}
        </p>
      ) : null}

      {!ready ? (
        <p className="mt-3 text-sm text-slate-500">
          Apply database migration 0021 to turn on the sponsor brief.
        </p>
      ) : form ? (
        <div className="mt-3 space-y-3">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Discovery, Research and email drafts use this brief once you approve
            it.
          </p>
          <div className="grid gap-3 lg:grid-cols-2">
            {FIELDS.map(({ key, label, hint }) => (
              <label key={key} className="block text-sm">
                <span className="font-medium">{label}</span>
                {hint ? (
                  <span className="ml-1.5 text-xs text-slate-500 dark:text-slate-400">
                    {hint}
                  </span>
                ) : null}
                <textarea
                  rows={5}
                  value={form[key]}
                  onChange={(e) => {
                    const { value } = e.target;
                    setForm((prev) => prev && { ...prev, [key]: value });
                  }}
                  className="mt-1 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus-visible:border-brand-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/25 dark:border-slate-700 dark:bg-zinc-900 dark:text-slate-100"
                />
              </label>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              loading={busy === "approve"}
              disabled={busy !== null}
              onClick={() => save(true)}
            >
              Approve
            </Button>
            <Button
              size="sm"
              variant="outline"
              loading={busy === "save"}
              disabled={busy !== null}
              onClick={() => save(false)}
            >
              Save draft
            </Button>
            <Button
              size="sm"
              variant="ghost"
              loading={busy === "discard"}
              disabled={busy !== null}
              onClick={discard}
            >
              {hasDraft ? "Discard draft" : "Cancel"}
            </Button>
            {note ? (
              <span role="status" className="text-xs text-slate-500">
                {note}
              </span>
            ) : null}
          </div>
        </div>
      ) : approved ? (
        <>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Approved {formatRelativeDate(approved.updatedAt)}
            {approved.updatedByName ? ` by ${approved.updatedByName}` : ""}
            {outdated ? (
              <span className="text-amber-700 dark:text-amber-300">
                {" "}
                · The prospectus has changed since
              </span>
            ) : null}
          </p>
          <dl className="mt-3 grid gap-x-6 gap-y-4 text-sm lg:grid-cols-2">
            {FIELDS.map(({ key, label }) => {
              const value = approved.content[key];
              if (value.length === 0) return null;
              return (
                <div key={key}>
                  <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {label}
                  </dt>
                  <dd className="mt-0.5 text-slate-700 dark:text-slate-200">
                    {Array.isArray(value) ? (
                      <ul className="list-disc space-y-0.5 pl-4">
                        {value.map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="whitespace-pre-wrap">{value}</p>
                    )}
                  </dd>
                </div>
              );
            })}
          </dl>
        </>
      ) : (
        <p className="mt-3 text-sm text-slate-500">
          No brief yet. Analyze the prospectus, goals and tiers to draft who to
          approach and why. You review it before anything uses it.
        </p>
      )}
    </section>
  );
}
