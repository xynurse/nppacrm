# Changelog

## Active build (committed to main)

### Proposal tracking and sponsor handoff (local)

- Admins can generate, replace and revoke private HTTPS proposal links under /proposals. Copy the link before leaving. The database stores its hash. Expiry includes the final day in the event time zone. A landing page visit does not count. Open proposal records a click and the first click triggers an owner notification. Direct document links bypass tracking and remain subject to the document host's permissions.
- Compose email uses saved company contacts. Optional direct sending requires RESEND_API_KEY and OUTREACH_FROM with a verified sender. Test locally with a simulated provider. If a receipt is uncertain, check provider records before retrying. Provider acceptance logs email activity. Mark proposal sent separately to update the pipeline and schedule the seven-day follow-up.
- Fulfillment lists sponsor deliverables by deadline and accepts admin decisions on representative updates submitted from the sponsor portal. One pending request is allowed per link. Stale reviews require a refresh.

### Custom outreach playbooks (local)
- Admins can create, edit and archive playbooks for each event, or copy a built-in template. Migration 0024 stores the custom definitions.
- Select a company by name and preview dates in the event timezone. Each run creates up to 20 tasks for the signed-in user. Editing a template leaves existing tasks alone.
- The company drawer lists custom playbooks alongside the built-ins. The 24-hour repeat check uses the playbook ID so a rename cannot bypass it.
- Undo keeps completed tasks and limits removal to open playbook tasks created by the current user for that prospect.

### Follow-up automation (local)
- Admins can preview eligible companies in Playbooks, run once, or enable a daily check per event. Choose 7, 14 or 30 calendar days since last contact. A later next action takes precedence.
- Tasks inherit priority and active ownership, with an event-local due date of today. Closed prospects, deferred or bounced companies, open tasks, ended events and missing dates are excluded.
- Migration 0023 stores rules and claims. One database statement claims each trigger, creates its task and records the audit entry. Pausing leaves existing tasks in place. A completed or deleted reminder stays suppressed until a new trigger.
- The daily endpoint requires CRON_SECRET and runs at 13:00 UTC. All schedules start disabled.

### Sponsor research and company views (local)
- Admin → Sponsor research ranks reviewed scores for the active event. Migration 0022 adds one scorecard per event company. Manual scoring needs no AI credentials.
- AI scoring and Contact Finder use the approved event brief and separate metered model settings. Contact Finder searches public sources by role and checks quoted names and titles against the returned snippets. Admins review each suggestion. Source URLs and quotes are recorded in the audit log on approval.
- Companies → Gallery view preserves filters and opens the same company drawer. Calendar → Next actions and Interactions show event-local dates with links to companies.

### Sponsor brief, brief-led Discovery, two-way outreach copy _(2026-12-30)_
- **Sponsor brief** on the Event page. "Analyze event" drafts it from the prospectus, goals and tiers; an admin edits and approves it. Only the approved version is used elsewhere, and replaced versions stay in the audit log. Migration **0021** (`event_briefs`) is **not applied to prod yet**.
- **Discovery** runs the approved brief's searches and respects its exclusions. It no longer repeats companies it already suggested, including dismissed ones, and drops source links that weren't in the search results.
- **Research and email drafts** use the event goals, tiers, brief and contact's role, and make the case for the sponsor, the attendees and the event.
- Research results and reviewed suggestions update in the drawer without reopening it.
- **Fixed pages not updating after a save.** A React bug in Next 15.5 left about half of refreshes on Event, Companies, Tasks and Dashboard unfinished. `components/app/transition-nudge.tsx` works around it.

### AI settings _(2026-12-30)_
- **Admin → AI settings** (`/admin/ai`): model per feature, on/off switch, backup model, daily cap, a Test button and usage by feature, model and day. Migration **0020** (`ai_settings`, `ai_usage`) is **not applied to prod yet**; AI features use their defaults until then.
- All AI calls go through `lib/ai/run.ts`, which checks the key, switch and cap, then records tokens and cost. Email drafts used to skip the cap and record no cost.
- Corrected model prices and ids. The default Claude id used a dash where AI Gateway expects a dot.
- Watch reports a failure when every company fails instead of showing a successful run with no results.
- Working plan for the AI sponsor research features: `docs/ai-sponsor-research-plan.md`.

### Companies performance and verification (local)

- Companies First Load JS fell from 229 to 144 kB in the offline production build. The table renders native rows and limits bulk actions to visible results. The file upload client loads on demand.
- Added report and cell validation tests. Fixed Escape with focus in the command palette and excluded closed shortcuts from keyboard navigation.
- Enabled typed routes, migrated lint to the ESLint CLI and configured Dependabot security grouping.
- Passed 46 unit tests and 9 Chromium tests with synthetic data. Verified SQL migrations 0000–0019 locally and opened a generated sponsor link as a guest. Production checks remain pending.

### Gmail inbox, unit tests, two bug fixes _(2026-12-25)_
- **Email inbox (NPB-6)** at Admin → Email inbox. An admin connects their own Gmail with a generated Google Apps Script (read-only scope, no OAuth app, no new runtime dependency). Every 15 minutes it asks the CRM for contact addresses on active events and pushes only matching messages to `POST /api/email/ingest`; the server re-checks each address exactly. Emails wait in a queue only the mailbox owner can see: Log (copies to the company timeline), Log + suggest updates (opens Quick update), or Dismiss (erases the stored text). Migration **0019** (`email_connections`, `inbox_emails`) — **not applied to prod yet**; the page says so until it is.
- **Vitest** added: `pnpm test:unit`, runs in CI. Covers filter compile, TipTap serializer, CSV/dates/mailto, email matching, and the generated Apps Script.
- **Fixed:** OR filters on Companies were not parenthesized, so they could return rows from other events and soft-deleted rows.
- **Fixed:** middleware redirected `/api/cron/*` to `/login`, so Discovery and Watch crons never ran. They still need `CRON_SECRET` in Vercel.

### Sponsor self-service link _(built 2026-12-11, shipped 2026-12-25, PR #27)_
Confirmed/committed sponsors get a tokenized portal at `/sponsor/[token]` (no CRM login): event + tier/amount, agreement/invoice/paid status, booth/reps, prospectus + proposal docs. Staff mint/revoke from the company drawer Fulfillment section. Tokens stored as SHA-256 only. Migration **0018** `sponsor_portal_links` — applied to prod 2026-12-25. Hardened before release: link management is admin-only, regenerate swaps links in one transaction with its audit rows, the drawer shows an error instead of loading forever, the last-opened stamp uses `after()`, and proposal links must be http(s).

### Export pack zip on Reports _(2026-11-24, merged PR #13)_
Reports → **Download export pack** builds one `.zip` for the active event: `sponsors.csv`, `contacts.csv`, `pipeline-history.csv` (from `eventCompany.move_status` audit rows), `interactions.csv`, `tasks.csv`, `fulfillment.csv`, every report CSV under `reports/`, and a `README.txt` with row counts. UTF-8 BOM for Excel, formula-guarded via `escapeCsv`, audited as `event.export_pack`. Adds `fflate`. Complements the 3-CSV current-view pack in the Companies Export menu (PR #14). No migration.

### Prod database caught up _(2026-11-24)_
Applied migrations **0009** (agents: `agent_schedules`, `agent_runs`, `company_suggestions`) and **0017** (event profile columns) to production in one transaction via the Neon MCP at the user's request; both recorded in `drizzle.__drizzle_migrations`. Prod schema matches `main` (0000–0017).

### Today tasks, research inject, prospectus/event, email-parse help _(2026-11-13, PR #25)_
Home **Today** is interactive: collapse (persisted), multi-select with bulk complete / set due date, per-row complete + date edit. Company AI Enrich accepts optional **research notes** (`userContext`) for that run only. Event page surfaces an event switcher (when multiple events) and admin Upload/Revise prospectus with current filename. Quick update adds expandable **How email parsing works** (paste → Parse → review; IMAP still deferred). No migration.

### Event profile details _(2026-11-13, PR #24)_
Event page gains course directors, goals, and metrics targets (editable for admins). Migration **0017** `event_profile_details` — apply manually in prod (`pnpm db:migrate`).

### Tasks assign / kanban / timeline _(2026-11-13, PR #23)_
Tasks page: click-to-assign, richer filters, kanban board and timeline views with due-date moves via existing `updateTask`.

### Company taxonomy filters _(2026-11-13, PR #22)_
Companies list filters by size, sector, and sub-sector facets for the active event.

### Dashboard activity filters + collapse _(2026-11-13, PR #21)_
Recent activity on Home is collapsible and filterable by category / subcategory / date range.

### Todoist-like calendar _(2026-11-13, PR #20)_
Calendar month grid + list with priority styling via CSS vars (`--priority-*`); `date-fns` only (no new calendar dependency).

### Contacts row actions _(2026-11-13, PR #19)_
Contacts directory: name opens the contact drawer, company links through, email copies to clipboard. (GitHub may show the PR `CLOSED` after rebase; commit is on `main`.)

### Mayo blue / Notion-Linear theme _(2026-11-13, PR #18)_
Brand accent swapped indigo → Mayo Clinic–inspired blue (`#0057b8`) via
`--color-brand-*` / `--accent` in `app/globals.css` (components already use
`brand-*` / `--accent`). Deferred badge stone instead of violet; meeting
activity icon teal instead of purple. Light Attio/Twenty surfaces unchanged — **no purple**.

### Email helpers + export pack _(2026-11-13, PR #14)_
AI draft dialog now shows the primary contact To:, **Open in mail** (mailto with subject/body; long bodies copy to clipboard), and **Mark sent** (logs an email interaction and advances `prospect` → `contacted`). Companies toolbar Export is a menu: existing Prospects CSV plus **Export pack** (prospects + contacts + interactions CSVs for the current filtered view). No migration; no new dependencies.

### Playbooks from the company drawer _(2026-11-04)_
“Run playbook” button in the company drawer header: pick First outreach / Bounce recovery / Proposal close and its tasks are created on that prospect with due dates counted from today in the event timezone. One atomic batch (tasks + `playbook.run` + `task.create` audit rows). The same playbook is refused on the same company within 24 h. Inline Undo soft-deletes the tasks just created. Playbook definitions moved to `lib/playbooks.ts`; `/playbooks` uses the same server action. No migration.

### Forecast, fulfillment board, duplicate merge _(2026-11-03, merged PR #11)_
Reports add a weighted pipeline forecast (status weights from the original spec), fundraising pace vs the event window, and tier inventory (sold / capacity / remaining; capacity set on Admin → Tiers). New `/fulfillment` page for confirmed sponsors with one-click agreement/invoice/paid toggles plus booth/reps. Admin `/admin/duplicates` finds companies with the same normalized name and merges contacts, tags, and event rows into a survivor. Migration **0016** adds `sponsorship_tiers.inventory_limit`.

### Mobile shell fix _(2026-11-03, merged PR #10)_
Bottom nav lived as a horizontal flex sibling of main content, so phones got crushed side-by-side chrome instead of a bottom tab bar. Shell is column on small screens (`h-dvh`, nav inside the content column), with `viewport-fit=cover`. Companies use a tappable card list below `lg` (spreadsheet table stays desktop). Company drawer is full-screen on phone. Density toggle and More sheet cleaned up for light/mobile.

### Renewal rollover _("start next year from…", 2026-11-03, merged PR #9)_
From an event’s admin page, admins can create the next conference year in one step. Copies sponsorship tiers (with remapped IDs), custom field definitions, and reviewers. Selected companies carry over: confirmed and past sponsors become `past_sponsor` renewal targets (prior confirmed amount becomes the proposed ask); open pipeline resets to `prospect`; declined is opt-in. Year-specific data (tasks, interactions, proposals, fulfillment, benefits) is left on the source event. Optional archive of the source. Audited as `event.rollover`. No migration.

### Light Attio/Twenty shell _(2026-11-03, merged to main as `9207604`, PR #8)_
Drops the black sidebar and dark theme. Shell, login, and theme provider are light-only (Attio/Twenty). Theme toggle and ⌘K theme action removed. Bonsai CRM ideas logged as considerations; build plan unchanged.

### Dashboard calm UX _(2026-11-03, merged to main)_
Home page restructured so work comes first: greeting + Today tasks, a three-number money pulse with an inline goal bar, Hot/Stalled watch lists, and a thin activity feed. Removed the duplicate task card, funnel, tier mix, and four-KPI card strip from the dashboard (pipeline depth stays on Reports). AI quick update is quieter. Status badges drop inset rings; shell padding and zinc neutrals tighten the companies/pipeline headers.

### Chunk 5 — performance Pass 2 _(2026-11-03, merged to main)_
Opening a company no longer re-fetches the whole companies/pipeline table: drawer data loads through a server action, and `?record=` updates with shallow history. List queries no longer select TipTap `notes_doc`. `/companies` runs event-scoped fetches in parallel. The ⌘K palette, drawer tabs, cell editors, and drawer shell are lazy-loaded. Middleware uses an edge-only Auth.js config (~85 kB). Cron routes set `maxDuration`, run with bounded concurrency, enforce the AI spend cap (now including agent runs and NL proposes), and mark stale `running` agent rows failed. Bulk tag remove is one `array_remove` update. Agents spend-cap check fixed to read `.ok`.

### Chunk 4 — integrity _(2026-10-31, `1e5c70b` on `cursor/chunk-4-integrity-d147`)_
Writes that could leave a half-finished row now commit together: quick-add (company + prospect + audit), prospectus replace, proposal fields + the 7-day follow-up task + audit, status changes and their audit rows, cell edits, and custom-field edits. CSV import inserts companies, contacts, and prospects in one batch instead of up to four round trips per row. Custom fields merge a single key in SQL, so two people editing different keys no longer wipe each other. Impossible dates such as 2026-13-45 are rejected, and a bad date filter is ignored instead of crashing the query. CSV export prefixes a quote on formula-like cells and leaves real numbers alone. Calendar overdue and the proposal follow-up use the event timezone, and date-only cells are stored at noon UTC so they do not show as the previous day in US timezones. Migration 0015 adds `tasks.deleted_at`. The follow-up branch soft-deletes tasks (snapshot in the audit, hidden from lists, Restore on the audit row) once that column exists, and keeps today's hard delete until the migration is applied.

### Chunk 3 — mobile "More" nav + dead-code pass 1 _(2026-10-25, `39830a3`; deps `94a009b`)_
On phones the bottom bar is now Home, Companies, Pipeline, Tasks and More. More opens an accessible bottom sheet with Contacts, Event, Calendar, Playbooks, Reports, admin links, the event switcher and sign out, none of which were reachable below the desktop breakpoint before. Navigation is defined once in `components/app/nav-config.ts` for both the sidebar and mobile, and the sidebar now shows "Member" instead of "viewer". Removed two dead components, three unused dependencies, about a dozen unused helpers and the unvalidated `setDefaultView` action; `listActiveEvents` now runs once per request. Follow-up: zod 4.6.7 and undici ≥ 6.29.1 for newly published high advisories.

### Chunk 2 — one status-change path + correct days-in-stage _(2026-10-23, `8cbddeb`)_
All six ways of changing a prospect's status (kanban, confirm dialog, proposal sent, table/drawer cell, bulk, AI quick update) now share `lib/pipeline/change-status.ts`: it ignores deleted prospects, requires amount + tier for Confirmed, records a per-prospect status change with its source, notifies the owner and creates benefits. Picking Confirmed in the table or drawer opens the same amount/tier dialog as the kanban, and bulk status reports how many were updated or skipped. Confirming checks that the tier belongs to the event. Days-in-stage is now one event-scoped query that uses the newest move into the current status (it previously used the oldest move and scanned every event), and still counts history recorded the old ways.

### Chunk 1 — dependency security + auth hardening _(2026-10-20, `7e48a0f`)_
Cleared every production dependency advisory (was 5 critical / 17 high, including an unauthenticated RCE in Next.js image optimization): Next 15.5.27, next-auth beta.32, `@auth/core` 0.41.3, TipTap 3.31, plus `pnpm-workspace.yaml` overrides for transitive packages; CI now fails on new high/critical advisories. Role and active status are re-read from the database on every request, so deactivating or demoting a user takes effect immediately. Sign-in is throttled (5 failures per email / 20 per IP in 15 minutes, new `login_attempts` table — migration 0014), unknown emails take the same time as known ones, and new passwords need 12+ characters. Admins can't lock themselves out, interactions can only be edited by their author or an admin, and the benefits helper is no longer browser-callable. Uploads are capped at 50 MB under a `crm/` prefix, and file fields / prospectus fetches only accept this app's Blob store. The "Viewer" role is labelled "Member".

### Claude Code project config _(2026-10-06, `5f811f3`)_
`.claude/settings.json` pre-approves routine commands (install, typecheck, lint, build, commit, push to main) and denies migrations, seeding, `drizzle-kit push`, force-pushes and reading `.env*` — local env points at the production database, so the "migrations are manual" rule is now enforced, not just written down. A `SessionStart` hook installs dependencies on fresh clones. New `pnpm build:offline` stubs Google Fonts and env so sandboxes without network can verify a build.

### Phase 5 — spreadsheet columns _(2026-09-26, merged to main 2026-10-06 as `d39ea08`)_
Companies can show category, subcategory, fulfillment (agreement, invoice, paid, booth, reps), and event custom fields as optional table columns. Custom fields filter and sort as `custom:<key>`. Shared views Unassigned, Bounced, and By category are seeded; migration 0013 rewrites the inverted “Stale” view. Saved views store the visible column set.

### PR #1 merged — Phases 2→3→4→1 _(2026-09-26, `8d64103` on main)_
Visual polish, notifications, fulfillment and category fields, calendar, playbooks, and the dashboard Today queue. CI no longer double-pins pnpm, and the build job supplies a non-connecting database URL so route collection succeeds.

### Chunk 15b — TipTap slash commands + `@` mentions _(2026-08-09, commit `9bf136e`)_
The two interactive extensions on top of the 15a editor foundation, both driven
by TipTap's Suggestion plugin and rendered through **one shared caret-positioned
popup** — no `tippy.js`, positioned via `view.coordsAtPos`, so no extra runtime
dep and nothing added to the initial bundle.

- **New deps:** `@tiptap/extension-mention` + `@tiptap/suggestion` (v3.29,
  matching the existing TipTap v3).
- **`components/tiptap/suggestion-popup.tsx`** — shared keyboard-navigable list
  (↑/↓/Enter/Esc), styled like the ⌘K palette, plus a lifecycle bridge that
  mounts a React root at the caret and maps raw suggestion items to rows. Reused
  by both extensions.
- **`components/tiptap/slash-command.ts`** — `/` menu inserting **existing**
  StarterKit blocks (Heading 1–3, bullet/numbered list, quote, code block,
  divider), so the read-only renderer needed no new block cases. Fires only at
  the start of a paragraph, so a stray `/` mid-word (URLs, "and/or") is ignored.
- **`components/tiptap/mention.ts`** — `@` mentions storing `{ id, label }`
  where `id` is the user id (Chunk 20 resolves notifications from it, so it must
  survive a name change). Users are fetched once and filtered client-side.
- **`lib/actions/mentions.ts`** — `listMentionUsers()` server action (active
  users, read-only, no audit).
- **Read + mirror paths:** `rich-text.tsx` gains a `mention` case (styled
  `@Name` chip — the renderer previously fell through to bare text); `docToPlainText`
  emits `@label` so mentions survive into the plain-text mirror that AI prompts
  and CSV export read.
- **No migration** — mention nodes live inside the existing `*_doc` jsonb.
- typecheck + lint + build green; serializer round-trip re-verified. `/companies`
  first load **unchanged at 212 kB** (extensions stayed in the dynamic chunk).
  **Not yet browser-verified** — the editor is behind auth and no login was
  available this session.

### Chunk 15a — TipTap rich notes (editor foundation) _(2026-07-22, commit `81e6811`)_
Rich text for interaction bodies, task descriptions, and long-form company
notes, behind one shared lazy-loaded TipTap editor.

**Storage — additive, not a conversion.** The original chunk-15 sketch called
for changing `interactions.body` and `tasks.description` from `text` to `jsonb`.
Shipped instead: new `body_doc` / `description_doc` **jsonb** columns
(migration **0011**) holding the rich document, with the existing text columns
kept as a **server-derived plain-text mirror**. Rationale: five callers write
those columns as plain strings (AI quick-update, watch agent, proposal flow,
plus the `/sync-outreach` skill and the throwaway batch scripts run against
prod), and AI prompts + CSV export read them. The mirror leaves all of that
untouched, avoids rewriting 65+ existing prod interactions, and makes the whole
feature revertible by dropping one column.

- **`lib/tiptap/types.ts` + `serialize.ts`** — DOM-free doc ↔ plain-text
  conversion shared by client and server, zod validation (`richDocSchema`,
  200 kB cap), and a link-protocol allowlist. `plainTextToDoc` maps single
  newlines to **hard breaks** (not new paragraphs) so lifting a legacy row into
  the editor and saving it back leaves the mirror byte-identical — the naive
  mapping silently double-spaced every legacy body on first edit.
- **`components/tiptap/`** — `rich-editor.tsx` (StarterKit + placeholder,
  formatting toolbar, Cmd+Enter submit), `autosave-rich-editor.tsx` (debounced
  save with in-flight coalescing, for notes), `rich-text.tsx` (plain recursive
  read-only renderer — reading costs **no client JS**), and `rich-editor-lazy.tsx`.
- **Bundle** — the editor is behind `next/dynamic`, so `/companies` went
  204 → **212 kB** rather than absorbing the ~90 kB ProseMirror runtime.
- **Company Notes tab** in the drawer, autosaving to `companies.notes_doc` —
  which has existed unused since migration 0001, so this needed **no migration**.
  Notes live on the company, so they persist across events.
- **Deploy→migrate gap** — reads and writes guard on Postgres `42703`
  (new `lib/db/errors.ts`), degrading to plain text instead of 500ing. Mirrors
  the existing `42P01` guard from contact email history. A task or interaction
  logged before 0011 keeps its content and loses only formatting.
- Task rows now render their description; it moved out of the row `<button>`
  because descriptions can contain links.
- typecheck + lint + build all green. **Not visually verified** — the editor is
  behind auth and no login was available this session.

**Deferred to chunk 15b:** `/` slash commands and `@` mentions (the actual
prerequisite for chunk 20's notification triggers).

### UI retheme — indigo/zinc "modern SaaS" identity _(2026-07-20, commit `1229900`)_
Re-skinned the app away from the clinical medical-teal/heartbeat look toward a
restrained indigo-on-zinc palette (Linear/Vercel lineage). Token-driven, so the
recolor cascaded app-wide with no logic changes. Functional status colors
(pipeline stages, Bounced red, Deferred violet) were deliberately left intact.
- **`app/globals.css`** — `--color-brand-*` swapped cyan → **indigo**
  (`#6366f1`/`#4f46e5`); semantic neutral tokens shifted **slate → zinc**
  (near-black `--page` `#09090b` in dark); text selection teal → soft indigo;
  shadow tiers retuned crisper/flatter; "Medical/Clinical" comments rewritten.
- **New `components/app/logo-mark.tsx`** — shared brand mark: an
  ascending-pipeline glyph on an indigo gradient tile, replacing the `Activity`
  heartbeat icon in **both** the sidebar and the login screen.
- **Shell** — sidebar → near-black zinc rail with softer hairlines; auth
  backdrop → `zinc-950`; top bar gains a translucent blur; `Input`/`Button`
  neutral variants slate → zinc.
- **Dashboard** — KPI cards get a raised-shadow hover (replacing an opacity
  fade) and refined semibold tabular numerals.
- **App-wide** — dark card/muted surface backgrounds (`bg-slate-900/950/800`)
  swapped to zinc across 64 files so surfaces sit cleanly on the zinc page
  (pure color substitution).
- typecheck + lint + build all green. Not visually verified on authenticated
  pages this session (no login creds + a dev-only `AUTH_URL`→`:3000` redirect);
  the login screen was verified live and the rest shares the same tokens.

### Mayo Clinic NPPA LPD 2026 outreach batch _(2026-07-13, data-only, no code change)_
Applied via `/sync-outreach` against prod (65 companies, all matched exactly):
- **24 emails sent** → `email` interaction, status `prospect→contacted`, first +
  last contacted stamped 2026-07-13.
- **7 bounced** → bounce `email` interaction + existing **`BOUNCED` tag**;
  status and last-contact left untouched (a bounce isn't a real contact).
- **34 deferred** → `note` interaction + **new `DEFERRED` tag** on `tagsCache`;
  status left at `prospect`.
- **New `DEFERRED` tag convention** — a workflow flag for prospects intentionally
  held this batch, modeled as a tag (not a `prospect_status` enum value) so it
  overlays the pipeline without a migration and keeps them in the funnel count.
  Filterable via `tags contains DEFERRED`.

### Deferred-prospect UI _(2026-07-13, code commit)_
Visual parity with the Bounced suite, mirroring that pattern file-for-file.
- **Violet "Deferred" badge** (`DeferredBadge` + `hasDeferredTag` in
  `status-badge.tsx`, `Clock` icon) shown wherever a company appears — companies
  table name cell, kanban cards, and the drawer header — when it carries the
  `DEFERRED` tag. Rendered as its own violet pill in the Tags column too.
- **Dashboard pipeline funnel** gains a violet "Deferred" overlay bar (below the
  Bounced bar, shown only when > 0) linking to the filtered list;
  `getDashboardMetrics` now also returns `deferredCount`.
- Violet was chosen because it's unused by any status hue, so Deferred stays
  visually distinct from both the red Bounced badge and every stage pill.

### Bounced-email tracking _(2026-07-09, commits cdfc16e · 85abac1 · a0cca97)_
End-to-end handling of outreach that comes back undeliverable, built on a
`BOUNCED` tag (lives in `eventCompanies.tagsCache`; `tags` row + `companyTags`
link created too). Applied to 33 companies so far via the `/sync-outreach`
flow (data-only).
- **Red "Bounced" badge** (`BouncedBadge` + `hasBouncedTag` in
  `status-badge.tsx`) shown wherever a company appears — companies table name
  cell, pipeline cards, and the drawer header — when it carries the tag.
- **Tags column** on the companies table (toggleable, on by default) renders
  `tagsCache` as pills (BOUNCED in red, others neutral).
- **Tags filter** field — `contains` / `equals` / `is empty` / `is not empty`,
  compiled against the `tagsCache` array (`unnest`, case-insensitive) in
  `compile.ts`. "tags contains BOUNCED" → exactly the bounced companies.
- **Dashboard pipeline funnel** gains a red "Bounced" overlay bar (below the
  status bars, divider-separated, shown only when > 0) linking to the filtered
  list; `getDashboardMetrics` now returns `bouncedCount`.
- Undeliverable outreach also logs an `email` interaction marked UNDELIVERABLE
  and (for the first bounce batch) a "Replace undeliverable email" follow-up
  task. Bounces never advance status or bump last-contact — a bounce isn't a
  real contact.

### Contact email history — capture + archive old emails _(2026-07-09, commit e353f9c)_
- When a contact's email is changed or cleared, the **previous** address is now
  retained instead of being silently overwritten. New `contact_email_history`
  table (**migration 0010 — apply manually**) stores the old email, who changed
  it, and when. `contacts.email` remains the single current address.
- `updateContact` archives the old email on any real change (case/whitespace-
  insensitive compare, matching the citext column); the archive insert is
  best-effort so it can never block saving the contact.
- The company drawer's Contacts tab shows a struck-through "Previous email(s)"
  list under each contact, with when it was archived and by whom
  (`listEmailHistoryForCompany`, wired into both `/companies` and `/pipeline`
  drawers).
- Both the read and write **degrade gracefully** (empty list / skip archive) if
  the migration isn't applied yet, guarded on Postgres error `42P01` — verified
  against prod — so deploying ahead of the manual migration is safe.
- Scope was intentionally minimal: no multi-email model, no one-click restore
  (per the chosen scope); those can be added later.

### Platform UX pass — search + drill-downs + event page _(2026-07-09)_
Four self-contained UX chunks (commits `2c35b90`, `93bb3d7`, `c0c7608`,
`b1357b5`). All typecheck + lint + build green; DB-touching logic verified
with throwaway read-only scripts against prod.

- **Inline keyword search on Companies & Contacts.** New debounced
  `components/ui/search-input.tsx` drives a `q` URL param; server components
  re-query, so results update as you type (no client filtering) and coexist
  with saved views/filters. `listEventCompanies` matches `q` wide — company
  name/website/industry/HQ/description, company + event tags, outreach/notes
  fields, and the company's contacts (name/email/title) via an EXISTS
  subquery; multi-term is AND-of-terms, OR-of-fields, with LIKE wildcards
  escaped. `listContactsForEvent` matches name/email/title/phone/company.
- **Pipeline search + edit-in-place.** Client-side filter box on the kanban
  (company/owner/tier/tag). The company drawer now opens on `/pipeline`
  itself (cards link to `/pipeline?record=`; `CompanyDrawer` gained a
  `closeHref` prop). Board state syncs to server refreshes so drawer edits
  and drag persistence reflect immediately.
- **Clickable dashboard boxes.** The static KPI cards and section headers now
  drill into the matching view (confirmed list, /pipeline, stalled filter,
  per-status funnel, /reports, hot-prospects filter, task drawers). The old
  funnel/stalled links used params the companies page never read and silently
  did nothing — replaced with real `f`-param filters (counts verified against
  the dashboard's own numbers).
- **Event profile page.** New `/event` route + "Event" sidebar item. Shows
  event metadata + countdown, fundraising target vs goal, prospects-by-stage,
  sponsorship tiers & targets, team leaderboard, outreach cadence health,
  average days-in-stage, and the reviewer roster — all from existing report
  queries.
- **Bug fix (`lib/views/compile.ts`):** the `is_one_of` filter operator
  compiled to `col = ANY((a,b,c))`, which Postgres parses as a row
  constructor and rejects ("op ANY/ALL (array) requires array on right
  side"). Now compiles to `col IN (...)`. This also fixes the existing
  companies filter UI, which crashed whenever a user picked "is any of".

### Chunk C — Natural-language "AI quick update" _(2026-07-08, commit fdddf09)_
- In-app version of the `/sync-outreach` Claude Code skill. Paste a plain-English
  outreach recap; Claude proposes whitelisted, structured CRM updates per matched
  company; the user reviews individually-toggleable diff cards; accepted items are
  written through the **existing** server actions so audit rows, validation, and
  cache revalidation all come for free. Nothing is written until Apply.
- `lib/ai/nl-update.ts` — model layer (Zod proposal schema + `runNlUpdate`),
  mirroring `lib/ai/gateway.ts`. Whitelisted ops only: `set_status`,
  `log_interaction`, `bump_last_contacted`, `set_next_action_at`, `create_task`.
  Never deletes, never writes amount/tier; unknown company mentions go to
  `unmatched` instead of being guessed. Uses `AI_MODEL_ID` (currently Opus 4.7).
- `lib/actions/nl-update.ts` — `proposeNlUpdate` (read-only: AI-config gate +
  daily spend-cap pre-flight, loads the active event's prospects, drops
  hallucinated ids, audit `ai.nl_update_propose`) and `applyNlUpdate`
  (re-validates the whitelist server-side, dispatches to
  `moveEventCompanyStatus` / `logInteraction` / `updateField` / `createTask`,
  batch audit `ai.nl_update_apply`). `confirmed` is skipped and routed to the
  pipeline confirm modal so amount + tier + benefits stay atomic.
- `components/ai/nl-update-dialog.tsx` — input → loading → toggleable review
  cards + unmatched warnings → apply → per-company summary.
- `components/ai/nl-update-box.tsx` — dashboard entry box (parses on submit).
- Wired into the ⌘K palette (Actions group) and the dashboard header.
- No DB migration. typecheck + lint + build green. Read-only propose path
  verified end-to-end against the live gateway; the write path and live model
  output need the AI provider enabled **with credits** in Vercel (the gateway
  currently returns `403 byok_requires_paid_credits` — same prereq that gates
  enrichment / email-draft / agents).

### Admin password recovery script _(2026-07-02)_
- `scripts/reset-admin-password.ts` — resets a user's password by email
  (bcrypt cost 12, matching the seed). For recovering admin access when the
  original `SEED_ADMIN_PASSWORD` is lost — it's stored as a Vercel *sensitive*
  env var, so it can't be read back. Run manually:
  `RESET_EMAIL=… RESET_PASSWORD=… pnpm tsx scripts/reset-admin-password.ts`.
  Targets whatever `DATABASE_URL` points at; no plaintext is ever stored.

### UI polish phase 2 + view/filter quick wins _(2026-07-02)_
- **Elevation system** (`app/globals.css`): three shadow tiers
  (`--shadow-card`/`--shadow-raised`/`--shadow-overlay`, dark-aware),
  `--ease-out-soft` easing, and `surface-card`/`surface-card-hover`/`kbd-chip`
  utilities. Dashboard cards, tables, drawer, palette, and dialogs now share
  one consistent depth language.
- **Dark-mode toggle fixed**: `dark:` variants and the semantic CSS vars were
  keyed to `prefers-color-scheme`, but next-themes toggles a `.dark` class —
  the in-app theme toggle did nothing. Added `@custom-variant dark` and moved
  the var/body overrides to `.dark`, so light/dark/system all work.
- **Primitives**: Button gains a `loading` prop (spinner + disable), press
  scale, hover elevation; Input/Select get soft focus glow (brand ring + border)
  and hover border states.
- **Chrome**: sidebar active nav is now a teal left-indicator + subtle tint
  (was a solid block); top bar has a hairline shadow.
- **Tables**: inline-edit cells show a pencil affordance + brand tint on hover
  and a ring while editing; rows get a hover accent rail; richer empty state
  with icon and guidance.
- **Kanban**: cards lift on hover, drop-target columns glow teal, empty
  columns invite a drop.
- **Command palette / cheat sheet**: overlay shadow + scale-in, teal accent bar
  on the selected item, `kbd-chip` hints.
- **Drawer**: overlay shadow + eased slide, brand-underline tabs, and the
  Outreach section is now an accented "Outreach strategy" card (gradient tint +
  sparkles) so AI-enriched content stands out.
- **New filter operator `older_than_n_days`** (types, zod schema, compiler,
  filter bar). Fixes the seeded "Stale (no contact 14+ days)" view, which used
  `last_n_days` and matched *recently contacted* companies — the opposite of
  stale. Replaced by "Needs follow-up (14+ days)" (existing DBs keep the old
  view; delete it manually and re-run seed, or recreate via the filter bar).
- **`proposalValidUntil` is now filterable/sortable** + new default view
  "Proposals expiring soon" (proposal_sent/negotiating with proposal expiry in
  the next 14 days).
- **Shortcuts**: `/` opens the palette, `g r` → Reports; cheat sheet updated.

### Master List CSV import — full-fidelity importer _(2026-06-02, commits 9776150, 2b43f88)_
- `lib/actions/csv.ts` — the prospect importer now ingests the whole NPPA
  Master List instead of 7 fields. Added columns: `website`, `subcategory`,
  `owner`, `target_tier`, the four AI outreach fields (`why_they_should_attend`,
  `key_talking_points`, `email_angle`, `sponsorship_hook`), `relationship_notes`,
  `first_contacted_at`, `last_contacted_at`, and `contact1_*`/`contact2_*`.
  Owner resolves by user name/email, tier by name within the event, contacts are
  created (contact 1 = primary) deduped by email/name, and `subcategory` is
  stored in `eventCompanies.customFields`. Unmatched owner → unassigned (null).
- `components/admin/import-wizard.tsx` — parsed-row shape, header aliases, and
  help text expanded to match.
- `scripts/excel-to-import-csv.py` — workbook → importer-ready CSV converter
  (status/tier remap, `hq_location` composition, owner alias `Michael`→`Mike
  Thorn`). Generated CSV is kept out of git (contact PII).
- Data load itself is a manual step (admin runs it via the import UI).

### Chunk 14b — Watch agent + Vercel cron _(2026-06-01)_
- `lib/agents/watch.ts` — Watch agent: for each active prospect runs a Valyu
  search for recent news/funding/leadership signals, calls Claude Haiku to
  assess signal relevance, creates a follow-up task on the company if a real
  signal is found. Max 10 companies/run, skips terminal statuses and anyone
  contacted within the last 7 days.
- `app/api/cron/discovery/route.ts` — GET handler with Bearer auth, runs
  discovery for all active events where the Discovery agent is enabled.
- `app/api/cron/watch/route.ts` — GET handler with Bearer auth, runs watch
  for all active events where the Watch agent is enabled.
- `vercel.json` — daily cron schedule (Discovery 6am UTC, Watch 8am UTC).
- `lib/actions/agents.ts` — `runWatchAgent` server action added.
- `components/admin/agents-panel.tsx` — Watch row live with toggle, Run now,
  and a signal-task-count badge.
- `lib/env.ts` / `.env.example` — `CRON_SECRET` added (required in prod).

### Chunk B — Outreach intelligence & UX enrichment _(2026-06-01, commit d756c6a)_
- **Dashboard v2:** colour-accented KPI cards, horizontal pipeline funnel bar
  chart, tier-mix confirmed-revenue breakdown, hot-prospects panel (high
  priority + active status), activity feed with user initials.
- **Contact creation:** "New contact" button on `/contacts` with searchable
  company picker; marks primary contact; empty-state copy updated.
- **Task management:** timeline view grouping tasks into Overdue / Today /
  This Week / Later / No Due Date buckets with colour banding. List ↔
  Timeline toggle. Standalone "New task" inline form with due date, priority,
  and assignee picker across all active users.
- **Pipeline cards:** last-contacted date shown per card; amber at 14d, red
  at 30d (matches cadence logic in companies table).
- **AI email draft:** `draftOutreachEmail` server action (Claude Sonnet, cached
  prospectus context, company profile + CRM notes + primary contact). Drawer
  header button opens modal with subject + body, per-field copy buttons,
  full-email copy, regenerate. System-prompt rules block AI slop phrasing.
- **Discover nav link:** admin sidebar item pointing straight to the AI agents
  page for the active event.

### Chunk A — Medical design system _(2026-06-01, commit 4e71273)_
- Dark slate sidebar (`bg-slate-900`) matching clinical/enterprise aesthetic.
- Teal brand colour (`brand-600 = #0d9488`, teal-600) replacing generic blue.
- Inter font via `next/font/google` with `--font-inter` CSS variable.
- Refined typography scale and spacing throughout shell components.

---

> ⚠️ **Historical reference below.** This documents the 18-chunk build that
> happened in the `claude/kind-banach-f3fa4b` worktree on 2026-05-08 to -09.
> That worktree was deleted before any commits landed. Architectural decisions
> and schema shape are preserved here for reference.

## v1.5 — AI + sponsor-workflow extensions (built then lost)

Migrations 0006–0008 in the lost branch.

### Chunk 18 — Proposal flow + cadence warnings _(2026-05-09)_
- `eventCompanies.proposalUrl`, `proposalSentAt`, `proposalValidUntil`
- `markProposalSent` server action — atomic status flip + URL/dates +
  bump `lastContactedAt` + auto-create 7-day follow-up task
- Drawer "Mark proposal sent" dialog (URL + valid-until inputs)
- Cadence tinting on `/companies` table — Last contact cell goes amber at
  14+ days, red at 30+ (only for active prospect statuses)
- **Deferred:** renewal radar (auto "Renew?" task for past_sponsor rows
  6 months before next event)

### Chunk 17 — Benefits tracking _(2026-05-09)_
- `companyBenefits` table with `benefit_status` enum
  (pending / in_progress / delivered / skipped)
- `instantiateBenefits` action — copies `tier.benefits` jsonb into per-prospect
  rows; idempotent by `benefitKey`; due dates computed from
  `event.startDate + tier.benefits[].defaultDueOffsetDays`
- `confirmEventCompany` auto-instantiates after successful confirm
- Drawer **Benefits tab** — list with status select, due-date display,
  delete, and "Instantiate" / "Sync from tier" buttons. Only renders when
  status is `confirmed` or benefits already exist.

### Chunk 14 — Background agents _(2026-05-09)_
- `agentSchedules`, `agentRuns`, `companySuggestions` tables
- `runDiscoveryNow` server action — Opus 4.7 + prospectus context →
  proposes 5–8 NEW candidate companies (skipping already-prospected)
- `acceptCompanySuggestion` — creates company + eventCompany on accept
- `dismissCompanySuggestion` — soft-rejects with audit trail
- `toggleAgent` — enable/disable Discovery + Watch agents per event
- `/admin/events/[id]/agents` page — toggle controls, manual run, suggestions
  inbox, recent run history with cost
- **Deferred:** Vercel cron wiring (manual run only); Watch agent
  implementation

### Chunk 13 — Prospectus ingest + on-demand AI enrichment _(2026-05-09)_
- 3 new tables: `prospectuses`, `enrichmentJobs`, `enrichmentSuggestions`
- Anthropic SDK + `@vercel/blob` direct uploads + `pdf-parse` text extraction
- `SearchProvider` interface with Valyu implementation (REST API)
- `enrichSingle` action — Sonnet 4.6 with prospect prompt, prospectus as
  ephemeral cached system context, daily spend cap (default $5)
- `acceptSuggestion` / `rejectSuggestion` — admin-reviewed; only writes to
  whitelisted outreach fields (whyTheyShouldAttend / keyTalkingPoints /
  emailAngle / sponsorshipHook)
- Drawer **AI tab** — pending suggestion count badge, source URLs,
  confidence display, accept/reject actions
- Drawer header **"Enrich with AI"** button
- `/admin/events/[id]/prospectus` — PDF upload (Blob), extracted text, delete
- All AI calls gate on `ANTHROPIC_API_KEY` / `VALYU_API_KEY` — no surprise
  costs without explicit env config

## v1.0 — Initial release (built then lost) (2026-05-08)

12-chunk build, fully shippable. Migrations 0000–0005.

### Chunk 12 — Playwright e2e + bundle polish
- `tests/e2e/` — auth, companies flow, multi-event smoke specs
- Dropped framer-motion (saved 40 kB on `/companies`); replaced cell flash
  with `@keyframes cell-flash` CSS animation
- Comprehensive README rewrite

### Chunk 11 — Audit page + soft-delete recovery + mobile polish
- `/admin/audit` — searchable + filterable by user/event/entity-type, JSON
  diff dumps, restore button on `*.soft_delete` rows
- `restoreEventCompany` / `restoreCompany` actions
- `BottomNav` for mobile (under `lg`)
- `error.tsx` + `loading.tsx` boundaries for the (app) segment
- `audit_log.changes` typed as `Record<string, unknown>`

### Chunk 10 — Dashboard + CSV import/export + admin tiers
- Dashboard with KPI strip · pipeline funnel · action items · pace
  histogram · owners · sponsorship targets · priority breakdown · hot
  prospects · stalled (>30d) · recent activity · my open tasks
- `/admin/events/[id]/tiers` CRUD
- `/admin/events/[id]/import` — NPPA workbook CSV wizard with dry-run
  preview + idempotent commit
- CSV export server action (active view, no pagination)

### Chunk 9 — ⌘K palette + global keyboard shortcuts
- Trigram functional indexes on contacts.fullName + tasks.title (manual
  migration 0005)
- `searchAll` query — parallel ILIKE across companies/contacts/tasks for
  active event
- `cmdk`-based palette: Records / Navigate / Switch event / Theme sections
- Shortcuts: `⌘K`, `?`, `g <d|c|p|t>` chord
- Cheat sheet modal

### Chunk 8 — Custom fields (per event) + Vercel Blob file uploads
- `customFieldDefinitions` + `attachments` tables, GIN on customFields jsonb
- `/admin/events/[id]/fields` — CRUD with 11 field types
- Direct-to-Blob client uploads via signed token route
- Drawer Files tab + file-type custom field cell
- About-tab "Custom" section appended when defs exist
- Cached per-event Zod registry that busts on mutation

### Chunk 7 — Kanban + `/pipeline`
- `@dnd-kit` board, 10 status columns, optimistic moves
- `moveEventCompanyStatus` action
- Drop-on-Confirmed modal: atomic `confirmedAmount` + `confirmedTierId` set

### Chunk 6 — Saved views + filter chips + sort
- `views` table; typed filter AST + Drizzle compiler (parameterized)
- 8 default views shipped per event (auto-seeded on event create)
- View sidebar (Default / Shared / My views), filter bar with chips,
  save-view dialog
- URL state encoding (`?view=...` or `?v=<encoded>`)

### Chunk 5 — Contacts + interactions + tasks + reviews
- `interactions`, `tasks`, `eventCompanyReviews` tables (migration 0002)
- Drawer Contacts / Activity / Tasks tabs
- Quick-log buttons (Email/Call/Meeting/Note) bump `lastContactedAt`
- ReviewerCell — Yes/No/clear popover; team-approved logic
- `InlineComplete` with `canvas-confetti` burst
- `/contacts` directory, `/tasks` page

### Chunk 4 — Inline-editable cells
- `CellShell` abstraction; 9 cell types built (text, longText, url,
  currency, date, checkbox, singleSelect, person, relation)
- Generic `updateField` server action with typed registry
- `quickAddEventCompany` row, `bulkUpdateEventCompanies` action
- BulkActionBar (status/priority/owner/admin-only delete)
- About tab fully editable

### Chunk 3 — Companies + eventCompanies + table + drawer skeleton
- 5 schema tables (migration 0001 with manual trigram + GIN appends)
- `eventCompanies` 33-column join with all prospecting fields
- TanStack Table v8 with density-aware row heights
- Slide-over drawer with About tab (read-only)
- Density toggle + theme toggle (next-themes) wired into top bar
- Seed extended with 4 sponsorship tiers + 15 fixture prospects

### Chunk 2 — Auth + admin + audit log
- `users`, `events`, `auditLog` (migration 0000)
- Auth.js v5 Credentials, JWT cookies, bcrypt cost 12
- Login page, middleware route protection
- `/admin/users` (invite/role/active/reset)
- `/admin/events` CRUD with reviewer panel
- TopBar event switcher, Sidebar with admin gate, UserMenu
- Seed creates admin + LPD 2026 event

### Chunk 1 — Foundation
- Next.js 15 + TypeScript strict + Tailwind v4 + shadcn primitives
- Drizzle wired to Neon
- Env validation (@t3-oss/env-nextjs)
- ESLint config, GitHub Actions CI

## Lessons learned (from the lost build)

- **Commit each chunk as it lands.** The whole build was lost because
  nothing was committed and the worktree was deleted. Default to "commit
  after every green build" going forward.
- **`pnpm` lives at `/Users/michaelthorn/.npm-global/bin/pnpm`** —
  prepend PATH for every Bash invocation.
- **`pnpm 11` requires `pnpm approve-builds --all`** once per machine for
  esbuild/sharp/unrs-resolver postinstall scripts. Configured in
  `package.json#pnpm.onlyBuiltDependencies` but the local approval cache
  is per-machine.
- **`types/next-auth.d.ts` must stay under `types/`** (not project root,
  not same name as a package).
- **JWT module augmentation must target `@auth/core/jwt`** — `next-auth/jwt`
  re-exports from there, but augmentation only sticks at the source module.
- **`experimental.typedRoutes` must be OFF during the chunked build** —
  routes are added one chunk at a time; safe to re-enable in a later polish
  chunk.
- **Drizzle migrations need manual SQL appends** for trigram extensions, GIN
  indexes, partial indexes. Add an entry to `_meta/_journal.json` so
  `db:migrate` picks them up. Do NOT use `db:push` — it bypasses manual
  appends.
- **Edit tool blocks writes to files not previously Read in the same
  session** — Read before Edit even after editing the file in earlier turns.
- **Dynamic import inside a server action** is a clean way to avoid
  circular module deps in actions that hook into other actions
  (e.g. `confirmEventCompany` → `instantiateBenefits`).
