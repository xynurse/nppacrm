import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { isUndefinedTableError } from "@/lib/db/errors";
import { eventCompanies, sponsorScores } from "@/lib/db/schema";
import { getApprovedBrief } from "@/lib/db/queries/event-briefs";
import { prospects, researchScope } from "@/lib/db/queries/sponsor-research";
import { Research } from "./research";

export const maxDuration = 60;

export default async function Page() {
  const { event } = await researchScope();
  if (!event) return <p>Select an active event to research sponsors.</p>;
  const [companies, brief] = await Promise.all([
    prospects(event.id),
    getApprovedBrief(event.id),
  ]);
  const scores = await db
    .select({
      id: sponsorScores.eventCompanyId,
      ratings: sponsorScores.ratings,
    })
    .from(sponsorScores)
    .innerJoin(
      eventCompanies,
      eq(eventCompanies.id, sponsorScores.eventCompanyId),
    )
    .where(eq(eventCompanies.eventId, event.id))
    .catch((error) => {
      if (isUndefinedTableError(error)) return null;
      throw error;
    });
  const byId = new Map(scores?.map((s) => [s.id, s.ratings]));
  return (
    <Research
      key={event.id}
      event={event.name}
      ready={scores !== null}
      roles={brief?.buyerRoles ?? null}
      rows={companies.map(({ id, name, status }) => ({
        id,
        name,
        status,
        ratings: byId.get(id) ?? null,
      }))}
    />
  );
}
