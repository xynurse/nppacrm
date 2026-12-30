import type { EventBrief } from "@/lib/schemas/event-brief";

export type EventContext = {
  event: {
    name: string;
    startDate: string | null;
    endDate: string | null;
    location: string | null;
    description: string | null;
    goals: string[];
    attendeeGoal: number | null;
  };
  tiers: { name: string; suggestedAmount: string | null }[];
  brief: EventBrief | null;
};

const bullets = (title: string, items: string[]) =>
  items.length > 0 ? `${title}:\n${items.map((i) => `- ${i}`).join("\n")}` : null;

export function formatBrief(brief: EventBrief): string {
  return [
    `Summary: ${brief.summary}`,
    brief.audience ? `Audience: ${brief.audience}` : null,
    bullets("What sponsors get", brief.sponsorValue),
    bullets("Good-fit sponsors", brief.idealSponsors),
    bullets("People to approach", brief.buyerRoles),
    bullets("Do not approach", brief.exclusions),
  ]
    .filter(Boolean)
    .join("\n\n");
}

/** Event facts for a system prompt. The prospectus is added by the caller. */
export function formatEventContext({ event, tiers, brief }: EventContext): string {
  const dates = [event.startDate, event.endDate].filter(Boolean).join(" to ");
  return [
    `EVENT: ${event.name}`,
    dates ? `Dates: ${dates}` : null,
    event.location ? `Location: ${event.location}` : null,
    event.description ? `About: ${event.description}` : null,
    event.attendeeGoal
      ? `Attendance target (a goal, not a confirmed number): ${event.attendeeGoal}`
      : null,
    bullets("Event goals", event.goals),
    bullets(
      "Sponsorship tiers",
      tiers.map((t) =>
        t.suggestedAmount
          ? `${t.name} ($${Number(t.suggestedAmount).toLocaleString("en-US")})`
          : t.name,
      ),
    ),
    brief ? `SPONSOR BRIEF (approved by the team)\n${formatBrief(brief)}` : null,
  ]
    .filter(Boolean)
    .join("\n\n");
}
