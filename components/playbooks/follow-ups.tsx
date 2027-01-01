import Link from "next/link";
import { followUpAction } from "@/lib/actions/follow-ups";
import { followUpPreview, intervals } from "@/lib/db/queries/follow-ups";
import { env } from "@/lib/env";
import { Button } from "@/components/ui/button";

export type FollowUpParams = {
  days?: string;
  notice?: string;
  created?: string;
};

export async function FollowUps({
  eventId,
  name,
  params,
}: {
  eventId: string;
  name: string;
  params: FollowUpParams;
}) {
  const requested = intervals.find((d) => String(d) === params.days);
  const preview = await followUpPreview(eventId, requested);
  if (!preview)
    return (
      <p className="text-sm text-zinc-500">
        Automatic follow-ups will be available after migration 0023.
      </p>
    );
  const { enabled, delayDays, rows, savedDays } = preview;
  const notice =
    params.notice === "saved"
      ? "Daily settings saved."
      : params.notice === "changed"
        ? "Event changed. Review this event before continuing."
        : params.notice === "invalid"
          ? "Review the settings and try again."
          : params.created && /^\d+$/.test(params.created)
            ? `Tasks created: ${params.created}.`
            : null;
  return (
    <section className="space-y-4 rounded-xl border border-zinc-200 bg-white p-5 text-sm dark:border-zinc-700 dark:bg-zinc-900">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">
          Automatic follow-ups · {name}
        </h2>
        <span className="rounded-md bg-zinc-100 px-3 py-1 text-xs font-medium text-zinc-800">
          {enabled
            ? `Daily at 13:00 UTC · ${savedDays} days`
            : "Daily schedule off"}
        </span>
      </div>
      <p>
        Create internal tasks for due next actions or overdue follow-ups. Tasks
        are due today and go to the active company owner when available. No
        email is sent.
      </p>
      <details className="text-zinc-600 dark:text-zinc-300">
        <summary className="cursor-pointer">Which companies qualify?</summary>
        <p className="mt-2">
          A next action after the last contact takes priority. Otherwise the
          delay starts at the last contact. The event timezone determines the
          day. Companies with no dates, open tasks, bounced or deferred tags,
          and closed prospects are skipped. Ended events are excluded.
          Completing or deleting a reminder will not recreate it for the same
          date and trigger.
        </p>
      </details>
      <form action="/playbooks" className="flex flex-wrap items-center gap-3">
        <label>
          Days since last contact{" "}
          <select
            key={delayDays}
            name="days"
            defaultValue={delayDays}
            className="ml-2 rounded border bg-transparent p-2"
          >
            {intervals.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </label>
        <Button variant="outline" type="submit">
          Preview
        </Button>
      </form>
      {notice && <p role="status">{notice}</p>}
      <h3 className="font-semibold">
        {rows.length} eligible · {delayDays}-day preview
      </h3>
      {rows.length > 0 && (
        <div className="max-h-56 overflow-auto rounded-lg border border-zinc-200">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 bg-zinc-100 text-xs text-zinc-700">
              <tr>
                {["Company", "Reason", "Eligible since", "Owner"].map((s) => (
                  <th key={s} className="p-2">
                    {s}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-t border-zinc-200">
                  <td className="p-2">
                    <Link
                      className="text-brand-600 hover:underline"
                      href={`/companies?record=${row.id}`}
                    >
                      {row.name}
                    </Link>
                  </td>
                  <td className="p-2">
                    {row.kind === "action"
                      ? "Next action due"
                      : "Contact overdue"}
                  </td>
                  <td className="p-2">{row.due}</td>
                  <td className="p-2">{row.owner ?? "Unassigned"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <form action={followUpAction} className="flex flex-wrap gap-2">
        <input type="hidden" name="eventId" value={eventId} />
        <input type="hidden" name="days" value={delayDays} />
        <Button type="submit" name="mode" value="run" disabled={!rows.length}>
          Create eligible tasks now
        </Button>
        {(!enabled || delayDays !== savedDays) && (
          <Button type="submit" name="mode" value="enable" variant="outline">
            {enabled ? "Update" : "Enable"} daily · {delayDays} days
          </Button>
        )}
        {enabled && (
          <Button type="submit" name="mode" value="disable" variant="outline">
            Pause daily
          </Button>
        )}
        <Link
          className="self-center px-2 text-brand-600 hover:underline"
          href="/tasks"
        >
          View tasks →
        </Link>
      </form>
      {!env.CRON_SECRET && (
        <p className="text-xs text-amber-700">
          The scheduler needs CRON_SECRET before daily runs can start. Manual
          runs work now.
        </p>
      )}
    </section>
  );
}
