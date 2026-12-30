import { z } from "zod";
import { AI_FEATURE_KEYS, AI_MODELS } from "@/lib/ai/models";

const modelId = z
  .string()
  .refine((id) => AI_MODELS.some((m) => m.id === id), "Pick a listed model")
  .nullable();

export const featureSettingSchema = z.object({
  enabled: z.boolean(),
  /** Null means the default model. */
  model: modelId,
});

export const globalSettingSchema = z.object({
  /** Null means the ceiling set in the environment. */
  dailyCapUsd: z.number().min(0.01, "Cap must be above $0").max(10_000).nullable(),
  /** Tried once when a feature's own model fails. */
  backupModel: modelId,
});

export const aiSettingsSchema = z.object({
  features: z.record(z.enum(AI_FEATURE_KEYS), featureSettingSchema),
  global: globalSettingSchema,
});

export type AiSettings = z.infer<typeof aiSettingsSchema>;
