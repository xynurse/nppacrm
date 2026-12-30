import { AiSettingsForm } from "@/components/admin/ai-settings-form";
import { AiUsagePanel } from "@/components/admin/ai-usage-panel";
import { aiAccess, defaultModelId } from "@/lib/ai/gateway";
import {
  AI_FEATURE_KEYS,
  AI_MODELS,
  isModelReachable,
  type AiFeature,
} from "@/lib/ai/models";
import { isSearchConfigured } from "@/lib/ai/search";
import { checkSpendCap } from "@/lib/ai/spend";
import { requireAdmin } from "@/lib/auth";
import { getAiSettings, getAiUsageSummary } from "@/lib/db/queries/ai-settings";
import { env } from "@/lib/env";

/** The Test button waits on a model call. */
export const maxDuration = 300;

export default async function AiSettingsPage() {
  await requireAdmin();
  const settings = await getAiSettings();
  const [spend, usage] = await Promise.all([
    checkSpendCap(settings),
    settings.ready ? getAiUsageSummary() : null,
  ]);

  const access = aiAccess();
  const connections = [
    { label: "AI Gateway", detail: "All models", on: access === "gateway" },
    {
      label: "Anthropic",
      detail: "Claude models only",
      on: !!env.ANTHROPIC_API_KEY,
    },
    { label: "Valyu", detail: "Web search", on: isSearchConfigured() },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div>
        <h1 className="font-display text-xl font-semibold tracking-tight">
          AI settings
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Choose the model for each feature and limit daily spend.
        </p>
      </div>

      <section className="surface-card p-4 dark:bg-zinc-900">
        <h2 className="text-sm font-semibold">Connections</h2>
        <ul className="mt-3 grid gap-3 sm:grid-cols-3">
          {connections.map((c) => (
            <li key={c.label} className="flex items-start gap-2 text-sm">
              <span
                aria-hidden
                className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${c.on ? "bg-emerald-500" : "bg-zinc-300 dark:bg-zinc-600"}`}
              />
              <span>
                <span className="font-medium">{c.label}</span>
                <span className="block text-xs text-zinc-500 dark:text-zinc-400">
                  {c.on ? "Connected" : "No key"} · {c.detail}
                </span>
              </span>
            </li>
          ))}
        </ul>
        {access === "none" ? (
          <p className="mt-3 text-xs text-amber-700 dark:text-amber-300">
            AI features won&apos;t run until AI_GATEWAY_API_KEY or
            ANTHROPIC_API_KEY is set in Vercel.
          </p>
        ) : null}
      </section>

      {settings.ready ? null : (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Changes can&apos;t be saved yet. Apply database migration 0020 to turn
          on settings and usage. AI features use the defaults until then.
        </p>
      )}

      <AiSettingsForm
        initial={{ features: settings.features, global: settings.global }}
        canSave={settings.ready}
        models={AI_MODELS.filter((m) => isModelReachable(m.id, access))}
        defaults={
          Object.fromEntries(
            AI_FEATURE_KEYS.map((key) => [key, defaultModelId(key)]),
          ) as Record<AiFeature, string>
        }
        spentUsd={spend.spentUsd}
        ceilingUsd={env.AI_DAILY_SPEND_CAP_USD}
      />

      {usage ? <AiUsagePanel usage={usage} /> : null}
    </div>
  );
}
