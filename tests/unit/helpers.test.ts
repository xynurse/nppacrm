import { describe, expect, it } from "vitest";
import { escapeCsv } from "@/lib/csv";
import { dateOnlyToNoonUtc, isRealCalendarDate, todayInTimeZone } from "@/lib/dates";
import { buildMailtoUrl } from "@/lib/mailto";

describe("escapeCsv", () => {
  it("guards formulas but not negative numbers", () => {
    expect(escapeCsv("=SUM(A1)")).toBe("'=SUM(A1)");
    expect(escapeCsv("-500.00")).toBe("-500.00");
  });
  it("quotes separators and quotes", () => {
    expect(escapeCsv('a,"b"')).toBe('"a,""b"""');
    expect(escapeCsv(null)).toBe("");
  });
});

describe("dates", () => {
  it("rejects impossible days", () => {
    expect(isRealCalendarDate("2026-02-31")).toBe(false);
    expect(isRealCalendarDate("2028-02-29")).toBe(true);
  });
  it("uses the event's time zone for today", () => {
    const now = new Date("2026-12-26T03:00:00Z");
    expect(todayInTimeZone("America/Chicago", now)).toBe("2026-12-25");
    expect(todayInTimeZone("Not/AZone", now)).toBe("2026-12-25");
  });
  it("stores date-only values at noon UTC", () => {
    expect(dateOnlyToNoonUtc("2026-12-25").toISOString()).toBe(
      "2026-12-25T12:00:00.000Z",
    );
  });
});

describe("buildMailtoUrl", () => {
  it("keeps long bodies under the client limit", () => {
    const { href, truncated } = buildMailtoUrl({ to: "a@b.co", body: "x ".repeat(3000) });
    expect(truncated).toBe(true);
    expect(href.length).toBeLessThanOrEqual(1800);
  });
});
