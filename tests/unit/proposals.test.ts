import { afterEach, expect, it, vi } from "vitest";
import {
  destinationSchema,
  expiringSoon,
  linkState,
  trackedProposal,
} from "../../lib/proposals";
import { deliver, outboundSchema, redactLinks } from "../../lib/outbound";

const id = "007a89c7-9124-49c1-8b90-0ced26049682";
const message = {
  id,
  eventCompanyId: id,
  contactId: id,
  confirmed: true as const,
  subject: "Sponsorship",
  body: "Proposal enclosed",
  recipient: "test@example.invalid",
};
afterEach(() => vi.unstubAllGlobals());

it.each([
  "javascript:alert(1)",
  "http://example.org",
  "https://user:pass@example.org",
  "https://example.org/\nfile",
])("rejects unsafe destination %s", (destination) => {
  expect(destinationSchema.safeParse(destination).success).toBe(false);
});
it("validates calendar dates and includes the last day and the seventh day", () => {
  const link = {
    eventCompanyId: id,
    destination: "https://example.org/file",
    validUntil: "2028-02-29",
    revokedAt: null,
    openCount: 0,
  };
  expect(trackedProposal.safeParse(link).success).toBe(true);
  expect(
    trackedProposal.safeParse({ ...link, validUntil: "2027-02-29" }).success,
  ).toBe(false);
  expect(expiringSoon(link.validUntil, "2028-02-22")).toBe(true);
  expect(expiringSoon(link.validUntil, "2028-02-21")).toBe(false);
  expect(linkState(link, link.validUntil)).toBe("No clicks");
  expect(linkState({ ...link, openCount: 2 }, link.validUntil)).toBe("Opened");
  expect(linkState(link, "2028-03-01")).toBe("Expired");
  expect(linkState({ ...link, revokedAt: new Date() }, "2028-03-01")).toBe(
    "Revoked",
  );
});
it("requires confirmation, one address and a single-line subject", () => {
  expect(outboundSchema.safeParse(message).success).toBe(true);
  for (const invalid of [
    { confirmed: false },
    { subject: "Header\r\nBcc: another@example.org" },
    { recipient: "a@example.org,b@example.org" },
  ]) {
    expect(outboundSchema.safeParse({ ...message, ...invalid }).success).toBe(
      false,
    );
  }
});
it("removes private links from logged text", () => {
  expect(redactLinks("/proposal/" + id + " /sponsor/" + id)).toBe(
    "/proposal/[private link] /sponsor/[private link]",
  );
});
it("uses a stable provider key and distinguishes rejection from an uncertain outcome", async () => {
  const send = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ id: "receipt" }))
    .mockResolvedValueOnce(new Response(null, { status: 422 }))
    .mockResolvedValueOnce(new Response(null, { status: 503 }));
  vi.stubGlobal("fetch", send);
  const attempt = () => deliver(message, "from@example.invalid", "test");
  await expect(attempt()).resolves.toBe("receipt");
  expect(send.mock.calls[0]?.[1].headers["Idempotency-Key"]).toBe(id);
  await expect(attempt()).resolves.toBeNull();
  await expect(attempt()).rejects.toThrow("Unknown delivery state");
});
