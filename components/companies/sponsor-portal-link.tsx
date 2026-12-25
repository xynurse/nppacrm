"use client";

import { Check, Copy, Link2, RefreshCw, Trash2 } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import {
  createSponsorPortalLink,
  getSponsorPortalLinkStatus,
  regenerateSponsorPortalLink,
  revokeSponsorPortalLink,
} from "@/lib/actions/sponsor-portal";
import { Button } from "@/components/ui/button";
import { formatRelativeDate } from "@/lib/format";

type LinkMeta = {
  id: string;
  tokenPrefix: string;
  createdAt: string;
  lastAccessedAt: string | null;
};

type Props = {
  eventCompanyId: string;
  eligible: boolean;
};

export function SponsorPortalLinkControls({
  eventCompanyId,
  eligible,
}: Props) {
  const [pending, startTransition] = useTransition();
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [link, setLink] = useState<LinkMeta | null>(null);
  const [freshUrl, setFreshUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!eligible) {
      setLoading(false);
      setLink(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setLoadFailed(false);
    setLink(null);
    setFreshUrl(null);
    setError(null);
    getSponsorPortalLinkStatus({ eventCompanyId }).then((res) => {
      if (cancelled) return;
      if (!res.ok) {
        setError(res.error);
        setLoadFailed(true);
      } else {
        setLink(res.link);
      }
      setLoading(false);
    }).catch(() => {
      if (cancelled) return;
      setError("Could not load the portal link. Close and reopen to retry.");
      setLoadFailed(true);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [eventCompanyId, eligible]);

  if (!eligible) return null;

  const applyFresh = (path: string, tokenPrefix: string, createdAt: string) => {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "";
    setFreshUrl(`${origin}${path}`);
    setLink({
      id: "local",
      tokenPrefix,
      createdAt,
      lastAccessedAt: null,
    });
    setError(null);
    setCopied(false);
  };

  const run = (action: () => Promise<void>) => {
    startTransition(async () => {
      try {
        await action();
      } catch {
        setError("Something went wrong. Please try again.");
      }
    });
  };

  const onCreate = () => {
    run(async () => {
      const res = await createSponsorPortalLink({ eventCompanyId });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      applyFresh(res.path, res.tokenPrefix, res.createdAt);
    });
  };

  const onRegenerate = () => {
    if (
      !window.confirm(
        "Regenerate this link? The previous URL will stop working immediately.",
      )
    ) {
      return;
    }
    run(async () => {
      const res = await regenerateSponsorPortalLink({ eventCompanyId });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      applyFresh(res.path, res.tokenPrefix, res.createdAt);
    });
  };

  const onRevoke = () => {
    if (!window.confirm("Revoke this sponsor portal link?")) return;
    run(async () => {
      const res = await revokeSponsorPortalLink({ eventCompanyId });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setLink(null);
      setFreshUrl(null);
      setError(null);
    });
  };

  const onCopy = async () => {
    if (!freshUrl) return;
    try {
      await navigator.clipboard.writeText(freshUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setError("Could not copy — select the URL and copy manually.");
    }
  };

  return (
    <div className="space-y-2 rounded-lg border border-zinc-100 bg-zinc-50/60 px-3 py-3">
      <div className="flex items-center gap-2 text-xs font-medium text-zinc-700">
        <Link2 className="h-3.5 w-3.5 text-brand-700" />
        Sponsor self-service link
      </div>
      <p className="text-[11px] leading-relaxed text-zinc-500">
        Share a private page with docs, invoice status, and booth details.
        Only committed or confirmed sponsors.
      </p>

      {loading ? (
        <div className="h-8 animate-pulse rounded-md bg-zinc-200/70" />
      ) : link ? (
        <div className="space-y-2">
          <p className="text-[11px] text-zinc-600">
            Active · {link.tokenPrefix}… · created{" "}
            {formatRelativeDate(link.createdAt)}
            {link.lastAccessedAt
              ? ` · last opened ${formatRelativeDate(link.lastAccessedAt)}`
              : ""}
          </p>
          {freshUrl ? (
            <div className="flex items-stretch gap-1.5">
              <input
                readOnly
                value={freshUrl}
                className="h-8 min-w-0 flex-1 truncate rounded-md border border-zinc-200 bg-white px-2 text-[11px] text-zinc-700"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void onCopy()}
                disabled={pending}
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copied ? "Copied" : "Copy"}
              </Button>
            </div>
          ) : (
            <p className="text-[11px] text-zinc-500">
              Raw URL is only shown when you generate or regenerate. Use
              Regenerate to mint a new copyable link.
            </p>
          )}
          <div className="flex flex-wrap gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              loading={pending}
              onClick={onRegenerate}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Regenerate
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              loading={pending}
              onClick={onRevoke}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Revoke
            </Button>
          </div>
        </div>
      ) : loadFailed ? null : (
        <Button
          type="button"
          size="sm"
          loading={pending}
          onClick={onCreate}
        >
          <Link2 className="h-3.5 w-3.5" />
          Generate link
        </Button>
      )}

      {error ? (
        <p className="text-[11px] text-red-600" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
