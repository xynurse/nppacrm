import { beforeEach, expect, it, vi } from "vitest";
import { researchSponsor, approvePerson } from "@/lib/actions/sponsor-research";

const mocks = vi.hoisted(() => ({
  prospects: vi.fn(),
  gate: vi.fn(),
  search: vi.fn(),
  generate: vi.fn(),
  context: vi.fn(),
  create: vi.fn(),
  lookup: vi.fn(),
  audit: vi.fn(),
}));
vi.mock("@/lib/db/queries/sponsor-research", () => ({
  researchScope: async () => ({
    user: { id: "admin" },
    event: { id: "active" },
  }),
  prospects: mocks.prospects,
}));
vi.mock("@/lib/db/queries/event-context", () => ({
  getEventContext: mocks.context,
}));
vi.mock("@/lib/ai/run", () => ({
  aiGate: mocks.gate,
  runAiObject: mocks.generate,
}));
vi.mock("@/lib/ai/search", () => ({
  isSearchConfigured: () => true,
  valyuSearch: mocks.search,
}));
vi.mock("@/lib/actions/contacts", () => ({ createContact: mocks.create }));
vi.mock("@/lib/audit", () => ({ recordAudit: mocks.audit }));
vi.mock("@/lib/db", () => ({
  db: {
    select: () => ({
      from: () => ({ where: () => ({ limit: mocks.lookup }) }),
    }),
  },
}));
const id = "3eb5832b-8934-4dbb-8f09-53ed0c1f7328";
const candidate = {
  firstName: "Morgan",
  lastName: "Lee",
  title: "VP",
  source: 1,
  quote: "Morgan Lee, VP",
};
const url = "https://example.org/team";
beforeEach(() => {
  vi.resetAllMocks();
  mocks.prospects.mockResolvedValue([
    { id, companyId: "company", name: "Example" },
  ]);
  mocks.gate.mockResolvedValue({ ok: true });
  mocks.context.mockResolvedValue({
    brief: {
      summary: "Brief",
      sponsorValue: [],
      idealSponsors: [],
      buyerRoles: [],
      exclusions: [],
    },
    event: { name: "Meeting", goals: [] },
    tiers: [],
  });
});
it("requires an event prospect and approved brief before spending", async () => {
  mocks.prospects.mockResolvedValueOnce([]);
  expect(await researchSponsor(id)).toHaveProperty("error");
  expect(mocks.prospects).toHaveBeenCalledWith("active", id);
  mocks.context.mockResolvedValueOnce({ brief: null });
  expect(await researchSponsor(id, "VP")).toHaveProperty("error");
  expect(mocks.gate).not.toHaveBeenCalled();
  expect(mocks.search).not.toHaveBeenCalled();
});
it("honors usage limits before web search", async () => {
  mocks.gate.mockResolvedValueOnce({ ok: false, error: "cap" });
  expect(await researchSponsor(id, "VP")).toEqual({ error: "cap" });
  expect(mocks.search).not.toHaveBeenCalled();
});
it("returns suggestions without creating contacts and checks for duplicates on approval", async () => {
  mocks.search.mockResolvedValue({
    hits: [{ title: "Team", content: candidate.quote, url }],
  });
  mocks.generate.mockResolvedValue({ value: { candidates: [candidate] } });
  const person = { ...candidate, url };
  expect(await researchSponsor(id, "VP")).toEqual({ contacts: [person] });
  expect(mocks.search).toHaveBeenCalledWith(
    expect.objectContaining({ searchType: "web" }),
  );
  expect(mocks.create).not.toHaveBeenCalled();
  mocks.lookup
    .mockResolvedValueOnce([{ id: "existing" }])
    .mockResolvedValueOnce([]);
  expect(await approvePerson(id, person)).toMatch(/already exists/);
  expect(mocks.create).not.toHaveBeenCalled();
  mocks.create.mockResolvedValue({ ok: true, data: { id: "new" } });
  expect(await approvePerson(id, person)).toBeNull();
  expect(mocks.create).toHaveBeenCalledWith({
    companyId: "company",
    firstName: "Morgan",
    lastName: "Lee",
    title: "VP",
  });
  expect(mocks.audit).toHaveBeenCalledWith(
    expect.objectContaining({
      entityId: "new",
      changes: { url, quote: candidate.quote },
    }),
  );
});
it("returns an unsaved score draft through the metered model", async () => {
  const ratings = Array.from({ length: 6 }, () => ({
    score: 3,
    evidence: "Unknown",
  }));
  mocks.generate.mockResolvedValue({ value: { ratings } });
  expect(await researchSponsor(id)).toEqual({ ratings });
  expect(mocks.generate).toHaveBeenCalledWith(
    "heat_map",
    expect.anything(),
    expect.objectContaining({ userId: "admin", eventId: "active" }),
  );
  expect(mocks.audit).not.toHaveBeenCalled();
});
