import { z } from "zod";

/**
 * Suggestion shape that the model must return.
 * Mirrors the four whitelisted outreach fields on eventCompany.
 */
export const enrichmentSchema = z.object({
  suggestions: z
    .array(
      z.object({
        field: z.enum([
          "whyTheyShouldAttend",
          "keyTalkingPoints",
          "emailAngle",
          "sponsorshipHook",
        ]),
        suggestion: z
          .string()
          .min(20)
          .max(2000)
          .describe("Plain-text draft for the field. No markdown."),
        confidence: z
          .number()
          .min(0)
          .max(1)
          .describe("0-1, the model's confidence in the suggestion."),
        reasoning: z
          .string()
          .min(10)
          .max(500)
          .describe("1-2 sentences explaining why this fits."),
        sourceUrls: z
          .array(z.url())
          .max(8)
          .describe("URLs cited from the web search results."),
      }),
    )
    .min(1)
    .max(4),
});
