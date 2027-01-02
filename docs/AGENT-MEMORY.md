# Agent memory — LPD Sponsor CRM

> **Token-efficient handoff.** Read this first in new chats. Do NOT re-read
> `SESSION-STATE.md` / `TODO.md` / `CHANGELOG.md` / the build prompt unless
> this file is missing the fact you need. Prefer targeted greps over full-file reads.

**Last updated:** 2026-12-30 (AI settings + sponsor brief shipped; **migs 0019–0021 pending on prod**)  
**Branch:** `main`  
**Prod:** `nppacrm.vercel.app` · Repo: `xynurse/nppacrm`

---

## What this is
Spreadsheet-first sponsorship CRM (Attio/Linear vibe) for Mayo Clinic NPPA LPD outreach.  
Stack: Next 15 · Neon · Drizzle · Auth.js · Tailwind/shadcn · TanStack Table · TipTap · pnpm.

## Design decisions (don't re-debate)
- Brand: **Mayo Clinic blue on zinc** (`#0057b8`), Plus Jakarta Sans — Notion/Linear look. **No purple** (Deferred = stone).
- **Light-only UI** (Attio/Twenty) — no dark theme, no black sidebar. Forced `light` in ThemeProvider.
- Rich text: additive `*_doc` jsonb + plain-text mirror (not convert columns).
- BOUNCED / DEFERRED = **tags**, not pipeline statuses.
- Mutations → Server Actions + `auditLog`. Soft deletes via `deletedAt`.
- Commit policy: **Claude Code is primary** — commit + push `main` after green build. Merge any `cursor/*` / `claude/*` before session end.
- Home IA: Today → money pulse → Watch → thin activity (funnel/tier on Reports).
- Calendar: month grid + list; priority via CSS vars (`--priority-*`); `date-fns` only.
- **Never** `db:migrate` / `db:seed` against prod from an agent (`.env.local` → prod Neon).
- Sponsor portal = **tokenized magic link** only (no multi-tenant auth). Eligible: `committed` | `confirmed`. Create/regenerate/revoke is admin-only.

## Shipped recently
**2026-12-30:** AI settings (`/admin/ai`), metered AI wrapper `lib/ai/run.ts` (use it for every model call), sponsor brief on `/event`, brief-led Discovery, two-way outreach copy, fix for refreshes that never finished (`transition-nudge.tsx`). Migrations **0020** and **0021** still need a manual `pnpm db:migrate`. Plan: `docs/ai-sponsor-research-plan.md`.

**2026-12-25:** Gmail inbox (`/admin/inbox`, `lib/email/*`, `app/api/email/ingest`) via per-admin Apps Script, private queue until logged · Vitest `pnpm test:unit` · OR-filter scoping fix · cron middleware fix. Migration **0019** still needs a manual `pnpm db:migrate`.

**2026-12-11:** Sponsor self-service link — public `/sponsor/[token]` shows docs (prospectus + proposal URL), invoice/agreement/paid status, booth/reps. CRM: Generate / Regenerate / Revoke from company drawer Fulfillment. Migration **0018** `sponsor_portal_links` — applied to prod 2026-12-25.

**2026-11-24:** PR #13 zip export pack on Reports (`lib/actions/export-pack.ts`, `fflate`) merged · prod migrations 0009 + 0017 applied via Neon MCP.

**NPB-3 UX + follow-ons (2026-11-13/14, PRs #18–#25 on `main`):**
- #18 Mayo blue · #19 contacts · #20 calendar · #21 dashboard · #22 size/sector · #23 tasks · #24 event profile (mig **0017**) · #25 Today / Enrich / prospectus / Quick update.

**Also:** Email helpers + export (#14) · forecast/fulfillment/dupes (#11) · mobile (#10) · rollover (#9) · light Attio (#8).

**Prod DB:** **0000–0018 applied** (0018 on 2026-12-25). **0019–0021 pending.** 0022 sponsor scores, 0023 follow-ups and 0024 custom playbooks local only. Local migrations 0025–0027 add proposal tracking, outbound receipts and sponsor representative requests. Next migration is 0028. Neon `nppacrm` = `young-cell-40419191`.

## Deferred / not built
- Pusher presence · Stripe / e-sign / time tracking / Gantt.
- Cloud Agent has **no `SEED_ADMIN_*`** — cannot signed-in browser smoke against prod.

## High-traffic paths
| Area | Path |
|---|---|
| Tokens / look | `app/globals.css`, `app/layout.tsx` |
| Shell | `components/app/{sidebar,top-bar,page-title,notification-bell}.tsx` |
| Home | `app/(app)/page.tsx` · `components/dashboard/{today-tasks,recent-activity}.tsx` |
| Table / drawer | `components/companies/{companies-table,company-drawer,sponsor-portal-link}.tsx` |
| Sponsor portal | `app/sponsor/[token]/` · `lib/db/queries/sponsor-portal.ts` · `lib/actions/sponsor-portal.ts` |
| Tasks / calendar | `components/tasks/*` · `app/(app)/calendar/` |
| Event | `app/(app)/event/page.tsx` · `components/event/*` · prospectus admin |
| AI | `lib/ai/{models,run,gateway,spend,event-context}.ts` · `lib/actions/{ai-settings,event-briefs}.ts` |
| Schema | `lib/db/schema/` · `lib/db/migrations/` |

## How to work in new chats
1. Read **this file only** to start.
2. For one feature: ≤3 related files via Grep/Glob.
3. One chunk per session; plan if >2–3 files.
4. After ship: update Last updated / Shipped / Deferred here, then SESSION-STATE / TODO / CHANGELOG + push.
5. Green build in cloud: `pnpm typecheck && pnpm lint && pnpm test:unit && pnpm build:offline`.

## User preference on roadmap order
When optimizing use/UI: **Phase 2 (look) → 3 (features) → 4 (ambition) → 1 (daily unlock)**.
