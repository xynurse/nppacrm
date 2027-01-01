/**
 * AI features, the models an admin can pick, and what they cost.
 * Pure module (no env, no DB) so it can be shared with client components
 * and unit-tested.
 */

export const AI_FEATURES = [
  { key: "heat_map", label: "Heat map", hint: "Suggests evidence-based sponsor scores" },
  { key: "contact_finder", label: "Contact Finder", hint: "Identifies contacts in public search results" },
  {
    key: "brief",
    label: "Sponsor brief",
    hint: "Reads the prospectus and drafts who to approach",
  },
  {
    key: "enrich",
    label: "Research",
    hint: "Suggestions on a prospect's AI tab",
  },
  { key: "email", label: "Email drafts", hint: "Drafted outreach emails" },
  {
    key: "quick_update",
    label: "Quick update",
    hint: "Turns a recap into CRM changes",
  },
  { key: "discovery", label: "Discovery", hint: "Finds new companies" },
  { key: "watch", label: "Watch", hint: "Checks prospects for news" },
] as const;

export type AiFeature = (typeof AI_FEATURES)[number]["key"];
export const AI_FEATURE_KEYS = AI_FEATURES.map((f) => f.key) as [
  AiFeature,
  ...AiFeature[],
];

/** Watch makes many small calls, so it stays on a small model by default. */
export const WATCH_DEFAULT_MODEL = "anthropic/claude-haiku-4.5";

/** USD per 1M tokens. */
type Rate = { input: number; cachedInput: number; output: number };

export type AiModel = {
  /** AI Gateway id: "<provider>/<model>". */
  id: string;
  label: string;
  rate: Rate;
  /** Higher rate for the whole request once the prompt passes `above` tokens. */
  long?: Rate & { above: number };
};

// Prices from the AI Gateway catalogue, 2026-12-30.
export const AI_MODELS: AiModel[] = [
  {
    id: "anthropic/claude-opus-5.6",
    label: "Claude Opus 5.6",
    rate: { input: 4, cachedInput: 0.2, output: 20 },
  },
  {
    id: "anthropic/claude-sonnet-5.6",
    label: "Claude Sonnet 5.6",
    rate: { input: 2, cachedInput: 0.1, output: 10 },
  },
  {
    id: "anthropic/claude-haiku-5.5",
    label: "Claude Haiku 5.5",
    rate: { input: 0.1, cachedInput: 0.01, output: 0.5 },
    long: { above: 100_000, input: 0.5, cachedInput: 0.05, output: 2.5 },
  },
  {
    id: "anthropic/claude-opus-4.7",
    label: "Claude Opus 4.7",
    rate: { input: 5, cachedInput: 0.5, output: 25 },
  },
  {
    id: "anthropic/claude-sonnet-4.6",
    label: "Claude Sonnet 4.6",
    rate: { input: 3, cachedInput: 0.3, output: 15 },
  },
  {
    id: "anthropic/claude-haiku-4.5",
    label: "Claude Haiku 4.5",
    rate: { input: 1, cachedInput: 0.1, output: 5 },
  },
  {
    id: "google/gemini-3.1-pro-preview",
    label: "Gemini 3.1 Pro (preview)",
    rate: { input: 2, cachedInput: 0.2, output: 12 },
    long: { above: 200_000, input: 4, cachedInput: 0.4, output: 18 },
  },
  {
    id: "google/gemini-3.8-flash",
    label: "Gemini 3.8 Flash",
    rate: { input: 0.75, cachedInput: 0.075, output: 3.75 },
  },
  {
    id: "openai/gpt-5.6-sol",
    label: "GPT-5.6 Sol",
    rate: { input: 5, cachedInput: 0.5, output: 30 },
    long: { above: 272_000, input: 10, cachedInput: 1, output: 45 },
  },
  {
    id: "openai/gpt-5.6-terra",
    label: "GPT-5.6 Terra",
    rate: { input: 2, cachedInput: 0.2, output: 12 },
    long: { above: 272_000, input: 4, cachedInput: 0.4, output: 18 },
  },
  {
    id: "openai/gpt-5.6-luna",
    label: "GPT-5.6 Luna",
    rate: { input: 0.2, cachedInput: 0.02, output: 1.2 },
    long: { above: 272_000, input: 0.4, cachedInput: 0.04, output: 1.8 },
  },
];

const ANTHROPIC_PREFIX = "anthropic/";

/**
 * AI Gateway writes Claude versions with a dot ("claude-sonnet-4.6"), while
 * the Anthropic API uses a dash. Accept either and keep the Gateway form.
 */
export function normalizeModelId(id: string): string {
  const trimmed = id.trim();
  return trimmed.startsWith(ANTHROPIC_PREFIX)
    ? trimmed.replace(/-(\d)-(\d)$/u, "-$1.$2")
    : trimmed;
}

/** Model name for the Anthropic API, or null for another provider's model. */
export function directAnthropicId(id: string): string | null {
  const normalized = normalizeModelId(id);
  if (!normalized.startsWith(ANTHROPIC_PREFIX)) return null;
  return normalized.slice(ANTHROPIC_PREFIX.length).replace(/\.(\d)$/u, "-$1");
}

export function findModel(id: string): AiModel | undefined {
  const normalized = normalizeModelId(id);
  return AI_MODELS.find((m) => m.id === normalized);
}

export function modelLabel(id: string): string {
  return findModel(id)?.label ?? id;
}

export type AiAccess = "gateway" | "anthropic" | "none";

/** Can this deployment's keys reach the model? */
export function isModelReachable(id: string, access: AiAccess): boolean {
  if (access === "gateway") return true;
  return access === "anthropic" && directAnthropicId(id) !== null;
}

export type TokenUsage = {
  /** All prompt tokens, including cached reads and writes. */
  promptTokens: number;
  cachedPromptTokens: number;
  cacheWriteTokens: number;
  completionTokens: number;
};

/** A model we have no price for is charged at the highest rate we know, so
 * the daily cap errs on the safe side. */
const HIGHEST_RATE: Rate = {
  input: Math.max(...AI_MODELS.map((m) => m.rate.input)),
  cachedInput: Math.max(...AI_MODELS.map((m) => m.rate.cachedInput)),
  output: Math.max(...AI_MODELS.map((m) => m.rate.output)),
};

const CACHE_WRITE_MULTIPLIER = 1.25;

export function calculateCostUsd(model: string, usage: TokenUsage): number {
  const known = findModel(model);
  const rate = !known
    ? HIGHEST_RATE
    : known.long && usage.promptTokens > known.long.above
      ? known.long
      : known.rate;
  const { cachedPromptTokens: read, cacheWriteTokens: write } = usage;
  const fresh = Math.max(0, usage.promptTokens - read - write);
  return (
    (fresh * rate.input +
      read * rate.cachedInput +
      write * rate.input * CACHE_WRITE_MULTIPLIER +
      usage.completionTokens * rate.output) /
    1_000_000
  );
}
