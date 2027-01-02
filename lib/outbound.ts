import { z } from "zod";

export const outboundSchema = z.object({
  id: z.uuid(),
  eventCompanyId: z.uuid(),
  contactId: z.uuid(),
  recipient: z.email(),
  subject: z
    .string()
    .trim()
    .min(1)
    .max(280)
    .regex(/^[^\r\n]+$/),
  body: z.string().trim().min(1).max(20000),
  confirmed: z.literal(true),
});
export type Outbound = z.infer<typeof outboundSchema>;

export function redactLinks(text: string) {
  return text.replace(
    /\/(proposal|sponsor)\/[\w-]{24,}/g,
    "/$1/[private link]",
  );
}

export async function deliver(message: Outbound, from: string, key: string) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(15000),
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      "Idempotency-Key": message.id,
    },
    body: JSON.stringify({
      from,
      to: [message.recipient],
      subject: message.subject,
      text: message.body,
    }),
  });
  if (!response.ok) {
    if ([400, 401, 403, 422, 429].includes(response.status)) return null;
    throw new Error("Unknown delivery state");
  }
  return z.object({ id: z.string().min(1) }).parse(await response.json()).id;
}
