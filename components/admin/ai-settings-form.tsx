"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { saveAiSettings, testAiModel } from "@/lib/actions/ai-settings";
import {
  AI_FEATURES,
  modelLabel,
  type AiFeature,
  type AiModel,
} from "@/lib/ai/models";
import type { AiSettings } from "@/lib/schemas/ai-settings";

type TestState = { pending?: boolean; ok?: boolean; text?: string };

function price(m: AiModel) {
  return `${m.label} · $${m.rate.input} in / $${m.rate.output} out`;
}

export function AiSettingsForm({
  initial,
  canSave,
  models,
  defaults,
  spentUsd,
  ceilingUsd,
}: {
  initial: AiSettings;
  canSave: boolean;
  models: AiModel[];
  defaults: Record<AiFeature, string>;
  spentUsd: number;
  ceilingUsd: number;
}) {
  const router = useRouter();
  const [features, setFeatures] = useState(initial.features);
  const [backup, setBackup] = useState(initial.global.backupModel);
  const [cap, setCap] = useState(initial.global.dailyCapUsd?.toString() ?? "");
  const [tests, setTests] = useState<Partial<Record<AiFeature, TestState>>>({});
  const [saved, setSaved] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const update = (
    key: AiFeature,
    patch: Partial<AiSettings["features"][AiFeature]>,
  ) => {
    setFeatures((prev) => ({ ...prev, [key]: { ...prev[key], ...patch } }));
    setTests((prev) => ({ ...prev, [key]: undefined }));
  };

  const next: AiSettings = {
    features,
    global: {
      dailyCapUsd: cap.trim() === "" ? null : Number(cap),
      backupModel: backup,
    },
  };
  const dirty = JSON.stringify(next) !== JSON.stringify(saved);

  // Plain state, not a transition: the button must settle when the save does,
  // whatever the page refresh is doing.
  const save = async () => {
    setError(null);
    setSaving(true);
    try {
      const res = await saveAiSettings(next);
      if (res.ok) {
        setSaved(next);
        router.refresh();
      } else {
        setError(res.error);
      }
    } catch {
      setError("Could not save. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const test = async (key: AiFeature) => {
    const model = features[key].model ?? defaults[key];
    const set = (state: TestState) =>
      setTests((prev) => ({ ...prev, [key]: state }));
    set({ pending: true });
    try {
      const res = await testAiModel({ model });
      set(
        res.ok
          ? {
              ok: true,
              text: `${modelLabel(model)} replied in ${(res.ms / 1000).toFixed(1)}s`,
            }
          : { ok: false, text: res.error },
      );
      router.refresh(); // show the call under Usage
    } catch {
      set({ ok: false, text: "Test failed. Please try again." });
    }
  };

  // Keep a saved model visible even when its key has been removed.
  const optionsFor = (selected: string | null) =>
    selected && !models.some((m) => m.id === selected) ? (
      <option value={selected}>{modelLabel(selected)} · no key</option>
    ) : null;

  return (
    <section className="surface-card p-4 dark:bg-zinc-900">
      <h2 className="text-sm font-semibold">Features</h2>
      <p className="text-xs text-zinc-500 dark:text-zinc-400">
        Prices are per million tokens.
      </p>
      <ul className="mt-2 divide-y divide-zinc-100 dark:divide-zinc-800">
        {AI_FEATURES.map(({ key, label, hint }) => {
          const value = features[key];
          const state = tests[key];
          return (
            <li key={key} className="py-3">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <label className="flex min-w-0 flex-1 basis-52 items-start gap-2.5 text-sm">
                  <input
                    type="checkbox"
                    className="mt-0.5 h-4 w-4"
                    checked={value.enabled}
                    disabled={!canSave}
                    onChange={(e) => update(key, { enabled: e.target.checked })}
                  />
                  <span>
                    <span className="font-medium">{label}</span>
                    <span className="block text-xs text-zinc-500 dark:text-zinc-400">
                      {hint}
                    </span>
                  </span>
                </label>
                <div className="flex w-full items-center gap-2 sm:w-auto">
                  <Select
                    aria-label={`${label} model`}
                    className="min-w-0 flex-1 sm:w-80"
                    value={value.model ?? ""}
                    disabled={!canSave || !value.enabled}
                    onChange={(e) =>
                      update(key, { model: e.target.value || null })
                    }
                  >
                    <option value="">
                      Default ({modelLabel(defaults[key])})
                    </option>
                    {optionsFor(value.model)}
                    {models.map((m) => (
                      <option key={m.id} value={m.id}>
                        {price(m)}
                      </option>
                    ))}
                  </Select>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    aria-label={`Test ${label}`}
                    disabled={models.length === 0}
                    loading={state?.pending}
                    onClick={() => void test(key)}
                  >
                    Test
                  </Button>
                </div>
              </div>
              {state?.text ? (
                <p
                  role="status"
                  className={`mt-1.5 break-words text-xs ${state.ok ? "text-emerald-700 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}
                >
                  {state.text}
                </p>
              ) : null}
            </li>
          );
        })}
      </ul>

      <div className="grid gap-4 border-t border-zinc-100 pt-4 dark:border-zinc-800 sm:grid-cols-2">
        <label className="space-y-1 text-sm">
          <span className="font-medium">Backup model</span>
          <Select
            value={backup ?? ""}
            disabled={!canSave}
            onChange={(e) => setBackup(e.target.value || null)}
          >
            <option value="">None</option>
            {optionsFor(backup)}
            {models.map((m) => (
              <option key={m.id} value={m.id}>
                {price(m)}
              </option>
            ))}
          </Select>
          <span className="block text-xs text-zinc-500 dark:text-zinc-400">
            Tried once if a feature&apos;s model fails.
          </span>
        </label>
        <label className="space-y-1 text-sm">
          <span className="font-medium">Daily cap (USD)</span>
          <Input
            type="number"
            inputMode="decimal"
            min={0.01}
            max={ceilingUsd}
            step={0.01}
            placeholder={ceilingUsd.toFixed(2)}
            value={cap}
            disabled={!canSave}
            onChange={(e) => setCap(e.target.value)}
          />
          <span className="block text-xs text-zinc-500 dark:text-zinc-400">
            ${spentUsd.toFixed(2)} of ${(saved.global.dailyCapUsd ?? ceilingUsd).toFixed(2)} used today. Highest
            allowed: ${ceilingUsd.toFixed(2)}.
          </span>
        </label>
      </div>

      <div className="mt-4 flex items-center gap-3">
        <Button
          type="button"
          size="sm"
          disabled={!canSave || !dirty}
          loading={saving}
          onClick={() => void save()}
        >
          Save
        </Button>
        {error ? (
          <p role="alert" className="text-xs text-red-600 dark:text-red-400">
            {error}
          </p>
        ) : null}
      </div>
    </section>
  );
}
