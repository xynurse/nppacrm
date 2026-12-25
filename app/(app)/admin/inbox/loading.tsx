export default function InboxLoading() {
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="h-7 w-40 animate-pulse rounded-md bg-zinc-200/80" />
      <div className="h-16 animate-pulse rounded-xl bg-zinc-100" />
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="h-24 animate-pulse rounded-xl bg-zinc-100" />
      ))}
    </div>
  );
}
