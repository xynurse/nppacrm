import { z } from "zod";

export const eventCompanyIdSchema = z.object({
  eventCompanyId: z.uuid(),
});

export const portalTokenSchema = z.object({
  token: z
    .string()
    .min(16)
    .max(128)
    .regex(/^[A-Za-z0-9_-]+$/, "Invalid token"),
});
