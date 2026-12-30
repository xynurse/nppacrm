import { z } from "zod";

const lines = (maxItems: number, maxLength: number) =>
  z.array(z.string().trim().min(1).max(maxLength)).max(maxItems);

/** What the team is selling, to whom, and where to look for sponsors. */
export const eventBriefSchema = z.object({
  summary: z.string().trim().min(1, "Add a summary").max(2000),
  audience: z.string().trim().max(2000),
  sponsorValue: lines(12, 500),
  idealSponsors: lines(20, 500),
  buyerRoles: lines(15, 200),
  exclusions: lines(20, 300),
  searchQueries: lines(6, 300),
});

export type EventBrief = z.infer<typeof eventBriefSchema>;
