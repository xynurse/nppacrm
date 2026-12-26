import { expect, it } from "vitest";
import { FIELD_REGISTRY, isFieldKey, normalizeValue, valueValidator, type FieldKey } from "@/lib/cells/registry";

const cases: [FieldKey, unknown, unknown][] = [
  ["eventCompany.proposedAmount", "123.45", "123.456"],
  ["eventCompany.confirmedAmount", "0", "-1"],
  ["eventCompany.nextActionAt", "2024-02-29", "2025-02-29"],
  ["eventCompany.paidAt", new Date(0), new Date(NaN)],
  ["company.website", "https://example.org", "bad url"],
  ["company.name", "a".repeat(8000), "a".repeat(8001)],
  ["eventCompany.status", "committed", "unknown"],
  ["eventCompany.priority", "high", "urgent"],
  ["eventCompany.ownerId", "123e4567-e89b-42d3-a456-426614174000", "Jane"],
  ["eventCompany.targetTierId", "123e4567-e89b-42d3-a456-426614174000", "Gold"],
];

for (const [key, valid, invalid] of cases) {
  it(`validates ${key} and supports clearing`, () => {
    const field = FIELD_REGISTRY[key];
    const schema = valueValidator(field);
    expect(schema.safeParse(valid).success).toBe(true);
    expect(schema.safeParse(invalid).success).toBe(false);
    expect(normalizeValue(field, "")).toBeNull();
    expect(schema.safeParse(null).success).toBe(true);
  });
}

it("only recognizes registered keys", () => {
  expect(isFieldKey("company.name")).toBe(true);
  expect(isFieldKey("company.unknown")).toBe(false);
  expect(isFieldKey("constructor")).toBe(false);
});
