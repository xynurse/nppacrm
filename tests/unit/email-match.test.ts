import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { APPS_SCRIPT_MANIFEST, buildAppsScript } from "@/lib/email/apps-script";
import { cleanBody, matchMessage, parseAddresses } from "@/lib/email/match";
import { ingestRequestSchema, type IngestMessage } from "@/lib/schemas/email-inbox";

const contact = { email: "sam@acme.com", contactId: "c1", eventCompanyId: "ec1" };
const known = new Map([[contact.email, contact]]);
const message = (over: Partial<IngestMessage> = {}): IngestMessage => ({
  gmailId: "abc",
  from: "Sam Rep <Sam@Acme.com>",
  to: "me@crm.test",
  cc: "",
  subject: "Hi",
  body: "Body",
  sentAtMs: 1_700_000_000_000,
  sent: false,
  ...over,
});

describe("parseAddresses", () => {
  it("handles names, quoted commas, and bare addresses", () => {
    expect(parseAddresses('"Rep, Sam" <sam@acme.com>, LEE@x.org')).toEqual([
      "sam@acme.com",
      "lee@x.org",
    ]);
  });
  it("ignores an address placed in the display name", () => {
    expect(parseAddresses('"sam@acme.com" <bad@evil.com>')).toEqual(["bad@evil.com"]);
  });
});

describe("matchMessage", () => {
  it("matches inbound mail by exact sender", () => {
    expect(matchMessage(message(), known)).toMatchObject({
      direction: "inbound",
      contactId: "c1",
      eventCompanyId: "ec1",
      fromAddress: "sam@acme.com",
    });
  });
  it("matches sent mail by recipient, including cc", () => {
    const sent = message({ sent: true, from: "me@crm.test", to: "x@y.co", cc: "sam@acme.com" });
    expect(matchMessage(sent, known)?.direction).toBe("outbound");
  });
  it("rejects near misses and third-party mail that only cc's a contact", () => {
    expect(matchMessage(message({ from: "notsam@acme.com" }), known)).toBeNull();
    expect(matchMessage(message({ from: "boss@work.com", cc: "sam@acme.com" }), known)).toBeNull();
  });
});

describe("cleanBody", () => {
  it("strips NULs and collapses blank runs", () => {
    expect(cleanBody("a\0\r\n\r\n\r\n\r\nb  ")).toBe("a\n\nb");
    expect(cleanBody(" \n ")).toBeNull();
  });
  it("caps length", () => {
    expect(cleanBody("x".repeat(50_000))!.length).toBeLessThanOrEqual(20_000);
  });
});

describe("Apps Script", () => {
  it("has a valid read-only manifest", () => {
    const scopes = JSON.parse(APPS_SCRIPT_MANIFEST).oauthScopes as string[];
    expect(scopes.filter((s) => s.includes("gmail") || s.includes("mail.google"))).toEqual([
      "https://www.googleapis.com/auth/gmail.readonly",
    ]);
  });

  it("sends only requests the endpoint accepts and advances its cursor", () => {
    const calls: Array<Record<string, unknown>> = [];
    const props = new Map<string, string>();
    const queries: string[] = [];
    const sandbox = {
      LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
      PropertiesService: {
        getScriptProperties: () => ({
          getProperty: (k: string) => props.get(k) ?? null,
          setProperty: (k: string, v: string) => props.set(k, v),
        }),
      },
      Utilities: {
        base64DecodeWebSafe: (s: string) => Buffer.from(s, "base64url"),
        newBlob: (b: Buffer) => ({ getDataAsString: () => Buffer.from(b).toString("utf8") }),
      },
      Gmail: {
        Users: {
          getProfile: () => ({ emailAddress: "me@crm.test" }),
          Messages: {
            list: (_: string, o: { q: string }) => {
              queries.push(o.q);
              return { messages: [{ id: "m1" }, { id: "m2" }] };
            },
            get: (_: string, id: string) => ({
              id,
              internalDate: "1700000000000",
              labelIds: ["INBOX"],
              payload: {
                mimeType: "multipart/alternative",
                headers: [{ name: "From", value: "sam@acme.com" }],
                parts: [
                  { mimeType: "text/html", body: { data: "eA" } },
                  { mimeType: "text/plain", body: { data: Buffer.from("héllo").toString("base64url") } },
                ],
              },
            }),
          },
        },
      },
      UrlFetchApp: {
        fetch: (_: string, o: { payload: string; headers: Record<string, string> }) => {
          expect(o.headers.Authorization).toBe("Bearer tok");
          const payload = JSON.parse(o.payload);
          expect(ingestRequestSchema.safeParse(payload).success).toBe(true);
          calls.push(payload);
          const reply = { addresses: ["sam@acme.com"], ids: ["m2"], stored: 1 };
          return { getResponseCode: () => 200, getContentText: () => JSON.stringify(reply) };
        },
      },
    };
    runInNewContext(`${buildAppsScript("https://crm.test/api", "tok")};sync()`, sandbox);

    expect(calls.map((c) => c.action)).toEqual(["addresses", "unseen", "messages"]);
    expect(calls[2]!.messages).toMatchObject([{ gmailId: "m2", body: "héllo", sent: false }]);
    expect(queries[0]).toContain("{from:sam@acme.com to:sam@acme.com cc:sam@acme.com}");
    expect(Number(props.get("since"))).toBeGreaterThan(0);
  });
});
