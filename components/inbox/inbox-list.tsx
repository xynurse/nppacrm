"use client";

import { ArrowDownLeft, ArrowUpRight, Sparkles } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { NlUpdateDialog } from "@/components/ai/nl-update-dialog";
import { Button } from "@/components/ui/button";
import { dismissInboxEmails, logInboxEmails } from "@/lib/actions/email-inbox";
import type { InboxEmailRow } from "@/lib/db/queries/email-inbox";
import { formatRelativeDate } from "@/lib/format";

/** Matches `inboxIdsSchema`. */
const BATCH = 50;

function promptFor(email: InboxEmailRow): string {
  const who =
    email.direction === "inbound"
      ? `Email received from ${email.contactName ?? email.fromAddress} at ${email.companyName}`
      : `Email sent to ${email.contactName ?? "a contact"} at ${email.companyName}`;
  return [
    `${who} on ${new Date(email.sentAt).toISOString().slice(0, 10)}.`,
    "It is already logged: suggest only status changes, next action dates, and tasks.",
    `Subject: ${email.subject ?? "(none)"}`,
    "",
    email.body ?? "",
  ]
    .join("\n")
    .slice(0, 12_000);
}

export function InboxList({
  emails,
  connected,
}: {
  emails: InboxEmailRow[];
  connected: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const [open, setOpen] = useState<string | null>(null);
  const [aiText, setAiText] = useState<string | null>(null);

  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(
    null,
  );

  const visible = emails.filter((e) => !hidden.has(e.id));

  const run = (
    ids: string[],
    action: typeof logInboxEmails,
    done: string,
    after?: () => void,
  ) => {
    setHidden((prev) => new Set([...prev, ...ids]));
    startTransition(async () => {
      let error: string | null = null;
      try {
        const res = await action({ ids });
        if (!res.ok) error = res.error;
      } catch {
        error = "Something went wrong. Please try again.";
      }
      if (error) {
        setHidden((prev) => new Set([...prev].filter((id) => !ids.includes(id))));
        setNotice({ text: error, error: true });
        return;
      }
      setNotice({ text: done, error: false });
      after?.();
    });
  };

  const logAll = () => {
    const ids = visible.slice(0, BATCH).map((e) => e.id);
    if (
      !window.confirm(
        `Log ${ids.length} email${ids.length === 1 ? "" : "s"}? Your whole team will be able to read them.`,
      )
    ) {
      return;
    }
    run(ids, logInboxEmails, `Logged ${ids.length}`);
  };

  return (
    <>
      <p
        role="status"
        className={`min-h-4 text-xs ${notice?.error ? "text-red-600" : "text-emerald-700"}`}
      >
        {notice?.text}
      </p>
      {visible.length === 0 ? (
        <p className="rounded-xl border border-dashed border-zinc-200 bg-white px-4 py-10 text-center text-sm text-zinc-500">
          {connected
            ? "Nothing to review. New sponsor emails show up here."
            : "Connect Gmail to start bringing in sponsor emails."}
        </p>
      ) : (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span>{visible.length} to review</span>
            <Button size="sm" variant="outline" disabled={pending} onClick={logAll}>
              {visible.length > BATCH ? `Log newest ${BATCH}` : "Log all"}
            </Button>
          </div>
          <ul className="space-y-2">
            {visible.map((email) => {
              const inbound = email.direction === "inbound";
              const Icon = inbound ? ArrowDownLeft : ArrowUpRight;
              const expanded = open === email.id;
              return (
                <li
                  key={email.id}
                  className="rounded-xl border border-zinc-200 bg-white p-4 shadow-[var(--shadow-card)]"
                >
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-500">
                    <Icon
                      className={`h-3.5 w-3.5 ${inbound ? "text-emerald-600" : "text-zinc-400"}`}
                      aria-label={inbound ? "Received" : "Sent"}
                    />
                    <Link
                      href={`/companies?record=${email.eventCompanyId}`}
                      className="font-medium text-zinc-900 hover:underline"
                    >
                      {email.companyName}
                    </Link>
                    <span>{email.contactName ?? email.fromAddress}</span>
                    <span className="ml-auto">{formatRelativeDate(email.sentAt)}</span>
                  </div>
                  <button
                    type="button"
                    className="mt-1.5 block w-full text-left"
                    aria-expanded={expanded}
                    onClick={() => setOpen(expanded ? null : email.id)}
                  >
                    <span className="block text-sm font-medium text-zinc-900">
                      {email.subject ?? "(no subject)"}
                    </span>
                    <span
                      className={`mt-0.5 whitespace-pre-wrap break-words text-sm text-zinc-600 ${
                        expanded ? "block max-h-96 overflow-y-auto" : "line-clamp-2"
                      }`}
                    >
                      {email.body ?? "(no text)"}
                    </span>
                  </button>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <Button
                      size="sm"
                      disabled={pending}
                      onClick={() =>
                        run([email.id], logInboxEmails, `Logged to ${email.companyName}`)
                      }
                    >
                      Log
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={pending}
                      onClick={() =>
                        run(
                          [email.id],
                          logInboxEmails,
                          `Logged to ${email.companyName}`,
                          () => setAiText(promptFor(email)),
                        )
                      }
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Log + suggest updates
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={pending}
                      onClick={() => run([email.id], dismissInboxEmails, "Dismissed")}
                    >
                      Dismiss
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {aiText !== null ? (
        <NlUpdateDialog
          open
          onOpenChange={(next) => {
            if (!next) setAiText(null);
          }}
          initialText={aiText}
          autoRun
        />
      ) : null}
    </>
  );
}
