"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  changePlaybook,
  runPlaybook,
  undoPlaybook,
} from "@/lib/actions/playbooks";
import { addCalendarDays } from "@/lib/dates";
import { PLAYBOOKS, type Playbook, type PlaybookStep } from "@/lib/playbooks";
import { Button } from "@/components/ui/button";

const input =
  "min-w-0 rounded-md border border-zinc-300 bg-white p-2 text-sm text-zinc-900";
const blankStep: PlaybookStep = {
  title: "",
  dueOffsetDays: 0,
  priority: "medium",
};
const blank: Playbook = {
  id: "",
  name: "",
  description: "",
  steps: [blankStep],
};

export function PlaybooksPanel({
  eventId,
  today,
  companies,
  custom,
  admin,
}: {
  eventId: string;
  today: string;
  companies: { id: string; name: string }[];
  custom: Playbook[] | null;
  admin: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [company, setCompany] = useState("");
  const [draft, edit] = useState<Playbook | null>(null);
  const [message, notify] = useState("");
  const [undo, setUndo] = useState<{
    eventCompanyId: string;
    taskIds: string[];
  } | null>(null);
  const selected = companies.find((c) => c.id === company);
  function submit(fn: () => Promise<void>) {
    notify("");
    start(async () => {
      try {
        await fn();
      } catch {
        notify(
          "Could not confirm the change. Refresh to check before retrying.",
        );
      }
    });
  }
  function apply(book: Playbook) {
    if (!selected) return;
    submit(async () => {
      const result = await runPlaybook({
        eventCompanyId: company,
        playbookId: book.id,
      });
      if (!result.ok) return notify(result.error);
      setUndo({ eventCompanyId: company, taskIds: result.data.taskIds });
      notify(
        `Created ${result.data.taskIds.length} tasks for ${selected.name}.`,
      );
      router.refresh();
    });
  }
  function save() {
    if (!draft) return;
    submit(async () => {
      const error = await changePlaybook({
        eventId,
        action: "save",
        id: draft.id || undefined,
        book: draft,
      });
      if (error) return notify(error);
      edit(null);
      notify("Playbook saved.");
      router.refresh();
    });
  }
  function archive(book: Playbook) {
    if (
      !window.confirm(
        `Archive “${book.name}”? Existing tasks will stay in place.`,
      )
    )
      return;
    submit(async () => {
      const error = await changePlaybook({
        eventId,
        action: "archive",
        id: book.id,
      });
      notify(error ?? "Playbook archived.");
      if (!error) router.refresh();
    });
  }
  function update(index: number, patch: Partial<PlaybookStep>) {
    if (draft)
      edit({
        ...draft,
        steps: draft.steps.map((s, i) =>
          i === index ? { ...s, ...patch } : s,
        ),
      });
  }
  return (
    <section className="space-y-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold">Outreach sequences</h2>
        {admin && custom && !draft && (
          <Button
            disabled={pending}
            onClick={() => {
              notify("");
              edit(blank);
            }}
          >
            New playbook
          </Button>
        )}
      </div>
      {admin && !custom && (
        <p>
          Custom playbooks require migration 0024. Built-in playbooks remain
          available.
        </p>
      )}
      {draft && (
        <form
          className="surface-card p-4"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <fieldset className="space-y-3" disabled={pending}>
            <legend className="font-semibold">
              {draft.id ? "Edit playbook" : "Create playbook"}
            </legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1">
                Playbook name
                <input
                  className={input}
                  required
                  maxLength={80}
                  value={draft.name}
                  onChange={(e) => edit({ ...draft, name: e.target.value })}
                />
              </label>
              <label className="grid gap-1">
                Description
                <input
                  className={input}
                  maxLength={500}
                  value={draft.description}
                  onChange={(e) =>
                    edit({ ...draft, description: e.target.value })
                  }
                />
              </label>
            </div>
            <p>
              Day 0 is the day you apply the playbook. Enter tasks in due date
              order. Changes apply to future runs only.
            </p>
            {draft.steps.map((s, i) => (
              <div className="flex flex-wrap items-end gap-2" key={i}>
                <label className="grid min-w-40 flex-1 gap-1">
                  Task {i + 1}
                  <input
                    className={input}
                    required
                    maxLength={160}
                    value={s.title}
                    onChange={(e) => update(i, { title: e.target.value })}
                  />
                </label>
                <label className="grid gap-1">
                  Day
                  <input
                    className={input + " w-20"}
                    type="number"
                    min={0}
                    max={365}
                    required
                    value={Number.isNaN(s.dueOffsetDays) ? "" : s.dueOffsetDays}
                    onChange={(e) =>
                      update(i, { dueOffsetDays: e.target.valueAsNumber })
                    }
                  />
                </label>
                <label className="grid gap-1">
                  Priority
                  <select
                    className={input}
                    value={s.priority}
                    onChange={(e) =>
                      update(i, {
                        priority: e.target.value as PlaybookStep["priority"],
                      })
                    }
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </label>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={draft.steps.length === 1}
                  onClick={() =>
                    edit({
                      ...draft,
                      steps: draft.steps.filter((_, j) => i !== j),
                    })
                  }
                >
                  Remove
                </Button>
              </div>
            ))}
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={draft.steps.length >= 20}
                onClick={() =>
                  edit({
                    ...draft,
                    steps: [
                      ...draft.steps,
                      {
                        ...blankStep,
                        dueOffsetDays: draft.steps.at(-1)?.dueOffsetDays || 0,
                      },
                    ],
                  })
                }
              >
                Add task
              </Button>
              <Button type="submit">Save playbook</Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  edit(null);
                  notify("");
                }}
              >
                Cancel
              </Button>
            </div>
          </fieldset>
        </form>
      )}
      {message && (
        <div role="status" className="flex items-center gap-2">
          {message}
          {undo && !draft && (
            <Button
              variant="outline"
              disabled={pending}
              onClick={() =>
                submit(async () => {
                  const result = await undoPlaybook(undo);
                  notify(
                    result.ok
                      ? `Removed ${result.data.count} open tasks.`
                      : result.error,
                  );
                  if (result.ok) setUndo(null);
                  router.refresh();
                })
              }
            >
              Undo last run
            </Button>
          )}
        </div>
      )}
      {!draft && (
        <>
          <label className="grid max-w-lg gap-1 font-medium">
            Company
            <select
              className={input}
              disabled={pending}
              value={company}
              onChange={(e) => {
                setCompany(e.target.value);
                notify("");
                setUndo(null);
              }}
            >
              <option value="">Choose a company</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <p className="text-zinc-500">
            Applying a playbook today creates all listed tasks assigned to you.
            No email is sent.
          </p>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {[...(custom ?? []), ...PLAYBOOKS].map((book) => {
              const editable = admin && custom?.some((c) => c.id === book.id);
              return (
                <article
                  className="surface-card flex flex-col gap-3 p-4"
                  key={book.id}
                >
                  <h3 className="break-words font-semibold">{book.name}</h3>
                  {book.description && (
                    <p className="break-words text-zinc-500">
                      {book.description}
                    </p>
                  )}
                  <ol className="flex-1 divide-y divide-zinc-200">
                    {book.steps.map((step, i) => (
                      <li key={i} className="py-2">
                        <div className="break-words">{step.title}</div>
                        <span className="text-xs text-zinc-500">
                          {addCalendarDays(today, step.dueOffsetDays)} ·{" "}
                          {step.priority} priority
                        </span>
                      </li>
                    ))}
                  </ol>
                  <div className="flex flex-wrap gap-1">
                    <Button
                      size="sm"
                      disabled={!selected || pending}
                      onClick={() => apply(book)}
                    >
                      Apply playbook
                    </Button>
                    {admin && custom && (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={pending}
                        onClick={() => {
                          notify("");
                          edit(
                            editable
                              ? book
                              : {
                                  ...book,
                                  id: "",
                                  name: ("Copy of " + book.name).slice(0, 80),
                                },
                          );
                        }}
                      >
                        {editable ? "Edit" : "Customize"}
                      </Button>
                    )}
                    {editable && (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={pending}
                        onClick={() => archive(book)}
                      >
                        Archive
                      </Button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
