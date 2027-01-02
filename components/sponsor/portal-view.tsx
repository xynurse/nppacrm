import { Check, Circle, FileText, MapPin } from "lucide-react";
import type { SponsorPortalView } from "@/lib/db/queries/sponsor-portal";
import { formatCurrency, formatDate } from "@/lib/format";
import { cn } from "@/lib/cn";

function StatusRow({
  label,
  done,
  detail,
}: {
  label: string;
  done: boolean;
  detail?: string | null;
}) {
  return (
    <div className="flex items-start gap-3 rounded-lg border border-zinc-100 bg-zinc-50/70 px-3 py-3">
      <span
        className={cn(
          "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full",
          done
            ? "bg-emerald-100 text-emerald-700"
            : "bg-zinc-200/80 text-zinc-400",
        )}
      >
        {done ? <Check className="h-3 w-3" strokeWidth={3} /> : <Circle className="h-3 w-3" />}
      </span>
      <div className="min-w-0">
        <p className="text-sm font-medium text-zinc-900">{label}</p>
        <p className="text-xs text-zinc-500">
          {done ? (detail ?? "Complete") : "Pending"}
        </p>
      </div>
    </div>
  );
}

function formatEventDates(
  start: string | null,
  end: string | null,
): string | null {
  if (!start && !end) return null;
  if (start && end && start !== end) {
    return `${formatDate(start)} – ${formatDate(end)}`;
  }
  return formatDate(start ?? end);
}

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export function SponsorPortalViewPanel({ data,children }: { data: SponsorPortalView;children?:React.ReactNode }) {
  const dates = formatEventDates(data.eventStartDate, data.eventEndDate);

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-700">
          Sponsor portal
        </p>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl">
          {data.companyName}
        </h1>
        <p className="text-sm text-zinc-600">
          {data.eventName}
          {dates ? ` · ${dates}` : null}
        </p>
        {data.eventLocation ? (
          <p className="flex items-center gap-1.5 text-xs text-zinc-500">
            <MapPin className="h-3.5 w-3.5" />
            {data.eventLocation}
          </p>
        ) : null}
      </header>

      <section className="rounded-xl border border-zinc-200 bg-white p-5 shadow-[var(--shadow-card)]">
        <h2 className="mb-4 text-sm font-semibold text-zinc-900">
          Sponsorship
        </h2>
        <dl className="grid gap-3 sm:grid-cols-2">
          <div>
            <dt className="text-[11px] font-medium uppercase tracking-wide text-zinc-500">
              Tier
            </dt>
            <dd className="mt-1 flex items-center gap-2 text-sm text-zinc-900">
              {data.tierColor ? (
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: data.tierColor }}
                />
              ) : null}
              {data.tierName ?? "—"}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] font-medium uppercase tracking-wide text-zinc-500">
              Amount
            </dt>
            <dd className="mt-1 text-sm text-zinc-900">
              {formatCurrency(data.confirmedAmount, data.currency)}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] font-medium uppercase tracking-wide text-zinc-500">
              Booth
            </dt>
            <dd className="mt-1 text-sm text-zinc-900">
              {data.boothNumber?.trim() ? data.boothNumber : "Not assigned yet"}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] font-medium uppercase tracking-wide text-zinc-500">
              On-site reps
            </dt>
            <dd className="mt-1 text-sm text-zinc-900">
              {data.repNames?.trim() ? data.repNames : "—"}
            </dd>
          </div>
        </dl>
        {children}
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-zinc-900">
          Invoice &amp; paperwork
        </h2>
        <div className="space-y-2">
          <StatusRow
            label="Agreement signed"
            done={!!data.agreementSignedAt}
            detail={
              data.agreementSignedAt
                ? formatDate(data.agreementSignedAt)
                : null
            }
          />
          <StatusRow
            label="Invoice sent"
            done={!!data.invoiceSentAt}
            detail={
              data.invoiceSentAt ? formatDate(data.invoiceSentAt) : null
            }
          />
          <StatusRow
            label="Payment received"
            done={!!data.paidAt}
            detail={data.paidAt ? formatDate(data.paidAt) : null}
          />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-zinc-900">Documents</h2>
        {data.prospectus || data.proposalUrl ? (
          <ul className="space-y-2">
            {data.prospectus ? (
              <li>
                <a
                  href={data.prospectus.blobUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3 text-sm shadow-[var(--shadow-card)] transition-colors hover:border-brand-300 hover:bg-brand-50/40"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                    <FileText className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-zinc-900">
                      {data.prospectus.fileName}
                    </span>
                    <span className="text-xs text-zinc-500">
                      Prospectus · {formatBytes(data.prospectus.fileSize)}
                    </span>
                  </span>
                </a>
              </li>
            ) : null}
            {data.proposalUrl ? (
              <li>
                <a
                  href={data.proposalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3 text-sm shadow-[var(--shadow-card)] transition-colors hover:border-brand-300 hover:bg-brand-50/40"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                    <FileText className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-medium text-zinc-900">
                      Your proposal
                    </span>
                    <span className="truncate text-xs text-zinc-500">
                      Open link
                    </span>
                  </span>
                </a>
              </li>
            ) : null}
          </ul>
        ) : (
          <p className="rounded-xl border border-dashed border-zinc-200 bg-white px-4 py-8 text-center text-sm text-zinc-500">
            No documents available yet. Check back after the team uploads them.
          </p>
        )}
      </section>

      <p className="text-center text-[11px] text-zinc-400">
        This link is private to your organization. Contact the event team if
        something looks wrong.
      </p>
    </div>
  );
}

export function SponsorPortalEmpty({
  title,
  message,
}: {
  title: string;
  message: string;
}) {
  return (
    <div className="mx-auto max-w-md rounded-xl border border-zinc-200 bg-white px-6 py-10 text-center shadow-[var(--shadow-card)]">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-700">
        Sponsor portal
      </p>
      <h1 className="mt-3 font-display text-xl font-semibold text-zinc-900">
        {title}
      </h1>
      <p className="mt-2 text-sm text-zinc-500">{message}</p>
    </div>
  );
}
