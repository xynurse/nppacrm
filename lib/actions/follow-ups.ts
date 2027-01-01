"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { auditInsert, auditRows } from "@/lib/audit";
import { db } from "@/lib/db";
import { runAtomic } from "@/lib/db/batch";
import { followUpRules } from "@/lib/db/schema";
import { listActiveEvents } from "@/lib/db/queries/events";
import { createFollowUps, intervals } from "@/lib/db/queries/follow-ups";

export async function followUpAction(data: FormData) {
  const { user } = await requireAdmin();
  const parsed = z
    .object({
      eventId: z.uuid(),
      days: z.coerce.number().refine((n) => intervals.some((d) => d === n)),
      mode: z.enum(["enable", "disable", "run"]),
    })
    .safeParse(Object.fromEntries(data));
  if (!parsed.success) redirect("/playbooks?notice=invalid");
  const { eventId, days, mode } = parsed.data;
  const events = await listActiveEvents();
  const active = events.find((e) => e.id === user.activeEventId) ?? events[0];
  if (active?.id !== eventId) redirect("/playbooks?notice=changed");
  if (mode === "run") {
    const count = await createFollowUps(eventId, days, user.id);
    revalidatePath("/tasks");
    revalidatePath("/calendar");
    revalidatePath("/playbooks");
    redirect(`/playbooks?days=${days}&created=${count}`);
  }
  const values = {
    enabled: mode === "enable",
    delayDays: days,
    updatedAt: new Date(),
  };
  await runAtomic([
    db
      .insert(followUpRules)
      .values({ eventId, ...values })
      .onConflictDoUpdate({ target: followUpRules.eventId, set: values }),
    auditInsert(
      await auditRows({
        userId: user.id,
        eventId,
        action: "follow_up.configure",
        entityType: "event",
        entityId: eventId,
        changes: values,
      }),
    ),
  ]);
  revalidatePath("/playbooks");
  redirect("/playbooks?notice=saved");
}
