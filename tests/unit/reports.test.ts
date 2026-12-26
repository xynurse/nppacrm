import { expect, it, vi } from "vitest";
import { calculateForecast, calculateFunnel, calculatePace } from "@/lib/db/queries/reports";

vi.mock("@/lib/db", () => ({ db: {} }));

it("counts downstream prospects cumulatively and keeps off-funnel rows in the denominator", () => {
  const report = calculateFunnel([
    { status: "prospect" }, { status: "engaged" }, { status: "confirmed" },
    { status: "declined" }, { status: "past_sponsor" },
  ]);
  expect(report.total).toBe(5);
  expect(report.stages.map(s => s.count)).toEqual([3, 2, 2, 1, 1, 1, 1]);
  expect(report.stages[0]).toMatchObject({ pctOfPrev: null, pctOfTotal: 0.6 });
  expect(report.stages[1]?.pctOfPrev).toBeCloseTo(2 / 3);
  expect(report.offFunnel.map(s => s.count)).toEqual([1, 1]);
});

it("keeps empty funnel percentages finite", () => {
  for (const stage of calculateFunnel([]).stages) {
    expect(stage.pctOfTotal).toBe(0);
    expect(stage.pctOfPrev ?? 0).toBe(0);
  }
});

const event = {
  currency: "CAD", fundraisingGoal: "1000",
  createdAt: new Date("2026-01-01T12:00:00Z"), startDate: "2026-01-11",
};

it("uses actual confirmed revenue and weights asks before falling back to tier prices", () => {
  const row = { targetTierId: "a", confirmedTierId: "b", proposed: null, confirmed: null };
  const forecast = calculateForecast(event, new Map([["a", 200], ["b", 100]]), [
    { ...row, status: "confirmed", confirmed: "500", proposed: "800" },
    { ...row, status: "proposal_sent", proposed: "400" },
    { ...row, status: "negotiating" },
    { ...row, status: "engaged", targetTierId: null },
    { ...row, status: "declined", proposed: "500" },
  ]);
  expect(forecast).toMatchObject({
    currency: "CAD", confirmedAmount: 500, weightedPipeline: 375,
    weightedTotal: 875, gapToWeightedGoal: 125, pctOfGoalWeighted: 0.875,
  });
});

it("does not invent a goal or divide by zero", () => {
  expect(calculateForecast(undefined, new Map(), [])).toMatchObject({
    currency: "USD", gapToWeightedGoal: null, pctOfGoalWeighted: null,
  });
  expect(calculateForecast({ ...event, fundraisingGoal: "0" }, new Map(), []).pctOfGoalWeighted).toBeNull();
});

it("compares fundraising progress to elapsed time, clamping at both ends", () => {
  const pace = (day: string) => calculatePace(event, 750, new Date(day + "T12:00:00Z"));
  expect(pace("2026-01-06")).toMatchObject({
    pctOfTime: 0.5, daysElapsed: 5, daysRemaining: 5, pctOfGoal: 0.75, paceRatio: 1.5,
  });
  expect(pace("2025-12-31")).toMatchObject({ pctOfTime: 0, paceRatio: null });
  expect(pace("2026-01-12")).toMatchObject({ pctOfTime: 1, daysRemaining: 0, daysElapsed: 10 });
});

it("leaves pace undefined without a usable window", () => {
  for (const startDate of [null, "2025-12-01"]) {
    expect(calculatePace({ ...event, startDate }, 750, event.createdAt)).toMatchObject({
      pctOfGoal: 0.75, pctOfTime: null, paceRatio: null, windowLabel: null,
    });
  }
});
