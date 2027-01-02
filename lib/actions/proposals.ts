"use server";
import { randomBytes } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { auditInsert, auditRows } from "@/lib/audit";
import { db } from "@/lib/db";
import { runAtomic } from "@/lib/db/batch";
import { proposalLinks } from "@/lib/db/schema";
import { playbookEvent } from "@/lib/db/queries/playbooks";
import { proposalCompanies } from "@/lib/db/queries/proposals";
import { hashPortalToken } from "@/lib/db/queries/sponsor-portal";
import { trackedProposal } from "@/lib/proposals";
import { todayInTimeZone } from "@/lib/dates";

const command = z.discriminatedUnion("mode", [
  trackedProposal.extend({
    mode: z.literal("create"),
    previous: z.uuid().nullable(),
  }),
  z.object({
    mode: z.literal("revoke"),
    eventCompanyId: z.uuid(),
    previous: z.uuid(),
  }),
]);
export async function manageProposal(
  input: unknown,
): Promise<{ error: string } | { path: string | null }> {
  const { user } = await requireAdmin();
  const event = await playbookEvent(user.activeEventId);
  const parsed = command.safeParse(input);
  if (!parsed.success || !event)
    return {
      error: "Check the company, expiration date and HTTPS document URL.",
    };
  const data = parsed.data;
  const { eventCompanyId, previous } = data;
  const [row] = await proposalCompanies(event.id, eventCompanyId);
  if (!row) return { error: "Company unavailable for this event." };
  const [current] = await db
    .select({ id: proposalLinks.id })
    .from(proposalLinks)
    .where(
      and(
        eq(proposalLinks.eventCompanyId, eventCompanyId),
        isNull(proposalLinks.revokedAt),
      ),
    );
  if ((current?.id ?? null) !== previous)
    return { error: "The link has changed. Refresh and try again." };
  if (
    data.mode === "create" &&
    (data.validUntil < todayInTimeZone(event.timezone) ||
      ["declined", "past_sponsor"].includes(row.status))
  )
    return {
      error:
        "Choose an active prospect and a current or future expiration date.",
    };
  const token = randomBytes(24).toString("base64url");
  const id = crypto.randomUUID();
  const audit = {
    eventId: event.id,
    userId: user.id,
    entityType: "proposal_link",
    changes: { eventCompanyId },
  };
  await runAtomic([
    previous
      ? db
          .update(proposalLinks)
          .set({ revokedAt: new Date() })
          .where(
            and(
              eq(proposalLinks.id, previous),
              isNull(proposalLinks.revokedAt),
            ),
          )
      : null,
    data.mode === "create"
      ? db
          .insert(proposalLinks)
          .values({
            id,
            eventCompanyId,
            tokenHash: hashPortalToken(token),
            destination: data.destination,
            validUntil: data.validUntil,
          })
      : null,
    auditInsert(
      await auditRows([
        ...(previous
          ? [{ ...audit, entityId: previous, action: "proposal.revoke" }]
          : []),
        ...(data.mode === "create"
          ? [{ ...audit, entityId: id, action: "proposal.create" }]
          : []),
      ]),
    ),
  ]);
  revalidatePath("/proposals");
  return { path: data.mode === "create" ? `/proposal/${token}` : null };
}
