"use client";
import { useState, useTransition } from "react";
import { requestRepresentatives } from "@/lib/actions/representatives";
import { Button } from "@/components/ui/button";

export function RepForm({
  token,
  current,
}: {
  token: string;
  current: string | null;
}) {
  const [sent, setSent] = useState(false);
  const [pending, start] = useTransition();
  const [error, notify] = useState("");
  if (sent)
    return <p role="status">Representative update submitted for review.</p>;
  return (
    <details className="mt-4 text-sm">
      <summary className="cursor-pointer font-medium text-brand-600">
        Request a representative update
      </summary>
      <form
        className="mt-3 grid gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const names = String(
            new FormData(e.currentTarget).get("names") ?? "",
          ).trim();
          if (!names || names === current)
            return notify("Enter the updated list of representatives.");
          start(async () => {
            try {
              if (await requestRepresentatives(token, names)) setSent(true);
              else
                notify(
                  "Unable to submit. Refresh to check for a pending request.",
                );
            } catch {
              notify("Submission failed. Please contact the event team.");
            }
          });
        }}
      >
        <label>
          On-site representative names
          <textarea
            name="names"
            className="mt-1 w-full rounded border p-2"
            disabled={pending}
            required
            maxLength={500}
            defaultValue={current ?? ""}
          />
        </label>
        <p>
          Enter the full list of names only. The event team will review it
          before replacing the current list.
        </p>
        <Button type="submit" disabled={pending}>
          Submit for review
        </Button>
        <span role="status">{error}</span>
      </form>
    </details>
  );
}
