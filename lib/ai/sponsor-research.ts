import { z } from "zod";
import type { SearchHit } from "./search";

export const dimensions = [
  "Audience fit",
  "Product relevance",
  "Sponsorship history",
  "Budget capacity",
  "Timing",
  "Relationship",
] as const;
export const weights = [2, 2, 1, 1, 1, 1] as const;

const rating = z.object({
  score: z.number().int().min(1).max(5),
  evidence: z.string().trim().min(1).max(500),
});
export const scorecard = z.array(rating).length(dimensions.length);
export type Scorecard = z.infer<typeof scorecard>;

export function weightedScore(card: Scorecard) {
  return (
    weights.reduce<number>(
      (sum, weight, i) => sum + weight * card[i]!.score,
      0,
    ) / 8
  );
}

export const publicUrl = z.url({ protocol: /^https?$/ }).max(2048);
const person = z.object({
  firstName: z.string().trim().min(1).max(160),
  lastName: z.string().trim().min(1).max(160),
  title: z.string().trim().min(1).max(160),
  source: z.number().int().min(1),
  quote: z.string().trim().min(5).max(500),
});
export const people = z.object({ candidates: z.array(person).max(5) });
export const candidate = person.extend({ url: publicUrl });
export type Candidate = z.infer<typeof candidate>;

const normalized = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

// Resolve citations against the actual search response. Never trust model URLs.
export function groundedPeople(
  data: z.infer<typeof people>,
  hits: SearchHit[],
) {
  const result: Candidate[] = [];
  const seen = new Set<string>();
  for (const c of data.candidates) {
    const hit = hits[c.source - 1];
    if (!hit || !publicUrl.safeParse(hit.url).success) continue;
    const name = normalized(c.firstName + " " + c.lastName);
    const quote = normalized(c.quote);
    if (
      seen.has(name) ||
      !quote.includes(name) ||
      !quote.includes(normalized(c.title))
    )
      continue;
    if (!normalized(hit.title + " " + hit.content).includes(quote)) continue;
    seen.add(name);
    result.push({ ...c, url: hit.url });
  }
  return result;
}
