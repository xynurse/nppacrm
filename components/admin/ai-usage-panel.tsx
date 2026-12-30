import { AI_FEATURES, modelLabel } from "@/lib/ai/models";
import type { AiUsageSummary } from "@/lib/db/queries/ai-settings";
import { formatRelativeDate } from "@/lib/format";

function featureLabel(key: string) {
  if (key === "test") return "Test";
  return AI_FEATURES.find((f) => f.key === key)?.label ?? key;
}

/** Small calls cost fractions of a cent; don't show them as free. */
function usd(n: number) {
  return n > 0 && n < 0.01 ? "<$0.01" : `$${n.toFixed(2)}`;
}

function callsText(calls: number, failed: number) {
  return failed > 0 ? `${calls} (${failed} failed)` : String(calls);
}

const th = "pb-1.5 font-medium";
const num = "py-1.5 pl-3 text-right tabular-nums";

export function AiUsagePanel({ usage }: { usage: AiUsageSummary }) {
  const { byDay, byFeature, errors } = usage;
  return (
    <section className="surface-card space-y-5 p-4 dark:bg-zinc-900">
      <h2 className="text-sm font-semibold">Usage</h2>
      {byFeature.length === 0 ? (
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          No AI calls in the last 30 days.
        </p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="pb-2 text-left text-xs text-zinc-500 dark:text-zinc-400">
                Last 30 days
              </caption>
              <thead className="text-left text-xs text-zinc-500 dark:text-zinc-400">
                <tr>
                  <th className={th}>Feature</th>
                  <th className={`${th} pl-3`}>Model</th>
                  <th className={`${th} text-right`}>Calls</th>
                  <th className={`${th} text-right`}>Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {byFeature.map((r) => (
                  <tr key={`${r.feature}:${r.model}`}>
                    <td className="py-1.5">{featureLabel(r.feature)}</td>
                    <td className="py-1.5 pl-3 text-zinc-500 dark:text-zinc-400">
                      {modelLabel(r.model)}
                    </td>
                    <td className={num}>{callsText(r.calls, r.failed)}</td>
                    <td className={num}>{usd(r.cost)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div>
            <table className="w-full text-sm">
              <caption className="pb-2 text-left text-xs text-zinc-500 dark:text-zinc-400">
                Last 7 days (UTC)
              </caption>
              <thead className="text-left text-xs text-zinc-500 dark:text-zinc-400">
                <tr>
                  <th className={th}>Day</th>
                  <th className={`${th} text-right`}>Calls</th>
                  <th className={`${th} text-right`}>Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {byDay.map((r) => (
                  <tr key={r.day}>
                    <td className="py-1.5 tabular-nums">{r.day}</td>
                    <td className={num}>{callsText(r.calls, r.failed)}</td>
                    <td className={num}>{usd(r.cost)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {errors.length > 0 ? (
        <div>
          <h3 className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Recent errors
          </h3>
          <ul className="mt-2 space-y-2">
            {errors.map((e) => (
              <li key={e.id} className="text-sm">
                <span className="font-medium">{featureLabel(e.feature)}</span>{" "}
                <span className="text-xs text-zinc-500 dark:text-zinc-400">
                  {modelLabel(e.model)} · {formatRelativeDate(e.createdAt)}
                </span>
                <p className="line-clamp-2 break-words text-xs text-red-600 dark:text-red-400">
                  {e.error}
                </p>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
