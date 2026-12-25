import {
  EMAIL_BODY_LIMIT,
  type IngestMessage,
} from "@/lib/schemas/email-inbox";

export type KnownContact = {
  email: string;
  contactId: string;
  eventCompanyId: string;
};

export type MatchedEmail = {
  gmailId: string;
  contactId: string;
  eventCompanyId: string;
  direction: "inbound" | "outbound";
  fromAddress: string;
  subject: string | null;
  body: string | null;
  sentAt: Date;
};

/** Addresses in a From/To/Cc header, lowercased. Quoted display names are
 * dropped first so `"evil@x.com" <real@y.com>` yields only the real one. */
export function parseAddresses(header: string): string[] {
  const unquoted = header.replace(/"(?:[^"\\]|\\.)*"/gu, " ");
  const out = new Set<string>();
  for (const part of unquoted.split(",")) {
    const angled = /<([^<>]*)>/u.exec(part);
    const candidate = (angled ? angled[1]! : part).trim().toLowerCase();
    if (/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/u.test(candidate)) out.add(candidate);
  }
  return [...out];
}

/** Postgres text rejects NUL; long runs of blank lines are HTML-mail noise. */
export function cleanBody(body: string): string | null {
  const text = body
    .replaceAll("\0", "")
    .replace(/\r\n?/gu, "\n")
    .replace(/[ \t]+$/gmu, "")
    .replace(/\n{3,}/gu, "\n\n")
    .trim();
  if (!text) return null;
  return text.length > EMAIL_BODY_LIMIT
    ? `${text.slice(0, EMAIL_BODY_LIMIT - 20).trimEnd()}\n\n[truncated]`
    : text;
}

/**
 * Tie a message to a sponsor contact by exact address, or return null. Gmail's
 * own search is fuzzy, so this check is what keeps unrelated mail out.
 */
export function matchMessage(
  message: IngestMessage,
  contacts: ReadonlyMap<string, KnownContact>,
): MatchedEmail | null {
  const from = parseAddresses(message.from)[0];
  if (!from) return null;
  const candidates = message.sent
    ? [...parseAddresses(message.to), ...parseAddresses(message.cc)]
    : [from];
  const contact = candidates.map((a) => contacts.get(a)).find(Boolean);
  if (!contact) return null;

  return {
    gmailId: message.gmailId,
    contactId: contact.contactId,
    eventCompanyId: contact.eventCompanyId,
    direction: message.sent ? "outbound" : "inbound",
    fromAddress: from,
    subject: message.subject.replaceAll("\0", "").trim().slice(0, 280) || null,
    body: cleanBody(message.body),
    sentAt: new Date(message.sentAtMs),
  };
}
