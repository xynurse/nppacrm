import { expect, it } from "vitest";
import {
  playbookDefinition,
  runPlaybookSchema,
  changePlaybookSchema,
} from "@/lib/schemas/playbooks";
import { PLAYBOOKS } from "@/lib/playbooks";
const id = "11111111-2222-4333-8444-555555555555";
const step = { title: "Call", priority: "medium", dueOffsetDays: 0 };
const book = { name: " March outreach ", description: "", steps: [step] };
it("accepts built-ins and custom IDs but rejects arbitrary names", () => {
  for (const playbookId of [...PLAYBOOKS.map((b) => b.id), id]) {
    expect(
      runPlaybookSchema.safeParse({ eventCompanyId: id, playbookId }).success,
    ).toBe(true);
  }
  expect(
    runPlaybookSchema.safeParse({ eventCompanyId: id, playbookId: "unlisted" })
      .success,
  ).toBe(false);
});
it("trims names and reserves built-in names", () => {
  expect(playbookDefinition.parse(book).name).toBe("March outreach");
  for (const name of ["   ", " FIRST OUTREACH ", "x".repeat(81)]) {
    expect(playbookDefinition.safeParse({ ...book, name }).success).toBe(false);
  }
});
it("validates the step count, title, priority and day order", () => {
  for (const steps of [
    [],
    Array(21).fill(step),
    [{ ...step, title: " " }],
    [{ ...step, priority: "urgent" }],
    [{ ...step, dueOffsetDays: 1 }, step],
    ...[-1, 0.5, 366].map((dueOffsetDays) => [{ ...step, dueOffsetDays }]),
  ]) {
    expect(playbookDefinition.safeParse({ ...book, steps }).success).toBe(
      false,
    );
  }
  expect(
    playbookDefinition.safeParse({
      ...book,
      steps: [step, step, { ...step, dueOffsetDays: 365 }],
    }).success,
  ).toBe(true);
});
it("requires an event and an existing custom ID for archival", () => {
  expect(
    changePlaybookSchema.safeParse({ action: "archive", eventId: id }).success,
  ).toBe(false);
  expect(
    changePlaybookSchema.safeParse({
      action: "archive",
      eventId: id,
      id: "proposal-close",
    }).success,
  ).toBe(false);
  expect(
    changePlaybookSchema.safeParse({ action: "archive", eventId: id, id })
      .success,
  ).toBe(true);
});
