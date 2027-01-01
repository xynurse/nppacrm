import { expect, it } from "vitest";
import {
  groundedPeople,
  scorecard,
  weightedScore,
} from "@/lib/ai/sponsor-research";

const ratings = [5, 4, 3, 2, 1, 3].map((score) => ({
  score,
  evidence: "Reviewed event brief",
}));
it("counts audience and product twice, without rounding before ranking", () => {
  expect(weightedScore(ratings)).toBe(27 / 8);
  expect(weightedScore(ratings.map((r) => ({ ...r, score: 5 })))).toBe(5);
});
it("requires six evidence-backed ratings", () => {
  expect(scorecard.safeParse(ratings).success).toBe(true);
  expect(scorecard.safeParse(ratings.slice(1)).success).toBe(false);
  for (const score of [0, 1.5, 6]) {
    expect(
      scorecard.safeParse([{ score, evidence: "source" }, ...ratings.slice(1)])
        .success,
    ).toBe(false);
  }
  expect(
    scorecard.safeParse([{ score: 4, evidence: " " }, ...ratings.slice(1)])
      .success,
  ).toBe(false);
});
const hit = {
  title: "Team",
  url: "https://example.org/team",
  content: "Morgan Lee, Director of Partnerships at Example.",
};
const person = {
  firstName: "Morgan",
  lastName: "Lee",
  title: "Director of Partnerships",
  source: 1,
  quote: "Morgan Lee, Director of Partnerships",
};
it("resolves citations from public search and deduplicates names", () => {
  expect(groundedPeople({ candidates: [person, person] }, [hit])).toEqual([
    { ...person, url: hit.url },
  ]);
});
it("discards unsupported contact claims and unsafe sources", () => {
  for (const patch of [
    { firstName: "Bob" },
    { title: "CEO" },
    { source: 2 },
    { quote: "Morgan Lee, Director of Partnerships since 2001" },
  ]) {
    expect(
      groundedPeople({ candidates: [{ ...person, ...patch }] }, [hit]),
    ).toEqual([]);
  }
  expect(
    groundedPeople({ candidates: [person] }, [
      { ...hit, url: "javascript:alert(1)" },
    ]),
  ).toEqual([]);
});
