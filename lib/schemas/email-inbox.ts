import { z } from "zod";

const gmailId = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/u);

export const INGEST_MAX_MESSAGES = 20;
export const EMAIL_BODY_LIMIT = 20_000;

export const ingestMessageSchema = z.object({
  gmailId,
  from: z.string().max(2000),
  to: z.string().max(20_000).default(""),
  cc: z.string().max(20_000).default(""),
  subject: z.string().default(""),
  body: z.string().default(""),
  /** Gmail `internalDate`, epoch milliseconds. */
  sentAtMs: z.number().int().positive().max(8.64e15),
  sent: z.boolean(),
});
export type IngestMessage = z.infer<typeof ingestMessageSchema>;

export const ingestRequestSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("addresses"), mailbox: z.string().max(320) }),
  z.object({ action: z.literal("unseen"), ids: z.array(gmailId).max(500) }),
  z.object({
    action: z.literal("messages"),
    messages: z.array(ingestMessageSchema).min(1).max(INGEST_MAX_MESSAGES),
  }),
]);

export const inboxIdsSchema = z.object({
  ids: z.array(z.uuid()).min(1).max(50),
});
