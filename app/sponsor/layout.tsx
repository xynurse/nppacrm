import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sponsor portal",
  robots: { index: false, follow: false },
};

export default function SponsorPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[var(--page)] text-zinc-900">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(900px_420px_at_50%_-10%,color-mix(in_srgb,var(--accent)_12%,transparent),transparent_60%)]"
      />
      <div className="relative mx-auto w-full max-w-2xl px-4 py-10 sm:py-14">
        {children}
      </div>
    </div>
  );
}
