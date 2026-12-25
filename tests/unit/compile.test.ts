import { and, eq } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import { eventCompanies } from "@/lib/db/schema";
import { compileFilter, compileSort } from "@/lib/views/compile";
import type { FilterAst } from "@/lib/views/types";

const render = (sql: Parameters<PgDialect["sqlToQuery"]>[0]) =>
  new PgDialect().sqlToQuery(sql);

const filter = (op: "and" | "or", ...conditions: FilterAst["conditions"]) =>
  compileFilter({ op, conditions });

describe("compileFilter", () => {
  it("returns null when there is nothing to filter", () => {
    expect(compileFilter(null)).toBeNull();
    expect(filter("and")).toBeNull();
    expect(filter("and", { field: "nope", op: "is", value: "x" })).toBeNull();
  });

  it("keeps OR groups inside the caller's scope", () => {
    const or = filter(
      "or",
      { field: "status", op: "is", value: "engaged" },
      { field: "priority", op: "is", value: "high" },
    )!;
    const { sql } = render(and(eq(eventCompanies.eventId, "e1"), or)!);
    // Without parentheses, `scope AND a OR b` returns rows from other events.
    expect(sql).toMatch(/ and \("event_companies"\."status" = \$2 OR .* = \$3\)\)$/);
  });

  it("binds values instead of inlining them", () => {
    const { sql, params } = render(
      filter("and", { field: "companyName", op: "contains", value: "x'; drop" })!,
    );
    expect(sql).not.toContain("drop");
    expect(params).toEqual(["%x'; drop%"]);
  });

  it("drops impossible dates", () => {
    expect(
      filter("and", { field: "paidAt", op: "before", value: "2026-13-45" }),
    ).toBeNull();
  });

  it("drops an empty is_one_of", () => {
    expect(
      filter("and", { field: "status", op: "is_one_of", value: [] }),
    ).toBeNull();
  });
});

describe("compileSort", () => {
  it("orders by known fields only, nulls last", () => {
    const { sql } = render(
      compileSort([
        { field: "nope", dir: "asc" },
        { field: "companyName", dir: "desc" },
      ])!,
    );
    expect(sql).toBe('"companies"."name" DESC NULLS LAST');
  });
});
