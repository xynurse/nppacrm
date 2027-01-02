"use client";
import { useState, useTransition } from "react";
import { draftOutreachEmail } from "@/lib/actions/email";
import { outreachOptions, sendOutreach } from "@/lib/actions/outbound";
import { buildMailtoUrl } from "@/lib/mailto";
import { Button } from "@/components/ui/button";

const field =
  "w-full rounded border border-zinc-300 bg-white p-2 text-sm text-zinc-900";
export function OutreachComposer({
  id,
  subject,
  body,
}: {
  id: string;
  subject: string;
  body: string;
}) {
  const [options, setOptions] =
    useState<Awaited<ReturnType<typeof outreachOptions>>>();
  const [person, select] = useState("");
  const [title, setTitle] = useState(subject);
  const [text, setText] = useState(body);
  const [result, setResult] = useState("");
  const [pending, start] = useTransition();
  const [drafting, setDrafting] = useState(false);
  const [submitted, lock] = useState(false);
  const contact = options?.choices.find((p) => p.id === person);
  const mail = buildMailtoUrl({
    to: contact?.email,
    subject: title,
    body: text,
  });
  if (!options)
    return (
      <div>
        <Button
          variant="outline"
          disabled={pending}
          onClick={() =>
            start(async () => {
              try {
                setOptions(await outreachOptions(id));
                setResult("");
              } catch {
                setResult("Could not load recipients.");
              }
            })
          }
        >
          Compose email
        </Button>{" "}
        {result}
      </div>
    );
  return (
    <form
      className="space-y-2 rounded-lg border p-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (
          !contact ||
          submitted ||
          !options.enabled ||
          !confirm(
            `Send this email now from ${options.from} to ${contact.email}?`,
          )
        )
          return;
        const request = {
          id: crypto.randomUUID(),
          eventCompanyId: id,
          contactId: contact.id,
          recipient: contact.email,
          subject: title,
          body: text,
          confirmed: true,
        };
        lock(true);
        start(async () => {
          try {
            setResult(await sendOutreach(request));
          } catch {
            setResult("Status unknown. Check the provider before retrying.");
          }
        });
      }}
    >
      <fieldset className="space-y-2" disabled={pending || submitted}>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            if (
              text &&
              !confirm(
                "Replace the message with an AI draft? The original proposal link will be appended.",
              )
            )
              return;
            setDrafting(true);
            start(async () => {
              try {
                const draft = await draftOutreachEmail({ eventCompanyId: id });
                if (!draft.ok) return setResult(draft.error);
                setTitle(draft.subject);
                setText([draft.body, body].filter(Boolean).join("\n\n"));
                select(
                  options.choices.find((p) => p.id === draft.contactId)?.id ??
                    "",
                );
                setResult("Check the recipient and wording before sending.");
              } catch {
                setResult("Drafting failed. You can still write a message.");
              } finally {
                setDrafting(false);
              }
            });
          }}
        >
          Draft with AI
        </Button>
        <label className="block">
          Recipient
          <select
            className={field}
            required
            value={person}
            onChange={(e) => select(e.target.value)}
          >
            <option value="">Choose a saved contact</option>
            {options.choices.map((p) => (
              <option value={p.id} key={p.id}>
                {p.name} · {p.email}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          Subject
          <input
            className={field}
            required
            maxLength={280}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <label className="block">
          Message
          <textarea
            className={field}
            rows={6}
            required
            maxLength={20000}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        {options.recent && (
          <p>
            Latest submission · {options.recent.status} ·{" "}
            {new Date(options.recent.at).toLocaleString()}
          </p>
        )}
        {options.enabled ? (
          <p>
            From {options.from}. Sending logs an email. Record proposal status
            separately.
          </p>
        ) : (
          <p>Direct sending is unavailable for this company or deployment.</p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          {options.enabled && (
            <Button type="submit" disabled={!contact || submitted}>
              Send email
            </Button>
          )}
          {!submitted && !mail.truncated && (
            <a className="underline" href={mail.href}>
              Open in mail app
            </a>
          )}
          <Button
            type="button"
            variant="outline"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(text);
                setResult("Message copied.");
              } catch {
                setResult("Select the message and copy manually.");
              }
            }}
          >
            Copy message
          </Button>
        </div>
      </fieldset>
      <p role="status">
        {drafting ? "Drafting…" : pending ? "Sending…" : result}
      </p>
    </form>
  );
}
