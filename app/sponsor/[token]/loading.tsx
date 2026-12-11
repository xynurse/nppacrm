export default function SponsorPortalLoading() {
  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <div className="h-3 w-28 animate-pulse rounded bg-zinc-200/80" />
        <div className="h-8 w-64 animate-pulse rounded-md bg-zinc-200/80" />
        <div className="h-4 w-48 animate-pulse rounded bg-zinc-100" />
      </div>
      <div className="space-y-3 rounded-xl border border-zinc-200 bg-white p-5 shadow-[var(--shadow-card)]">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-10 w-full animate-pulse rounded-md bg-zinc-100"
          />
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            className="h-20 animate-pulse rounded-xl border border-zinc-200 bg-white"
          />
        ))}
      </div>
    </div>
  );
}
