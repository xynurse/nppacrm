"use server";

import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireSession, requireAdmin } from "@/lib/auth";
import { auditInsert, auditRows } from "@/lib/audit";
import { addCalendarDays, todayInTimeZone } from "@/lib/dates";
import { db } from "@/lib/db";
import { runAtomic } from "@/lib/db/batch";
import { auditLog, outreachPlaybooks, tasks } from "@/lib/db/schema";
import { getPlaybook, playbookTaskTitle } from "@/lib/playbooks";
import {
  changePlaybookSchema,
  runPlaybookSchema,
  undoPlaybookSchema,
} from "@/lib/schemas/playbooks";

import {
  eventPlaybooks,
  playbookCompanies,
  playbookEvent,
} from "@/lib/db/queries/playbooks";
import { isUndefinedTableError, isUniqueViolation } from "@/lib/db/errors";

export async function drawerPlaybooks(eventId: string) {
  const { user } = await requireSession();
  const event = await playbookEvent(user.activeEventId);
  return event && event.id === eventId
    ? ((await eventPlaybooks(event.id)) ?? [])
    : [];
}

export async function changePlaybook(raw: unknown): Promise<string | null> {
  const { user } = await requireAdmin();
  const parsed = changePlaybookSchema.safeParse(raw);
  if (!parsed.success)
    return parsed.error.issues[0]?.message ?? "Invalid playbook.";
  const data = parsed.data;
  const event = await playbookEvent(user.activeEventId);
  if (event?.id !== data.eventId)
    return "Event changed. Refresh before editing.";
  const id = data.id ?? crypto.randomUUID();
  const action =
    data.action === "archive" ? "archive" : data.id ? "edit" : "create";
  const values =
    data.action === "archive" ? { archivedAt: new Date() } : data.book;
  try {
    if (data.id) {
      const existing = await eventPlaybooks(event.id);
      if (!existing?.some((book) => book.id === id))
        return "This playbook is no longer available.";
    }
    const write =
      data.action === "archive" || data.id
        ? db
            .update(outreachPlaybooks)
            .set(values)
            .where(
              and(
                eq(outreachPlaybooks.id, id),
                eq(outreachPlaybooks.eventId, event.id),
                isNull(outreachPlaybooks.archivedAt),
              ),
            )
        : db
            .insert(outreachPlaybooks)
            .values({ id, eventId: event.id, ...data.book });
    await runAtomic([
      write,
      auditInsert(
        await auditRows({
          userId: user.id,
          eventId: event.id,
          action: "playbook." + action,
          entityType: "playbook",
          entityId: id,
          changes: values,
        }),
      ),
    ]);
  } catch (error) {
    if (isUniqueViolation(error))
      return "That playbook name is already in use.";
    if (isUndefinedTableError(error))
      return "Custom playbooks require migration 0024.";
    throw error;
  }
  revalidatePath("/playbooks");
  return null;
}

type ActionResult<T = unknown> =
  { ok: true; data: T } | { ok: false; error: string };

const DAY_MS = 24 * 60 * 60 * 1000;

/** Create every task of a playbook on one prospect, atomically, with audit rows. */
export async function runPlaybook(
  raw: unknown,
): Promise<ActionResult<{ taskIds: string[]; playbookName: string }>> {
  const session = await requireSession();
  const parsed = runPlaybookSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Invalid input" };
  const { eventCompanyId, playbookId } = parsed.data;

  const event = await playbookEvent(session.user.activeEventId);
  if (!event || !(await playbookCompanies(event.id, eventCompanyId)).length)
    return { ok: false, error: "Prospect unavailable in the active event." };
  const book =
    getPlaybook(playbookId) ??
    (await eventPlaybooks(event.id))?.find((b) => b.id === playbookId);
  if (!book)
    return { ok: false, error: "Playbook unavailable in the active event." };

  // Match the stable playbook ID even after a rename or task title edit.
  const [recent] = await db
    .select({ id: tasks.id })
    .from(tasks)
    .innerJoin(auditLog, eq(auditLog.entityId, sql<string>`${tasks.id}::text`))
    .where(
      and(
        eq(tasks.eventCompanyId, eventCompanyId),
        eq(auditLog.action, "task.create"),
        sql`${auditLog.changes}->>'playbookId' = ${playbookId}`,
        gt(tasks.createdAt, new Date(Date.now() - DAY_MS)),
        isNull(tasks.deletedAt),
      ),
    )
    .limit(1);
  if (recent) {
    return {
      ok: false,
      error: `“${book.name}” already ran on this company today.`,
    };
  }

  const today = todayInTimeZone(event.timezone);
  const rows = book.steps.map((step) => ({
    id: crypto.randomUUID(),
    eventId: event.id,
    eventCompanyId,
    title: playbookTaskTitle(book, step),
    dueDate: addCalendarDays(today, step.dueOffsetDays),
    priority: step.priority,
    assignedTo: session.user.id,
    createdBy: session.user.id,
  }));

  const audit = await auditRows([
    {
      userId: session.user.id,
      eventId: event.id,
      action: "playbook.run",
      entityType: "event_company",
      entityId: eventCompanyId,
      changes: { playbookId, taskIds: rows.map((r) => r.id) },
    },
    ...rows.map((r) => ({
      userId: session.user.id,
      eventId: event.id,
      action: "task.create",
      entityType: "task",
      entityId: r.id,
      changes: { title: r.title, eventCompanyId, playbookId },
    })),
  ]);

  await runAtomic([db.insert(tasks).values(rows), auditInsert(audit)]);

  revalidatePath("/companies");
  revalidatePath("/calendar");
  revalidatePath("/tasks");
  revalidatePath("/");
  return {
    ok: true,
    data: { taskIds: rows.map((r) => r.id), playbookName: book.name },
  };
}

/** Undo a run: soft-delete the tasks it created (only open ones on that prospect). */
export async function undoPlaybook(
  raw: unknown,
): Promise<ActionResult<{ count: number }>> {
  const session = await requireSession();
  const parsed = undoPlaybookSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Invalid input" };
  const { eventCompanyId, taskIds } = parsed.data;

  const event = await playbookEvent(session.user.activeEventId);
  if (!event || !(await playbookCompanies(event.id, eventCompanyId)).length)
    return { ok: false, error: "Prospect unavailable in the active event." };
  // Recheck completion in the UPDATE and audit only rows actually removed.
  const removed = await db.execute(sql`
    with removed as (
      update tasks t set deleted_at=now(),updated_at=now()
      where t.event_id=${event.id} and t.event_company_id=${eventCompanyId}
        and t.created_by=${session.user.id} and t.completed_at is null and t.deleted_at is null
        and t.id in (${sql.join(
          taskIds.map((id) => sql`${id}::uuid`),
          sql`, `,
        )})
        and exists (select 1 from audit_log a where a.action='task.create'
          and a.entity_type='task' and a.entity_id=t.id::text and a.user_id=t.created_by
          and a.changes->>'playbookId' is not null)
      returning t.id,t.event_id,t.event_company_id,t.created_by
    )
    insert into audit_log(user_id,event_id,action,entity_type,entity_id,changes)
    select created_by,event_id,'task.delete','task',id::text,
      jsonb_build_object('reason','playbook.undo','eventCompanyId',event_company_id)
    from removed returning id
  `);

  revalidatePath("/companies");
  revalidatePath("/calendar");
  revalidatePath("/tasks");
  revalidatePath("/");
  return { ok: true, data: { count: removed.rows.length } };
}
