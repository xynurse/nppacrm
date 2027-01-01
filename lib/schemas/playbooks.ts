import { z } from "zod";
import { PLAYBOOK_IDS, PLAYBOOKS } from "@/lib/playbooks";

export const runPlaybookSchema = z.object({
  eventCompanyId: z.string().uuid(),
  playbookId: z.union([z.enum(PLAYBOOK_IDS), z.uuid()]),
});

export const undoPlaybookSchema = z.object({
  eventCompanyId: z.string().uuid(),
  taskIds: z.array(z.string().uuid()).min(1).max(20),
});

export const playbookDefinition = z.object({
  name: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .refine(
      (name) =>
        !PLAYBOOKS.some(
          (book) => book.name.toLowerCase() === name.toLowerCase(),
        ),
      "Choose a name different from a built-in playbook.",
    ),
  description: z.string().trim().max(500),
  steps: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(160),
        dueOffsetDays: z.number().int().min(0).max(365),
        priority: z.enum(["high", "medium", "low"]),
      }),
    )
    .min(1)
    .max(20)
    .refine(
      (steps) =>
        steps.every(
          (step, i) => !i || step.dueOffsetDays >= steps[i - 1]!.dueOffsetDays,
        ),
      "Arrange tasks in order of due day.",
    ),
});
export const changePlaybookSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("save"),
    eventId: z.uuid(),
    id: z.uuid().optional(),
    book: playbookDefinition,
  }),
  z.object({ action: z.literal("archive"), eventId: z.uuid(), id: z.uuid() }),
]);
