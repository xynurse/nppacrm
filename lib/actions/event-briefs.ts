"use server";

import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { formatEventContext } from "@/lib/ai/event-context";
import { runAiObject } from "@/lib/ai/run";
import { auditInsert, auditRows } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { runAtomic } from "@/lib/db/batch";
import { getEventBriefs } from "@/lib/db/queries/event-briefs";
import { getEventContext } from "@/lib/db/queries/event-context";
import { eventBriefs } from "@/lib/db/schema";
import { eventBriefSchema, type EventBrief } from "@/lib/schemas/event-brief";

type Result<T = unknown> = ({ ok: true } & T) | { ok: false; error: string };

const NEEDS_MIGRATION = {
  ok: false as const,
  error: "Apply database migration 0021 first.",
};

// Looser than what we store: lengths are trimmed below, so one long line
// doesn't waste a paid call.
const aiBriefSchema = z.object({
  summary: z
    .string()
    .describe("2-4 sentences: what the event is and why sponsors would care."),
  audience: z
    .string()
    .describe("Who attends, what they prescribe, buy, recommend or decide."),
  sponsorValue: z
    .array(z.string())
    .describe("Concrete things a sponsor gets, one per item."),
  idealSponsors: z
    .array(z.string())
    .describe(
      "Kinds of company to look for, most specific first, each with a short reason.",
    ),
  buyerRoles: z
    .array(z.string())
    .describe("Job titles likely to own a sponsorship decision."),
  exclusions: z
    .array(z.string())
    .describe("Kinds of company to avoid. Empty if the material gives no reason."),
  searchQueries: z
    .array(z.string())
    .describe("4-6 web searches that would surface companies to approach."),
});

const LIMITS = {
  sponsorValue: [12, 500],
  idealSponsors: [20, 500],
  buyerRoles: [15, 200],
  exclusions: [20, 300],
  searchQueries: [6, 300],
} as const;

function clampBrief(raw: z.infer<typeof aiBriefSchema>): EventBrief {
  const list = (key: keyof typeof LIMITS) => {
    const [items, chars] = LIMITS[key];
    return raw[key]
      .map((s) => s.trim().slice(0, chars))
      .filter(Boolean)
      .slice(0, items);
  };
  return eventBriefSchema.parse({
    summary: raw.summary.slice(0, 2000),
    audience: raw.audience.slice(0, 2000),
    sponsorValue: list("sponsorValue"),
    idealSponsors: list("idealSponsors"),
    buyerRoles: list("buyerRoles"),
    exclusions: list("exclusions"),
    searchQueries: list("searchQueries"),
  });
}

const SYSTEM_PROMPT = `You help a small team find sponsors for a professional event. Read the event material and write a research brief they can edit.

Rules:
- Use only facts in the material. Never invent attendance numbers, benefits or past sponsors.
- A target is a goal. Don't state it as an achieved number.
- Be specific. "Makers of point-of-care ultrasound used in primary care" helps; "healthcare companies" doesn't.
- Look beyond the obvious sectors when the audience or goals support it, and say why each kind of company fits.
- Search queries should find companies, not articles about sponsorship.
- Write plain sentences without markdown.`;

/** Upsert statement for one side of the brief. */
function upsertBrief(values: {
  eventId: string;
  status: "draft" | "approved";
  content: EventBrief;
  prospectusId: string | null;
  updatedBy: string;
}) {
  const { content, prospectusId, updatedBy } = values;
  const updatedAt = new Date();
  return db
    .insert(eventBriefs)
    .values({ ...values, updatedAt })
    .onConflictDoUpdate({
      target: [eventBriefs.eventId, eventBriefs.status],
      set: { content, prospectusId, updatedBy, updatedAt },
    });
}

function deleteDraft(eventId: string) {
  return db
    .delete(eventBriefs)
    .where(
      and(eq(eventBriefs.eventId, eventId), eq(eventBriefs.status, "draft")),
    );
}

const eventIdSchema = z.object({ eventId: z.uuid() });

/** Draft a brief from the event material. The approved brief is untouched. */
export async function analyzeEvent(
  raw: unknown,
): Promise<Result<{ content: EventBrief }>> {
  const session = await requireAdmin();
  const parsed = eventIdSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Invalid input" };
  const { eventId } = parsed.data;

  const [context, briefs] = await Promise.all([
    getEventContext(eventId),
    getEventBriefs(eventId),
  ]);
  if (!context) return { ok: false, error: "Event not found" };
  if (!briefs.ready) return NEEDS_MIGRATION;
  if (
    !context.prospectus &&
    !context.event.description &&
    context.event.goals.length === 0
  ) {
    return {
      ok: false,
      error: "Upload a prospectus or add a description and goals first.",
    };
  }

  try {
    const { value, model, costUsd } = await runAiObject("brief", aiBriefSchema, {
      system: SYSTEM_PROMPT,
      prompt: `${formatEventContext(context)}

PROSPECTUS TEXT:
"""
${context.prospectus?.textContent.slice(0, 120_000) ?? "(none uploaded)"}
"""

Write the brief.`,
      userId: session.user.id,
      eventId,
    });
    const content = clampBrief(value);

    await runAtomic([
      upsertBrief({
        eventId,
        status: "draft",
        content,
        prospectusId: context.prospectus?.id ?? null,
        updatedBy: session.user.id,
      }),
      auditInsert(
        await auditRows({
          userId: session.user.id,
          eventId,
          action: "eventBrief.analyze",
          entityType: "event",
          entityId: eventId,
          changes: { model, costUsd },
        }),
      ),
    ]);
    return { ok: true, content };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Analysis failed",
    };
  }
}

const saveSchema = z.object({
  eventId: z.uuid(),
  content: eventBriefSchema,
  approve: z.boolean(),
});

/** Save edits as a draft, or approve them for the other AI features to use. */
export async function saveEventBrief(raw: unknown): Promise<Result> {
  const session = await requireAdmin();
  const parsed = saveSchema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return {
      ok: false,
      error:
        issue?.code === "too_big"
          ? "One of the sections is too long."
          : (issue?.message ?? "Invalid input"),
    };
  }
  const { eventId, content, approve } = parsed.data;

  const { ready, draft, approved } = await getEventBriefs(eventId);
  if (!ready) return NEEDS_MIGRATION;

  await runAtomic([
    upsertBrief({
      eventId,
      status: approve ? "approved" : "draft",
      content,
      prospectusId: (draft ?? approved)?.prospectusId ?? null,
      updatedBy: session.user.id,
    }),
    approve ? deleteDraft(eventId) : null,
    auditInsert(
      await auditRows({
        userId: session.user.id,
        eventId,
        action: approve ? "eventBrief.approve" : "eventBrief.save_draft",
        entityType: "event",
        entityId: eventId,
        // The replaced version stays readable in the audit log.
        changes: approve ? { from: approved?.content ?? null, to: content } : {},
      }),
    ),
  ]);
  return { ok: true };
}

export async function discardEventBriefDraft(raw: unknown): Promise<Result> {
  const session = await requireAdmin();
  const parsed = eventIdSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Invalid input" };
  const { eventId } = parsed.data;
  const { ready, draft } = await getEventBriefs(eventId);
  if (!ready) return NEEDS_MIGRATION;
  if (!draft) return { ok: true };

  await runAtomic([
    deleteDraft(eventId),
    auditInsert(
      await auditRows({
        userId: session.user.id,
        eventId,
        action: "eventBrief.discard_draft",
        entityType: "event",
        entityId: eventId,
        changes: { from: draft.content },
      }),
    ),
  ]);
  return { ok: true };
}
