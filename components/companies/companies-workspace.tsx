"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CompanyAvatar } from "./company-avatar";
import { StatusBadge } from "./status-badge";
import { formatCurrency, formatDate } from "@/lib/format";
import dynamic from "next/dynamic";
import { useCallback } from "react";
import type { PersonOption, TierOption } from "@/components/cells/types";
import { CompaniesTable } from "@/components/companies/companies-table";
import { useShallowRecord } from "@/hooks/use-shallow-record";
import type { CustomFieldDefinition } from "@/lib/db/schema";
import type { EventCompanyRow } from "@/lib/db/queries/companies";
import type { SortSpec } from "@/lib/views/types";

const CompanyDrawer = dynamic(
  () =>
    import("@/components/companies/company-drawer").then(
      (m) => m.CompanyDrawer,
    ),
  { ssr: false },
);

type ReviewSummary = { yes: number; no: number; mine: "yes" | "no" | null };

export function CompaniesWorkspace({
  rows,
  owners,
  tiers,
  initialRecordId,
  isAdmin,
  currentUserId,
  reviewSummaries,
  reviewerCount,
  isReviewer,
  sort,
  visibleColumns,
  fieldDefinitions,
}: {
  rows: EventCompanyRow[];
  owners: PersonOption[];
  tiers: TierOption[];
  initialRecordId: string | null;
  isAdmin: boolean;
  currentUserId: string;
  reviewSummaries: Record<string, ReviewSummary>;
  reviewerCount: number;
  isReviewer: boolean;
  sort?: SortSpec;
  visibleColumns?: string[];
  fieldDefinitions?: CustomFieldDefinition[];
}) {
  const { recordId, setRecord } = useShallowRecord(initialRecordId);
  const drawerRow = recordId
    ? (rows.find((r) => r.id === recordId) ?? null)
    : null;

  const params = useSearchParams();
  const gallery = params.get("layout") === "gallery";
  const next = new URLSearchParams(params);
  if (gallery) next.delete("layout");
  else next.set("layout", "gallery");

  const onClose = useCallback(() => setRecord(null), [setRecord]);

  return (
    <>
      <div className="flex justify-end">
        <Link
          className="text-sm font-medium text-brand-600 hover:underline"
          href={`/companies?${next}`}
          prefetch={false}
          onNavigate={(event) => {
            // Both layouts use the same rows. Avoid a server round trip.
            event.preventDefault();
            window.history.pushState(null, "", next.size ? `/companies?${next}` : "/companies");
          }}
        >
          {gallery ? "Table view" : "Gallery view"}
        </Link>
      </div>
      {gallery ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {!rows.length && <p>No companies match this view.</p>}
          {rows.map((row) => (
            <button
              key={row.id}
              type="button"
              onClick={() => setRecord(row.id)}
              className="space-y-4 rounded-xl border border-zinc-200 bg-white p-4 text-left shadow-sm hover:border-brand-500 dark:border-zinc-700 dark:bg-zinc-900"
            >
              <span className="flex items-center gap-3">
                <CompanyAvatar
                  name={row.companyName}
                  website={row.companyWebsite}
                  logoUrl={row.companyLogoUrl}
                  size="lg"
                />
                <span className="min-w-0">
                  <strong className="block truncate">{row.companyName}</strong>
                  <span className="block truncate text-xs text-zinc-500">
                    {row.companyCategory ??
                      row.companyIndustry ??
                      "Uncategorized"}
                  </span>
                </span>
              </span>
              <span className="flex items-center justify-between gap-2">
                <StatusBadge status={row.status} />
                <strong>
                  {formatCurrency(
                    row.confirmedAmount ?? row.proposedAmount,
                    row.currency,
                  )}
                </strong>
              </span>
              <span className="flex justify-between gap-2 text-xs text-zinc-500">
                <span>{row.ownerName ?? "Unassigned"}</span>
                <span>Next action {formatDate(row.nextActionAt)}</span>
              </span>
            </button>
          ))}
        </div>
      ) : (
        <CompaniesTable
          rows={rows}
          owners={owners}
          tiers={tiers}
          activeRecordId={recordId}
          isAdmin={isAdmin}
          reviewSummaries={reviewSummaries}
          reviewerCount={reviewerCount}
          isReviewer={isReviewer}
          sort={sort}
          visibleColumns={visibleColumns}
          fieldDefinitions={fieldDefinitions}
          onOpenRecord={setRecord}
        />
      )}
      {recordId ? (
        <CompanyDrawer
          row={drawerRow}
          owners={owners}
          tiers={tiers}
          currentUserId={currentUserId}
          isAdmin={isAdmin}
          fieldDefinitions={fieldDefinitions ?? []}
          recordIds={rows.map((r) => r.id)}
          onClose={onClose}
          onNavigateRecord={setRecord}
        />
      ) : null}
    </>
  );
}
