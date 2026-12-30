import { describe, expect, it } from "vitest";
import { formatEventContext, type EventContext } from "@/lib/ai/event-context";

const base: EventContext = {
  event: {
    name: "Summit",
    startDate: "2027-06-01",
    endDate: null,
    location: null,
    description: null,
    goals: [],
    attendeeGoal: null,
  },
  tiers: [],
  brief: null,
};

describe("formatEventContext", () => {
  it("leaves out anything the event doesn't have", () => {
    expect(formatEventContext(base)).toBe("EVENT: Summit\n\nDates: 2027-06-01");
  });

  it("marks attendance as a target and includes the approved brief", () => {
    const text = formatEventContext({
      event: { ...base.event, attendeeGoal: 400, goals: ["Fund scholarships"] },
      tiers: [
        { name: "Gold", suggestedAmount: "10000.00" },
        { name: "Friend", suggestedAmount: null },
      ],
      brief: {
        summary: "Two days for NPs.",
        audience: "",
        sponsorValue: ["Booth"],
        idealSponsors: [],
        buyerRoles: [],
        exclusions: ["Tobacco"],
        searchQueries: ["ultrasound makers"],
      },
    });
    expect(text).toContain("a goal, not a confirmed number): 400");
    expect(text).toContain("- Gold ($10,000)\n- Friend");
    expect(text).toContain("Do not approach:\n- Tobacco");
    expect(text).not.toContain("Good-fit sponsors");
    // Searches steer Discovery only.
    expect(text).not.toContain("ultrasound makers");
  });
});
