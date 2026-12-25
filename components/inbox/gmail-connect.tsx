"use client";

import { Check, Copy, Mail } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { connectMailbox, disconnectMailbox } from "@/lib/actions/email-inbox";
import type { EmailConnectionMeta } from "@/lib/db/queries/email-inbox";
import { APPS_SCRIPT_MANIFEST, buildAppsScript } from "@/lib/email/apps-script";
import { formatRelativeDate } from "@/lib/format";

function CopyButton({ label, text }: { label: string; text: string }) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  // Clipboard blocked: show the text so it can be copied by hand.
  if (failed) {
    return (
      <textarea
        readOnly
        value={text}
        rows={6}
        aria-label={label}
        onFocus={(e) => e.target.select()}
        className="w-full rounded-md border border-zinc-200 p-2 font-mono text-[11px]"
      />
    );
  }
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1600);
        } catch {
          setFailed(true);
        }
      }}
    >
      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      {copied ? "Copied" : label}
    </Button>
  );
}

export function GmailConnect({
  connection,
}: {
  connection: EmailConnectionMeta | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [script, setScript] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const connect = () => {
    if (
      connection &&
      !window.confirm("Create a new script? The current one will stop syncing.")
    ) {
      return;
    }
    setError(null);
    startTransition(async () => {
      try {
        const res = await connectMailbox();
        if (!res.ok) {
          setError(res.error);
          return;
        }
        setScript(
          buildAppsScript(`${window.location.origin}/api/email/ingest`, res.token),
        );
        router.refresh();
      } catch {
        setError("Could not connect. Please try again.");
      }
    });
  };

  const disconnect = () => {
    if (!window.confirm("Disconnect Gmail? New emails will stop arriving.")) return;
    setError(null);
    startTransition(async () => {
      try {
        await disconnectMailbox();
        setScript(null);
        router.refresh();
      } catch {
        setError("Could not disconnect. Please try again.");
      }
    });
  };

  return (
    <section className="space-y-3 rounded-xl border border-zinc-200 bg-white p-4 shadow-[var(--shadow-card)]">
      <div className="flex flex-wrap items-center gap-3">
        <Mail className="h-4 w-4 text-brand-600" aria-hidden />
        <div className="min-w-0 flex-1 text-sm">
          {connection ? (
            <>
              <p className="font-medium text-zinc-900">
                {connection.mailbox ?? "Gmail"}
              </p>
              <p className="text-xs text-zinc-500">
                {connection.lastSyncAt
                  ? `Last synced ${formatRelativeDate(connection.lastSyncAt)}`
                  : "Waiting for the first sync"}
              </p>
            </>
          ) : (
            <>
              <p className="font-medium text-zinc-900">Connect Gmail</p>
              <p className="text-xs text-zinc-500">
                Read-only. Only emails with contacts already in the CRM are
                copied; the rest of your mailbox never leaves Google.
              </p>
            </>
          )}
        </div>
        <Button
          size="sm"
          variant={connection ? "outline" : "default"}
          loading={pending}
          onClick={connect}
        >
          {connection ? "New script" : "Connect"}
        </Button>
        {connection ? (
          <Button size="sm" variant="ghost" disabled={pending} onClick={disconnect}>
            Disconnect
          </Button>
        ) : null}
      </div>

      {error ? (
        <p className="text-xs text-red-600" role="alert">
          {error}
        </p>
      ) : null}

      {script ? (
        <div className="space-y-3 border-t border-zinc-100 pt-3 text-sm text-zinc-700">
          <p className="text-xs text-amber-700">
            The script contains a private key and is shown only now. Don&apos;t
            share it.
          </p>
          <ol className="list-decimal space-y-3 pl-5">
            <li>
              While signed in to the Gmail account, open{" "}
              <a
                href="https://script.google.com/create"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-brand-700 underline"
              >
                script.google.com/create
              </a>
              .
            </li>
            <li className="space-y-1.5">
              <p>
                Replace everything in <strong>Code.gs</strong> with the script.
              </p>
              <CopyButton label="Copy script" text={script} />
            </li>
            <li className="space-y-1.5">
              <p>
                In <strong>Project Settings</strong>, turn on “Show
                appsscript.json”. Back in the editor, replace that file with the
                settings.
              </p>
              <CopyButton label="Copy settings" text={APPS_SCRIPT_MANIFEST} />
            </li>
            <li>
              Save, choose <strong>setup</strong> in the toolbar, click{" "}
              <strong>Run</strong>, and approve access. It brings in the last 30
              days, then checks every 15 minutes.
            </li>
          </ol>
        </div>
      ) : null}
    </section>
  );
}
