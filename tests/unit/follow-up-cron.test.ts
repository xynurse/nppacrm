import { beforeEach, expect, it, vi } from "vitest";
import { GET } from "@/app/api/cron/follow-ups/route";

const mock = vi.hoisted(() => ({
  env: { CRON_SECRET: "test-only" },
  rules: vi.fn(),
  create: vi.fn(),
}));
vi.mock("@/lib/env", () => ({ env: mock.env }));
vi.mock("@/lib/db", () => ({
  db: { select: () => ({ from: () => ({ where: mock.rules }) }) },
}));
vi.mock("@/lib/db/queries/follow-ups", () => ({ createFollowUps: mock.create }));

const request = () => new Request("https://example.org/api/cron/follow-ups", {
  headers: { authorization: "Bearer test-only" },
});

beforeEach(() => {
  vi.resetAllMocks();
  mock.env.CRON_SECRET = "test-only";
});

it("fails closed before looking up rules if the key is wrong or missing", async () => {
  mock.env.CRON_SECRET = "different";
  expect((await GET(request())).status).toBe(401);
  mock.env.CRON_SECRET = "";
  expect((await GET(request())).status).toBe(401);
  expect(mock.rules).not.toHaveBeenCalled();
});

it("passes each configured interval and returns only aggregate counts", async () => {
  mock.rules.mockResolvedValue([{ eventId: "a", delayDays: 7 }, { eventId: "b", delayDays: 30 }]);
  mock.create.mockResolvedValueOnce(2).mockResolvedValueOnce(1);
  expect(await (await GET(request())).json()).toEqual({ events: 2, created: 3 });
  expect(mock.create.mock.calls).toEqual([["a", 7, null], ["b", 30, null]]);
});

it("skips before migration and propagates other database failures", async () => {
  mock.rules.mockRejectedValueOnce({ cause: { code: "42P01" } });
  expect(await (await GET(request())).json()).toHaveProperty("skipped");
  mock.rules.mockRejectedValueOnce(new Error("offline"));
  await expect(GET(request())).rejects.toThrow("offline");
  expect(mock.create).not.toHaveBeenCalled();
});
