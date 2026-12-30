/**
 * Discovery Agent — finds NEW company sponsorship candidates for an event.
 *
 * Flow:
 *  1. Load the event, its approved sponsor brief and known companies
 *  2. Run the brief's searches (or three general ones without a brief)
 *  3. Call the model with full context → structured candidate list
 *  4. Persist agentRun + companySuggestions rows
 */

import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { formatEventContext } from "@/lib/ai/event-context";
import { runAiObject } from "@/lib/ai/run";
import { formatHitsForPrompt, valyuSearch } from "@/lib/ai/search";
import { db } from "@/lib/db";
import { normalizeCompanyName } from "@/lib/db/queries/duplicates";
import { getEventContext } from "@/lib/db/queries/event-context";
import {
  agentRuns,
  agentSchedules,
  companies,
  companySuggestions,
  eventCompanies,
} from "@/lib/db/schema";

// ---------------------------------------------------------------------------
// Output schema
// ---------------------------------------------------------------------------

const candidateSchema = z.object({
  candidates: z
    .array(
      z.object({
        companyName: z
          .string()
          .min(1)
          .max(200)
          .describe("Official company name."),
        industry: z
          .string()
          .max(120)
          .optional()
          .default("")
          .describe("Industry or sector."),
        hqLocation: z
          .string()
          .max(200)
          .optional()
          .default("")
          .describe("City and state / country of headquarters."),
        website: z
          .string()
          .max(300)
          .optional()
          .default("")
          .describe("Company website URL if known."),
        rationale: z
          .string()
          .max(2000)
          .describe(
            "Why this company is a strong sponsorship candidate. Be specific about their relevance to NPs/PAs.",
          ),
        matchScore: z
          .number()
          .min(0)
          .max(1)
          .describe(
            "0–1 confidence score. 1 = near-perfect ICP fit. 0.7+ recommended.",
          ),
        sourceUrls: z
          .array(z.string())
          .max(5)
          .default([])
          .describe("Source URLs from the web research that informed this suggestion."),
      }),
    )
    .min(1)
    .max(10)
    .describe(
      "List of new company candidates. Each must be a real company NOT already in the existing sponsor list.",
    ),
});

export type DiscoveryCandidate = z.infer<
  typeof candidateSchema
>["candidates"][number];

/** Used until the event has an approved sponsor brief. */
const DEFAULT_TARGETS = `Target industries:
- Medical devices and equipment
- Pharmaceuticals and biologics
- Healthcare technology and EHR/EMR software
- Medical education and CME providers
- Healthcare staffing and recruiting
- Clinical diagnostics and lab services
- Health insurance and benefits
- Medical publishing and reference tools`;

// ---------------------------------------------------------------------------
// Main runner
// ---------------------------------------------------------------------------

export async function runDiscovery(opts: {
  eventId: string;
  triggeredBy: string | null;
}): Promise<{ runId: string; count: number }> {
  // Create a run record immediately so the UI can reflect "running" state.
  const [run] = await db
    .insert(agentRuns)
    .values({
      eventId: opts.eventId,
      agentType: "discovery",
      status: "running",
      startedAt: new Date(),
      triggeredBy: opts.triggeredBy,
    })
    .returning({ id: agentRuns.id });

  if (!run) throw new Error("Failed to create agent run record");
  const runId = run.id;

  try {
    // -----------------------------------------------------------------------
    // 1. Load event context
    // -----------------------------------------------------------------------
    const [context, tracked, suggested] = await Promise.all([
      getEventContext(opts.eventId),
      db
        .select({ name: companies.name })
        .from(companies)
        .innerJoin(eventCompanies, eq(companies.id, eventCompanies.companyId))
        .where(
          and(
            eq(eventCompanies.eventId, opts.eventId),
            isNull(eventCompanies.deletedAt),
            isNull(companies.deletedAt),
          ),
        ),
      // Including dismissed ones: the team already said no.
      db
        .selectDistinct({ name: companySuggestions.companyName })
        .from(companySuggestions)
        .where(eq(companySuggestions.eventId, opts.eventId)),
    ]);
    if (!context) throw new Error("Event not found");
    const { event, brief } = context;

    const knownNames = [...suggested, ...tracked].map((r) => r.name);
    const seen = new Set(knownNames.map(normalizeCompanyName));

    // -----------------------------------------------------------------------
    // 2. Web searches
    // -----------------------------------------------------------------------
    const year = new Date().getFullYear();
    const generalQueries = [
      `nurse practitioner physician assistant conference corporate sponsors medical companies ${year}`,
      `healthcare professional development NP PA education sponsorship medical device pharmaceutical`,
      `${event.name} sponsorship healthcare industry partners`,
    ];
    const searchQueries = brief?.searchQueries.length
      ? brief.searchQueries
      : generalQueries;

    type SearchHit = { title: string; url: string; content: string };
    const searchResults = await Promise.all(
      searchQueries.map((query) =>
        valyuSearch({ query, maxResults: 4, searchType: "web" }),
      ),
    );
    let allHits: SearchHit[] = searchResults.flatMap((r) => r.hits);
    const searchCalls = searchResults.reduce((n, r) => n + r.callCount, 0);
    // Deduplicate by URL
    const seenUrls = new Set<string>();
    allHits = allHits.filter((h) => {
      if (seenUrls.has(h.url)) return false;
      seenUrls.add(h.url);
      return true;
    });

    // -----------------------------------------------------------------------
    // 3. Build prompts
    // -----------------------------------------------------------------------
    const systemPrompt = `You are a sponsorship research analyst for "${event.name}", a professional development conference for Nurse Practitioners (NPs) and Physician Assistants (PAs).

${formatEventContext(context)}

${brief ? "The approved sponsor brief decides who fits. Never suggest a company it says not to approach." : DEFAULT_TARGETS}

Only suggest real, established companies. Give one concrete reason each would want this audience. Score honestly: 0.7 or higher means a genuine fit.`;

    const userPrompt = `Identify 5–8 NEW companies that would be strong sponsors for ${event.name}, using the web research below.

Already known. Do NOT suggest these:
${knownNames.slice(0, 500).join(", ") || "(none yet)"}

${allHits.length > 0 ? formatHitsForPrompt(allHits) : "(no web context — use your knowledge of the healthcare sponsorship landscape)"}

Only list source URLs that appear in the research above.`;

    // -----------------------------------------------------------------------
    // 4. Model call
    // -----------------------------------------------------------------------
    const {
      value: object,
      usage: { promptTokens, completionTokens, cachedPromptTokens },
      costUsd,
    } = await runAiObject("discovery", candidateSchema, {
      system: systemPrompt,
      prompt: userPrompt,
      userId: opts.triggeredBy,
      eventId: opts.eventId,
    });

    // -----------------------------------------------------------------------
    // 5. Filter out any duplicates the model produced anyway
    // -----------------------------------------------------------------------
    const foundUrls = new Set(allHits.map((h) => h.url));
    const filtered = object.candidates.filter((c) => {
      const name = normalizeCompanyName(c.companyName);
      if (!name || seen.has(name)) return false;
      seen.add(name);
      return true;
    });

    // -----------------------------------------------------------------------
    // 6. Persist suggestions
    // -----------------------------------------------------------------------
    if (filtered.length > 0) {
      await db.insert(companySuggestions).values(
        filtered.map((c) => ({
          agentRunId: runId,
          eventId: opts.eventId,
          companyName: c.companyName,
          industry: c.industry || null,
          hqLocation: c.hqLocation || null,
          website: c.website || null,
          rationale: c.rationale,
          matchScore: String(c.matchScore),
          // Drop any link the model made up.
          sourceUrls: c.sourceUrls.filter((u) => foundUrls.has(u)),
          status: "pending" as const,
        })),
      );
    }

    // -----------------------------------------------------------------------
    // 7. Update run record
    // -----------------------------------------------------------------------
    await db
      .update(agentRuns)
      .set({
        status: "completed",
        suggestionCount: filtered.length,
        promptTokens,
        completionTokens,
        cachedPromptTokens,
        searchCalls,
        costUsd: String(costUsd),
        finishedAt: new Date(),
      })
      .where(eq(agentRuns.id, runId));

    // Upsert agent schedule so last-run shows in the UI.
    await db
      .insert(agentSchedules)
      .values({
        eventId: opts.eventId,
        agentType: "discovery",
        enabled: false,
        lastRunAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [agentSchedules.eventId, agentSchedules.agentType],
        set: { lastRunAt: new Date(), updatedAt: new Date() },
      });

    return { runId, count: filtered.length };
  } catch (error) {
    await db
      .update(agentRuns)
      .set({
        status: "failed",
        error: error instanceof Error ? error.message : String(error),
        finishedAt: new Date(),
      })
      .where(eq(agentRuns.id, runId));
    throw error;
  }
}
