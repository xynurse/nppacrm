"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { reviewRepresentatives } from "@/lib/actions/representatives";
import type { pendingRepresentatives } from "@/lib/db/queries/representatives";
type Row = Awaited<ReturnType<typeof pendingRepresentatives>>[number];

export function RepresentativeReview({ items }: { items: Row[] }) {
  const [pending, start] = useTransition();
  const [note, notify] = useState("");
  const router = useRouter();
  function review(row: Row, approve: boolean) {
    start(async () => {
      try {
        const ok = await reviewRepresentatives({
          id: row.id,
          approve,
          current: row.current,
        });
        notify(
          ok
            ? approve
              ? "Representative list updated."
              : "Request dismissed."
            : "The record changed. Review the latest values.",
        );
        router.refresh();
      } catch {
        notify("Unable to confirm the change. Refresh before retrying.");
      }
    });
  }
  return (
    <div className="space-y-3 text-sm">
      {items.length > 0 && (
        <h2 className="font-semibold">
          Representative requests ({items.length})
        </h2>
      )}
      {items.map((r) => (
        <article key={r.id} className="surface-card space-y-2 break-words p-4">
          <strong>{r.name}</strong> · {r.submitted.toISOString().slice(0, 10)}
          <p className="whitespace-pre-wrap">Current · {r.current || "None"}</p>
          <p className="whitespace-pre-wrap">Requested · {r.names}</p>
          <div className="flex gap-2">
            <Button disabled={pending} onClick={() => review(r, true)}>
              Approve names
            </Button>
            <Button
              variant="outline"
              disabled={pending}
              onClick={() => review(r, false)}
            >
              Dismiss
            </Button>
          </div>
        </article>
      ))}
      <p role="status">{note}</p>
    </div>
  );
}
