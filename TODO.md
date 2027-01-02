# TODO

Living roadmap. See `docs/SESSION-STATE.md` for the authoritative current
state including in-progress work and known bugs.

Latest on main: sponsor self-service link (PR #27), Gmail inbox, Vitest (2026-12-25), AI settings and sponsor brief (2026-12-30). **Prod DB: 0000–0018 applied; 0019–0027 pending.** Next migration: 0028.

**Considerations (Bonsai — not scheduled):** additional intake forms · fixed automations · meeting→CRM. See AGENT-MEMORY.

## Open (ordered)

- [x] Tracked proposal links, expiry, revocation and first-click notification (local)
- [x] Fulfillment due queue and sponsor representative change requests with admin review (local)

- [x] Prod migration **0017** (event profile) — applied 2026-11-24
- [x] Prod agents tables (**0009**) — applied 2026-11-24
- [x] Sponsor self-service link — merged 2026-12-25
- [x] Prod migration **0018** `sponsor_portal_links` — applied 2026-12-25
- [ ] **(user, manual)** Vercel: add `CRON_SECRET`; tick Production on `AI_GATEWAY_API_KEY` / `AI_MODEL_ID` / `VALYU_API_KEY` / `AI_DAILY_SPEND_CAP_USD`; redeploy
- [ ] **(user, manual)** Rotate Neon owner password → update Vercel `DATABASE_URL*`
- [ ] **(user)** Browser spot-check: Generate portal link on confirmed sponsor → open `/sponsor/[token]`
- [x] Inbound email (NPB-6) — Gmail sync + review inbox, code shipped 2026-12-25
- [ ] Prod migrations **0019** (email inbox), **0020** (AI settings), **0021** (sponsor brief), **0022** (sponsor scores), **0023** (follow-ups), **0024** (custom playbooks), **0025** (proposal links), **0026** (outbound receipts), **0027** (representative requests)
- [x] AI settings, sponsor brief, brief-led Discovery, two-way outreach copy — shipped 2026-12-30
- [ ] **(user)** Upload the prospectus, then prove the AI on prod (plan step 1)
- [x] Heat map (step 5) — Admin → Sponsor research, migration 0022
- [x] Contact Finder (step 6) — public sources, review before saving
- [ ] **(user)** Admin → Email inbox → Connect, then run the script in Google
- [x] Vitest (`pnpm test:unit`) — compile, serializer, helpers, email
- [x] Unit tests for reports helpers and cell validation
- [x] `/companies` First Load 229 → 144 kB (target 160 kB)

## Shipped 2026-12-11

- [x] Sponsor self-service magic link (`/sponsor/[token]`) + drawer Generate/Regenerate/Revoke · mig **0018**

## Shipped 2026-11-24

- [x] Prod migrations **0009** (agents) + **0017** (event profile) applied via Neon MCP; recorded in drizzle journal
- [x] Reports → **Download export pack** (single zip of all event data, PR #13, `fflate`)
- [x] Playbooks from the company drawer (PR #12, 2026-11-04)

## Shipped 2026-11-13/14 — NPB-3 UX + follow-ons (PRs #18–#25)

- [x] #18 Mayo Clinic blue theme (Notion/Linear — no purple)
- [x] #19 Contacts — name opens drawer, company links, email copies
- [x] #20 Todoist-like calendar month grid + priorities
- [x] #21 Dashboard activity filters + collapse
- [x] #22 Company size / sector / sub-sector filters
- [x] #23 Tasks — click-to-assign, filters, kanban + timeline
- [x] #24 Event profile — directors, goals, metrics (migration **0017**)
- [x] #25 Home Today — collapse / multiselect / due date · AI research-notes inject · Event switcher + prospectus upload/revise · Quick update email-parse help

## Earlier shipped (keep)

- [x] Light Attio/Twenty shell (merged PR #8, 2026-11-03)
- [x] Renewal rollover — start next year from event (merged PR #9)
- [x] Mobile shell fix — bottom nav + company cards (merged PR #10)
- [x] Tier inventory + weighted forecast/pace · Fulfillment board · Duplicate merge (PR #11)
- [x] **(user, manual)** `pnpm db:migrate` for **0015 + 0016** (applied)
- [x] Playbooks from drawer (2026-11-04)
- [x] Email helpers / export pack (2026-11-13) — open in mail + mark sent; export pack CSVs

## Shipped 2026-10-20 (Chunk 1 — security)

- [x] Full repo audit (security, performance, features/UX) — findings + exact fixes in SESSION-STATE "Known bugs"
- [x] Dependency upgrades + overrides; `pnpm audit --prod` clean; audit step in CI
- [x] DB-verified role/isActive per request; 14-day session
- [x] Login throttle (`login_attempts`, migration 0014) + dummy-hash timing fix + 12-char passwords
- [x] Admin self-lockout guard; interaction edit ownership; benefits helper out of `"use server"`
- [x] Upload cap / prefix; Blob-host checks on file fields + prospectus fetch
- [x] "Viewer" → "Member" label
- [x] **(user, manual)** `pnpm db:migrate` applied **0013 + 0014** (2026-10-20)
- [x] Chunk 2 — shared status-change path + days-in-stage fix (`8cbddeb`, 2026-10-23)
- [x] Chunk 3 — mobile "More" nav + dead-code Pass 1 (`39830a3`, 2026-10-25)
- [x] Chunk 4 — transactions / data-integrity fixes (`1e5c70b`) plus task soft-delete on `cursor/chunk-4-task-soft-delete-d147` (active only after migration 0015; falls back to hard delete until then).
- [x] Chunk 5 — performance Pass 2 (merged to main 2026-11-03)
- [x] Dashboard calm UX — Today / pulse / Watch / activity; quieter chrome (merged to main 2026-11-03)

## Shipped 2026-10-06 (repo cleanup + Claude Code setup)

- [x] PR #2 (Phase 5 spreadsheet columns, custom-field filters, saved views) merged to `main`; AGENT-MEMORY conflict resolved
- [x] `.claude/settings.json` — allow routine commands, deny db:migrate / db:seed / drizzle-kit push / force-push / reading `.env*`
- [x] `SessionStart` hook installs deps on fresh clones; `pnpm build:offline` for network-less sandboxes
- [x] **(user, manual)** `pnpm db:migrate` to apply **0013** to prod (2026-10-20)
- [ ] **(user, manual)** Rotate the Neon `neondb_owner` password (exposed 2026-09-27) → update Vercel env + `.env.local`
- [ ] **(user, manual)** Set Vercel `CRON_SECRET`; delete merged branches `cursor/ui-phases-2341-896f`, `cursor/phase5-spreadsheet-75b2`, `claude/epic-archimedes-tkdh9b`

## Cleanup / optimization passes (from 2026-10-06 audit — see SESSION-STATE "Next sessions queue")

- [x] **Pass 1 — dead code (low risk) — done in Chunk 3:** delete unused `components/app/event-switcher.tsx`, `components/app/user-menu.tsx`, `components/cells/checkbox-cell.tsx`; drop deps `@dnd-kit/sortable`, `@dnd-kit/utilities`, `@types/pdf-parse`; prune ~38 unused exports (knip); wrap `listActiveEvents` in React `cache()`
- [x] **Pass 2 — performance:** drawer data split + shallow record; drop `companyNotesDoc` from lists; single-statement `bulkRemoveTag`; cron `maxDuration` + concurrency + spend cap; edge middleware. (Days-in-stage was already fixed in Chunk 2.)
- [ ] **Pass 3 — housekeeping:** trim SESSION-STATE (history → CHANGELOG); Neon dev branch for local `.env.local`; review legacy tag data and duplicate merging before considering any tag migration

## Shipped 2026-07-22 (chunk 15a — TipTap rich notes)

- [x] Shared lazy-loaded TipTap editor + zero-JS read-only renderer (`components/tiptap/`) — `81e6811`
- [x] Rich interaction bodies + task descriptions via additive `body_doc` / `description_doc` jsonb (migration 0011), plain-text mirror retained in the existing columns
- [x] Company **Notes** tab in the drawer, autosaving to the long-dormant `companies.notes_doc` (no migration needed)
- [x] `42703` guards so the deploy→migrate gap degrades to plain text instead of 500ing
  - [x] **Migration 0011 applied + verified** (2026-08-09) — already live in prod & logged in drizzle; `db:migrate` is a no-op. Serializer round-trip re-checked (12/12 pass).
- [ ] _(follow-up)_ Visually verify the editor once a login is available — never rendered in a browser this session.
- [x] Serializer round-trip tests in `tests/unit/tiptap-serialize.test.ts`

### Chunk 15b — slash commands + `@` mentions — SHIPPED 2026-08-09 (`9bf136e`)
- [x] `/` slash-command menu in the editor (existing StarterKit blocks; start-of-paragraph guard)
- [x] `@` mention extension storing `{ id, label }` + `listMentionUsers()` server action + `mention` case in `rich-text.tsx`
- [x] Plain-text mirror emits `@label` (`docToPlainText`) so mentions reach AI/CSV paths
- [x] Shared caret-positioned suggestion popup (no tippy.js); `/companies` first load unchanged (212 kB)
- [ ] _(follow-up)_ Visually verify `/` + `@` in a browser once a login is available — never rendered this session.
- [x] **Unblocks chunk 20** (notification triggers on `@` mentions)

## Shipped 2026-07-20 (UI retheme)

- [x] Retheme cyan medical-teal → **indigo** brand + slate → **zinc** neutrals (token-driven cascade) — `1229900`
- [x] New shared `LogoMark` (ascending-bars glyph) replacing the `Activity` heartbeat in sidebar + login
- [x] Near-black zinc sidebar/auth backdrop, translucent top bar, KPI hover polish, dark surfaces → zinc app-wide
- [ ] _(follow-up, not done)_ Visually verify authenticated pages (dashboard/companies/pipeline/drawer) once login is available — recolor is token-cascaded but unverified in-browser this session.
- [ ] _(optional)_ Deeper hand-polish of tables + company drawer (spacing/typography) beyond the color cascade.
- [ ] _(optional)_ Consider full `slate-*` → `zinc-*` sweep for text/borders (currently only surfaces swapped; text/border slate left as-is — visually near-identical).

## Shipped 2026-07-09 (this session)

Platform UX pass:
- [x] Inline keyword search on Companies + Contacts (`q` param, wide match incl. contacts) — `2c35b90`
- [x] Pipeline search box + open/edit company drawer in place on `/pipeline` — `93bb3d7`
- [x] Dashboard boxes drill into filtered views; fixed `is_one_of` filter crash — `c0c7608`
- [x] `/event` event profile page + "Event" nav item — `b1357b5`

Contact email history:
- [x] Contact email-history capture + archive (drawer "Previous emails") — `e353f9c`
  - [x] **Migration 0010 applied + verified** (2026-08-09) — `contact_email_history`
    table present in prod & logged in drizzle. Feature is live.

Bounced-email tracking:
- [x] `BOUNCED` tag convention + red **Bounced** badge (table / pipeline / drawer) — `cdfc16e`
- [x] Tags column + Tags filter (contains/equals/empty) on the companies table — `85abac1`
- [x] Bounced overlay bar on the dashboard pipeline funnel — `a0cca97`
- [ ] _(follow-up, not built)_ select-style tag picker in the filter UI; bulk "clear BOUNCED" action after an email is fixed.

Data-only (no commit):
- [x] Outreach batch 1 — 66 fresh prospects logged as contacted
- [x] Outreach batch 2 — 16 delivered → contacted; 24 undeliverable → BOUNCED tag + note + follow-up task
- [x] 9 more companies tagged BOUNCED (33 total carry the tag)

## Critical path: remaining setup

- [x] Rebuild from spec (chunks 1–19 complete)
- [x] Push to GitHub
- [x] Provision Neon + run migrations (0000–0009 applied)
- [x] Vercel project + env vars wired
- [x] Vercel Blob integration installed
- [x] First deploy live
- [x] Admin account created (mike@thorn.ooo)
- [x] `pnpm db:seed` run (LPD 2026 event + tiers + default views)
- [ ] **Connect Anthropic provider in Vercel AI Gateway** (unlocks AI enrichment)
- [x] `/admin/events/[id]/import` to bulk-load real Master List CSV
  - Importer extended to full Master List fidelity (commits 9776150, 2b43f88);
    converter at `scripts/excel-to-import-csv.py`; CSV generated to Desktop.
  - [ ] **Run the actual data load** — admin uploads
    `~/Desktop/NPPA_LPD_2026_master_list_import.csv` via the import UI (312 rows).
- [ ] **Custom domain** _(deferred — pending final name decision)_

## Surfaced from Master List import (deferred — "just migrate for now")

- [x] **Category as a structured field + "By category" view** — `category` /
  `subcategory` columns (optional), filterable, and a shared view that sorts
  by category. Not a visual group-header grid.
- [x] **Payment & fulfillment fields** — agreement / invoice / paid / booth /
  reps (migration 0012) and optional companies-table columns (Phase 5).
  Confirmed sponsors remains the existing status view.

## v1 chunks to rebuild (in order)

These were all built and verified before the worktree was deleted. Order is
load-bearing — chunk N depends on chunks 1..N-1.

- [x] Chunk 1 — Foundation (Next 15, TS strict, Tailwind v4, Drizzle/Neon, env validation, ESLint, CI)
- [x] Chunk 2 — Auth + admin shell + events + audit log (migration 0000)
- [x] Chunk 3 — Companies + eventCompanies + table + drawer skeleton (migration 0001)
- [x] Chunk 4 — Inline-editable cells (9 types)
- [x] Chunk 5 — Contacts + interactions + tasks + reviews (migration 0002)
- [x] Chunk 6 — Saved views + filter chips + sort (migration 0003)
- [x] Chunk 7 — Kanban + `/pipeline`
- [x] Chunk 8 — Custom fields + Vercel Blob file uploads (migration 0004)
- [x] Chunk 9 — ⌘K palette + global keyboard shortcuts (migration 0005)
- [x] Chunk 10 — Dashboard + CSV import/export + admin tiers
- [x] Chunk 11 — Audit page + soft-delete recovery + mobile polish
- [x] Chunk 12 — Playwright e2e + bundle polish (drop framer-motion)
      framer-motion was never reintroduced in the rebuild; nothing to drop.
      typedRoutes still off — every dynamic href would need a `Route` cast
      (14+ sites). Tracked under "Bundle / perf debt" below.

## v1.5 chunks to rebuild (after v1 + first deploy)

- [x] Chunk 13 — Prospectus ingest + on-demand AI enrichment (migration 0006)
      Built with AI SDK v6 + Vercel AI Gateway (model id strings) and Valyu
      web search. Needs manual `pnpm db:migrate` against prod after merge
      AND env keys (`AI_GATEWAY_API_KEY`, `VALYU_API_KEY`,
      optional `AI_DAILY_SPEND_CAP_USD=2`) before the AI features actually run.
- [x] Chunk 14 — Discovery agent (manual run, migration 0009) — Watch agent deferred to 14b
- [x] Chunk 17 — Benefits tracking (migration 0007 in this rebuild — was 0008
      in the original lost chunk plan, but ordering shifted since chunk 14
      hasn't been built yet)
      Auto-instantiates `tier.benefits` onto event_companies when a prospect
      hits `confirmed` via any of the four confirm paths (pipeline modal,
      kanban drag, inline status cell). Needs `pnpm db:migrate` after merge.
- [x] Chunk 18 — Proposal flow + cadence warnings (migration 0008 in
      this rebuild — ordering shifted from the original chunk plan)
      `markProposalSent` action sets proposal_url/sent_at/valid_until,
      flips status, bumps lastContactedAt, auto-creates 7-day follow-up
      task. Drawer header "Mark proposal sent" dialog. /companies Last
      contact cell tints amber at 14+ days, red at 30+ for active
      statuses. Needs `pnpm db:migrate` after merge.

## Post-v1 lettered chunks (new work on top of the rebuild)

- [x] **Chunk A — Medical design system** (2026-06-01)
  Dark slate sidebar, teal brand colour (`brand-600`), Inter font, refined
  typography and spacing throughout.

- [x] **UI polish phase 2** (2026-07-02)
  Elevation token system + `surface-card` utility, dark-mode class-toggle fix,
  Button loading state, input focus glow, sidebar left-indicator nav,
  inline-edit pencil affordance, kanban hover/drop states, drawer tab +
  Outreach-strategy accent, command palette polish. Plus: `older_than_n_days`
  filter op (fixes inverted Stale view → "Needs follow-up"),
  `proposalValidUntil` filterable + "Proposals expiring soon" seed view,
  `/` and `g r` shortcuts.

- [x] **Chunk B — Outreach intelligence & UX enrichment** (2026-06-01)
  Dashboard v2 (funnel chart, tier mix, hot prospects, richer KPIs), contact
  creation with company picker, task timeline view + New Task form with
  assignee, pipeline cards with last-contact age tinting, AI email draft
  action + modal in company drawer, "Discover" nav link in admin sidebar.

- [x] **Chunk 14b — Watch agent + Vercel cron**
  Watch agent monitors active prospects for signals → creates follow-up tasks.
  Shipped: `vercel.json` daily crons, `/api/cron/{discovery,watch}` routes with
  `CRON_SECRET` Bearer auth, `runWatchAgent` action, Watch row live in agents UI.

## Chunk C — Natural-language updates ("AI quick update") — ✅ DONE (2026-07-08, commit fdddf09)

Shipped: `lib/ai/nl-update.ts` (model layer), `lib/actions/nl-update.ts`
(`proposeNlUpdate` read-only + `applyNlUpdate` through existing actions),
`components/ai/nl-update-dialog.tsx` + `nl-update-box.tsx`, wired into the ⌘K
palette and dashboard. Whitelisted ops only, `confirmed` routed to the confirm
modal, unmatched companies flagged. No migration. typecheck/lint/build green.
**Still needs** the AI provider enabled with credits in Vercel prod before it
works live (gateway returns `403 byok_requires_paid_credits` until then). See
CHANGELOG for detail.

Original spec (for reference):

Type plain English in the app ("Met with Boston Scientific, they want the
Gold prospectus; Stryker no reply to 2nd email"), AI proposes structured CRM
updates, user confirms before anything is written. In-app version of the
`/sync-outreach` Claude Code skill.

- **Input surface:** new "AI update" entry in the ⌘K palette + a box on the
  dashboard. Textarea, submit → loading → proposal review.
- **Server action** (`lib/actions/ai.ts` or new `lib/actions/nl-update.ts`):
  send user text + the event's prospect list (id, company name, status) to
  Claude via the existing AI Gateway plumbing (reuse chunk 13 patterns:
  model resolution, spend cap, `generateObject`/structured output).
- **Structured output schema (Zod)** — the model may ONLY propose whitelisted
  ops per matched company: `set_status` (enum), `log_interaction` (type,
  subject, body, occurredAt), `bump_last_contacted`, `set_next_action_at`,
  `create_task` (title, dueDate, priority). Plus `unmatched: string[]` for
  company mentions it couldn't resolve. No deletes, no amount/tier writes.
- **Confirmation UI:** diff card per company with individually toggleable
  items + Apply button. Unmatched mentions shown as warnings. `confirmed`
  status proposals redirect the user to the existing confirm modal (amount +
  tier + benefits must stay atomic).
- **Apply path:** accepted items call the EXISTING server actions
  (`logInteraction`, `updateField`, task create) so audit rows, optimistic
  UI, and validation come free. New audit action `ai.nl_update_apply` for
  the batch summary.
- **Prereq:** `AI_GATEWAY_API_KEY` set in Vercel prod (dashboard → AI tab →
  connect Anthropic) or the feature 503s in production. Set `CRON_SECRET`
  while in there (crons currently 500).
- No DB migration needed.

## v1.5 — never built (still on the wishlist)

Listed in approximate decreasing-leverage order.

- ~~**Per-event branding**~~ _(removed from scope 2026-05-28)_

- [x] **Chunk 19 — Reports page**
  - Conversion funnel (cumulative ever-reached counts + stage-to-stage %)
  - Owner leaderboard (companies, confirmed $, proposed $, interactions)
  - Tier mix (confirmed count + $ per tier; target counts)
  - Revenue rollup (confirmed / proposed / expected vs goal, gap, %)
  - Cadence breakdown (ok / amber 14+d / red 30+d)
  - Average days in stage (computed from audit_log move_status entries)
  - CSV export per section + full-summary export
  - **Deferred**: PDF export. Not shipped because it would pull a heavy
    headless-Chromium / pdf-lib dep for a feature your team can get with
    "Save as PDF" in the browser. Easy to add later if needed.

- ~~**Renewal radar**~~ _(removed from scope 2026-05-28)_

- [x] **Chunk 23 — Polish**
  - AND/OR filter toggle on filter-bar (connector between chips toggles
    global op; FilterAst.op is now "and"|"or", compiler handles both)
  - Sort on column headers (click cycles: off → asc → desc → off;
    sort icons use ArrowUp/Down/UpDown; pushes ?s= URL param)
  - Column-picker per session (Columns button in toolbar, ?col= URL param,
    pinned: companyName always visible)
  - "Pending Team Review" hasPendingReview field with is_true/is_false
    operators backed by EXISTS subquery on event_reviewers
  - Deferred: drag-reorder of views/fields, Recharts pace chart upgrade

- [ ] **Chunk 22 — More custom-field types**
  - multiSelect, datetime, rating, person, relation
  - [x] Surface custom fields as TABLE COLUMNS (opt-in via the column picker)
  - [x] Custom-field filter + sort (`custom:<key>`, type-aware jsonb predicates)

- [x] **Chunk 20 — Notification center** _(PR #1, migration 0012)_
  - Bell icon in top bar
  - `notifications` table + dropdown UI
  - Triggers: `@mentions` (needs TipTap first), task assignments, status
    changes on owned companies

- [x] **Chunk 14b — Watch agent + Vercel cron wiring** _(shipped; `vercel.json` crons + `lib/agents/watch.ts`; needs `CRON_SECRET` in prod)_
  - Discovery agent shipped in chunk 14 (manual run only); the Watch agent
    schedule slot existed but the agent itself was just sketched
  - Need Vercel cron wiring (or Vercel Workflow for durable execution)
  - Watch monitors existing prospects for news / leadership / fundraising
    signals via Valyu, surfaces as enrichment suggestions

- [x] **Chunk 15a — TipTap rich notes (editor foundation)** _(2026-07-22, `81e6811`)_
  - Shipped as **additive** `body_doc`/`description_doc` jsonb + plain-text
    mirror rather than converting the text columns — see CHANGELOG for why.
  - `companies.notes_doc` wired up (it already existed since 0001).
  - Autosave on debounce for notes; Cmd+Enter submit for interaction logs.
- [x] **Chunk 15b — slash commands + `@` mentions** _(2026-08-09, `9bf136e`)_
  - `/` command menu, `@` mention extension (powers chunk 20), `#` linked records

- [x] **Chunk 16 — Calendar + Gallery views**
  - [x] `/calendar` — open tasks grouped by due month (PR #1)
  - [x] Companies gallery with filters and record drawer
  - [x] Monthly interactions and next actions in the event timezone

- [ ] **Chunk 21 — Real-time presence + Pusher**
  - Flip `REALTIME_ENABLED=true`, wire Pusher creds
  - Avatar dots on open records
  - Cell flash on remote edit
  - Lock indicator while another user is editing
  - Re-uses existing optimistic-UI plumbing — adapter pattern

## v2 — later

From the original spec's "v2 (later)" list, never chunked:

- [x] Reviewed outbound email via Resend from Proposals (local)
- [ ] IMAP sync
- [ ] Google Calendar sync
- [x] Opt-in follow-up reminders for due next actions and overdue contact (Playbooks)
- [ ] General workflow automations (when X happens, do Y)
- [ ] Public read-only share links
- [ ] Custom objects beyond the built-ins
- [ ] Two-factor auth
- [ ] Multi-conference / multi-tenant accounts (separate orgs)
- [x] Event-specific task sequences in Playbooks and the company drawer. Outbound sending remains separate.
- [ ] Custom dashboards

## Bundle / perf debt (carried over from the lost build)

- [x] Companies First Load under 160 kB. Load the Blob client on upload and keep validation and database modules off the table render path.
- [x] Enable Next.js typed routes and generate route types before typechecking.
- [x] Migrate lint to the ESLint CLI using the existing flat config.
- [x] Add Dependabot security grouping. Repository settings control activation.

## Operational

- [ ] One-time `pnpm approve-builds --all` per machine (configured in
      `package.json#pnpm.onlyBuiltDependencies` but local approval is
      per-machine)
- [ ] Decide retention for `agentRuns` and `enrichmentJobs` (currently
      indefinite — could grow if agents run daily)
- [ ] Document Anthropic + Valyu API key rotation policy
