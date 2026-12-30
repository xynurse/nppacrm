import { describe, expect, it } from "vitest";
import {
  AI_MODELS,
  calculateCostUsd,
  directAnthropicId,
  findModel,
  isModelReachable,
  normalizeModelId,
} from "@/lib/ai/models";

const usage = (over: Partial<Parameters<typeof calculateCostUsd>[1]> = {}) => ({
  promptTokens: 0,
  cachedPromptTokens: 0,
  cacheWriteTokens: 0,
  completionTokens: 0,
  ...over,
});

describe("model ids", () => {
  it("accepts the dashed Claude form and keeps the Gateway form", () => {
    expect(normalizeModelId("anthropic/claude-sonnet-4-6")).toBe(
      "anthropic/claude-sonnet-4.6",
    );
    expect(normalizeModelId(" openai/gpt-5.6-sol ")).toBe("openai/gpt-5.6-sol");
    expect(findModel("anthropic/claude-haiku-4-5")?.label).toBe(
      "Claude Haiku 4.5",
    );
  });

  it("converts Claude ids for the Anthropic API and rejects others", () => {
    expect(directAnthropicId("anthropic/claude-haiku-5.5")).toBe(
      "claude-haiku-5-5",
    );
    expect(directAnthropicId("google/gemini-3.8-flash")).toBeNull();
  });

  it("lists every model in its normalized form", () => {
    for (const m of AI_MODELS) expect(normalizeModelId(m.id)).toBe(m.id);
  });

  it("limits models to the keys available", () => {
    expect(isModelReachable("openai/gpt-5.6-sol", "gateway")).toBe(true);
    expect(isModelReachable("openai/gpt-5.6-sol", "anthropic")).toBe(false);
    expect(isModelReachable("anthropic/claude-opus-5.6", "none")).toBe(false);
  });
});

describe("calculateCostUsd", () => {
  it("prices fresh, cached, cache-write and output tokens separately", () => {
    // Sonnet 4.6: 600k fresh * 3 + 200k read * 0.3 + 200k write * 3.75 + 100k out * 15
    expect(
      calculateCostUsd(
        "anthropic/claude-sonnet-4-6",
        usage({
          promptTokens: 1_000_000,
          cachedPromptTokens: 200_000,
          cacheWriteTokens: 200_000,
          completionTokens: 100_000,
        }),
      ),
    ).toBeCloseTo(1.8 + 0.06 + 0.75 + 1.5, 6);
  });

  it("uses the long-prompt rate only past the threshold", () => {
    const id = "anthropic/claude-haiku-5.5";
    expect(calculateCostUsd(id, usage({ promptTokens: 100_000 }))).toBeCloseTo(0.01, 6);
    expect(calculateCostUsd(id, usage({ promptTokens: 200_000 }))).toBeCloseTo(0.1, 6);
  });

  it("charges an unknown model at the highest known rate", () => {
    const tokens = usage({ promptTokens: 1000, completionTokens: 1000 });
    const highest = Math.max(
      ...AI_MODELS.map((m) => calculateCostUsd(m.id, tokens)),
    );
    expect(calculateCostUsd("acme/unknown", tokens)).toBeGreaterThanOrEqual(highest);
  });
});
