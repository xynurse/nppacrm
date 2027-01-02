import { requireSession } from "@/lib/auth";
import { todayInTimeZone } from "@/lib/dates";
import { playbookEvent } from "@/lib/db/queries/playbooks";
import { proposalCompanies, proposalHistory } from "@/lib/db/queries/proposals";
import { Tracker } from "./tracker";

export default async function ProposalsPage({
  searchParams,
}: {
  searchParams: Promise<{ company?: string }>;
}) {
  const { user } = await requireSession();
  const event = await playbookEvent(user.activeEventId);
  if (!event) return <p>No active event.</p>;
  const [rows, history, params] = await Promise.all([
    proposalCompanies(event.id),
    proposalHistory(event.id),
    searchParams,
  ]);
  return (
    <Tracker
      key={event.id}
      event={event.name}
      rows={rows}
      history={history}
      admin={user.role === "admin"}
      today={todayInTimeZone(event.timezone)}
      initial={params.company ?? ""}
    />
  );
}
