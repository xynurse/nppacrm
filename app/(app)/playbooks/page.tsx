import {
  FollowUps,
  type FollowUpParams,
} from "@/components/playbooks/follow-ups";
import { requireSession } from "@/lib/auth";
import {
  playbookEvent,
  playbookCompanies,
  eventPlaybooks,
} from "@/lib/db/queries/playbooks";
import { todayInTimeZone } from "@/lib/dates";
import { PlaybooksPanel } from "@/components/playbooks/playbooks-panel";

export default async function PlaybooksPage({
  searchParams,
}: {
  searchParams: Promise<FollowUpParams>;
}) {
  const session = await requireSession();
  const activeEvent = await playbookEvent(session.user.activeEventId);
  if (!activeEvent) {
    return (
      <div className="space-y-2">
        <h1 className="font-display text-xl font-semibold tracking-tight">
          Playbooks
        </h1>
        <p className="text-sm text-zinc-500">No active event.</p>
      </div>
    );
  }

  const [companies, custom] = await Promise.all([
    playbookCompanies(activeEvent.id),
    eventPlaybooks(activeEvent.id),
  ]);
  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-xl font-semibold tracking-tight">
          Playbooks
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Apply a sequenced set of follow-up tasks to a prospect.
        </p>
      </div>
      {session.user.role === "admin" && (
        <FollowUps
          eventId={activeEvent.id}
          name={activeEvent.name}
          params={await searchParams}
        />
      )}
      <PlaybooksPanel
        key={activeEvent.id}
        eventId={activeEvent.id}
        today={todayInTimeZone(activeEvent.timezone)}
        companies={companies}
        custom={custom}
        admin={session.user.role === "admin"}
      />
    </div>
  );
}
