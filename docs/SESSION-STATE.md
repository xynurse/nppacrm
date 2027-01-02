# Session State — LPD Sponsorship CRM

> **Authoritative handoff.** Read after `docs/AGENT-MEMORY.md` when you need
> HEAD / in-progress / bugs / next queue. Update this file at end of every
> session, then commit + push to `origin/main`.

---

2026-12-30 — AI settings, sponsor brief, brief-led Discovery and two-way outreach copy shipped. **Migrations 0019, 0020 and 0021 pending on prod.**

---

## Previous baseline
`main` = "chunk: sponsor brief, brief-led Discovery, two-way outreach copy" (parent `d0762e1` AI settings).
Repo: `xynurse/nppacrm` · Prod: `nppacrm.vercel.app` (auto-deploys `main`) · Neon: `young-cell-40419191`.

---

## In progress
### Proposal tracking and sponsor handoff (local)

- Admins can generate, replace and revoke private HTTPS proposal links under /proposals. Copy the link before leaving. The database stores its hash. Expiry includes the final day in the event time zone. A landing page visit does not count. Open proposal records a click and the first click triggers an owner notification. Direct document links bypass tracking and remain subject to the document host's permissions.
- Compose email uses saved company contacts. Optional direct sending requires RESEND_API_KEY and OUTREACH_FROM with a verified sender. Test locally with a simulated provider. If a receipt is uncertain, check provider records before retrying. Provider acceptance logs email activity. Mark proposal sent separately to update the pipeline and schedule the seven-day follow-up.
- Fulfillment lists sponsor deliverables by deadline and accepts admin decisions on representative updates submitted from the sponsor portal. One pending request is allowed per link. Stale reviews require a refresh.

Custom playbooks are per event. Admins manage templates and signed-in users can run them. Built-ins work before migration 0024.
Playbooks has an admin-only follow-up preview, manual run and per-event daily schedule. Off by default. Daily runs use the authenticated cron endpoint at 13:00 UTC. No outbound email.
Sponsor research, gallery and activity calendars implemented locally. AI plan steps 2–6 built. Live quality and cost validation remains pending.

---

## Known bugs / gaps
- **No AI feature has run against a real model.** The 2026-12-30 checks used a fake Anthropic API. AI Gateway, Google and OpenAI models and Valyu search are untested; use the Test buttons on Admin → AI settings first.
- React bug in Next 15.5 (still in 15.5.31): refreshes can suspend and never finish. `TransitionNudge` in the app layout works around it. Remove after moving to a Next version without it.
- **Portal verified in a browser against a local Postgres, not on prod.** Prod check: confirmed company drawer → Generate link → open in a private window.
- **Gmail sync tested with an emulated Gmail**, not a real Google account. First real run: check Apps Script → Executions for errors.
- Contacts added later only match mail from the last ~2 hours onward; re-run `setup` in the script to pull 30 days again.
- Crons now reach their routes but return 500 until `CRON_SECRET` is set in Vercel.
- Signed-in checks used synthetic local data. Production access is still needed.
- **Vercel Production env gaps (user):** `CRON_SECRET` unset; AI keys may still be Development-only. Rotate Neon owner password still owed.

---

## Decisions made (don't re-debate)
- Theme: **Mayo Clinic blue** (`#0057b8`) + Notion/Linear chrome — **no purple**; Deferred = stone.
- Light-only Attio/Twenty shell; Claude Code primary; commit + push `main` after green; **never** `db:migrate` / `db:seed` against prod from agents.
- Rich text = additive `*_doc` + plain-text mirror.
- BOUNCED / DEFERRED = tags, not pipeline statuses.
- Sponsor portal = opaque token URL (`/sponsor/[token]`); store **SHA-256 only**; eligible statuses `committed` | `confirmed`; no multi-tenant auth product. Create / regenerate / revoke is **admin-only** (links share data outside the team). Proposal URLs must be http(s).
- Email ingest = per-admin Google Apps Script push (read-only, exact contact match) into a **private review queue**; nothing reaches the team timeline until logged. Chosen because the mailbox is a busy work account; avoids OAuth verification and IMAP credentials.
- All AI calls go through `lib/ai/run.ts` (`runAiObject` / `runAiText`). Don't call the AI SDK directly: the switch, cap, cost log and backup model live there.
- `AI_DAILY_SPEND_CAP_USD` is the ceiling; the admin page can only lower it.
- Other AI features read only the **approved** brief. Without one, Discovery uses its general searches.
- `sonner` was never installed; use inline status messages.
- Prod migrations may be applied by Claude **through the Neon MCP only when the user explicitly asks**.
- Keep both export packs (user chose "merge 13").

---

## Next sessions queue

Work one chunk per session. Prefer browser verify on a machine with login before starting net-new UI.

### 0. (User, manual — not Claude)
1. Spot-check on prod: Generate link → `/sponsor/[token]`.
2. Vercel → Environment Variables: add `CRON_SECRET`; tick Production on AI keys; redeploy.
3. Rotate Neon owner password → update `DATABASE_URL` / `DATABASE_URL_UNPOOLED` in Vercel + `.env.local`.

### 1. Prove the AI on prod
Apply 0019–0027, upload the prospectus, test a model, analyze the event, approve the brief, run Discovery once and Research on one company. Check quality and cost on Admin → AI settings.

### 2. Heat map, then Contact Finder
After validating the approved brief, compare suggested ratings to known sponsors and verify contact matches against the linked public sources.

### 3. Email inbox go-live
Apply 0019, connect Gmail, confirm the first sync. Possible follow-ups: ignore a whole thread, match by company domain, show thread grouping.

### 4. Housekeeping
Keep `tags` and `company_tags` intact. Duplicate merging reads and writes `companyTags` in `lib/actions/duplicates.ts`. Review production data and plan preservation before decommissioning.

### Considerations (not scheduled — Bonsai)
Proposal view tracking · fulfillment handoff · intake forms · fixed automations · meeting→CRM. Skip: time tracking, Gantt, Stripe product, e-sign suite.

---

## Schema / migration state (prod)

| Through | Status |
|---|---|
| 0000–0017 | ✅ applied (2026-11-24) |
| 0018 `sponsor_portal_links` | ✅ applied (2026-12-25, Neon MCP) |
| 0019 `email_connections`, `inbox_emails` | ❌ pending (checked 2026-12-30) |
| 0020 `ai_settings`, `ai_usage` | ❌ pending |
| 0021 `event_briefs` | ❌ pending |
| 0022 `sponsor_scores` | Local only |
| 0023 `follow_up_rules`, `follow_up_claims` | Local only |
| 0024 `outreach_playbooks` | Local only |
| 0025 `proposal_links` | Local only |
| 0026 `outbound_receipts` | Local only |
| 0027 `representative_requests` | Local only |

---

## Useful commands

Signed-in browser checks work in a cloud session without prod: start the bundled Postgres 16, apply `lib/db/migrations/*.sql` with `psql`, insert a user with a bcrypt hash, and preload (`NODE_OPTIONS=--require`) a small script that answers the Neon driver's `https://api.<host>/sql` fetch calls from local Postgres.

```bash
pnpm typecheck && pnpm lint && pnpm test:unit && pnpm build:offline   # cloud green build
pnpm dev                                            # local (needs .env.local)
# User only, never from Claude/cloud against prod:
# pnpm db:migrate · pnpm db:seed
```

Older session narratives (chunks 1–5, TipTap, outreach batches) live in `CHANGELOG.md` and git history — do not re-litigate fixed audit items from 2026-10.
