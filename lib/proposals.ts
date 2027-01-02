import { z } from "zod";
import { addCalendarDays, isRealCalendarDate } from "./dates";

export const destinationSchema = z
  .string()
  .trim()
  .max(2000)
  .regex(/^https:\/\/[^/\s]/i)
  .refine((value) => {
    try {
      const url = new URL(value);
      return (
        url.protocol === "https:" &&
        !url.username &&
        !url.password &&
        !/[\r\n\t\\]/.test(value)
      );
    } catch {
      return false;
    }
  }, "Use an HTTPS document link without embedded credentials.");

export const trackedProposal = z.object({
  eventCompanyId: z.uuid(),
  destination: destinationSchema,
  validUntil: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine(isRealCalendarDate),
});
export function linkState(
  link: { validUntil: string; openCount: number; revokedAt: Date | null },
  today: string,
) {
  if (link.revokedAt) return "Revoked";
  if (link.validUntil < today) return "Expired";
  return link.openCount ? "Opened" : "No clicks";
}
export function expiringSoon(date: string | null, today: string) {
  return !!date && date >= today && date <= addCalendarDays(today, 7);
}
