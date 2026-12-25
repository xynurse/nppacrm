# Session State — LPD Sponsorship CRM

> **Authoritative handoff.** Read after `docs/AGENT-MEMORY.md` when you need
> HEAD / in-progress / bugs / next queue. Update this file at end of every
> session, then commit + push to `origin/main`.

---

P26-12-25 — Sponsor portal shipped (PR #27, mig 0018 applied). Gmail inbox + Vitest + two bug fixes shipped; **mig 0019 pending on prod**.

---

## Current git HEAD
`main` = "chunk: Gmail inbox, unit tests, filter and cron fixes" (parent `59aa0f1`).  
Repo: `xynurse/nppacrm` · Prod: `nppacrm.vercel.app` (auto-deploys `main`) · Neon: `young-cell-40419191`.

---

## In progress
No uncommitted work. Email inbox needs migration **0019** on prod, then the mailbox owner connects Gmail.

---

## Known bugs / gaps
- **Portal verified in a browser against a local Postgres, not on prod.** Prod check: confirmed company drawer → Generate link → open in a private window.
- **Gmail sync tested with an emulated Gmail**, not a real Google account. First real run: check Apps Script → Executions for errors.
- Contacts added later only match mail from the last ~2 hours onward; re-run `setup` in the script to pull 30 days again.
- Crons now reach their routes but return 500 until `CRON_SECRET` is set in Vercel.
- **Cloud Agent cannot signed-in smoke** — no `SEED_ADMIN_*` / `.env.local` login.
- **`/companies` First Load** ~229 kB vs 160 kB target.
- **Vercel Production env gaps (user):** `CRON_SECRET` unset; AI keys may still be Development-only. Rotate Neon owner password still owed.

---

## Decisions made (don't re-debate)
- Theme: **Mayo Clinic blue** (`#0057b8`) + Notion/Linear chrome — **no purple**; Deferred = stone.
- Light-only Attio/Twenty shell; Claude Code primary; commit + push `main` after green; **never** `db:migrate` / `db:seed` against prod from agents.
- Rich text = additive `*_doc` + plain-text mirror.
- BOUNCED / DEFERRED = tags, not pipeline statuses.
- Sponsor portal = opaque token URL (`/sponsor/[token]`); store **SHA-256 only**; eligible statuses `committed` | `confirmed`; no multi-tenant auth product. Create / regenerate / revoke is **admin-only** (links share data outside the team). Proposal URLs must be http(s).
- Email ingest = per-admin Google Apps Script push (read-only, exact contact match) into a **private review queue**; nothing reaches the team timeline until logged. Chosen because the mailbox is a busy work account; avoids OAuth verification and IMAP credentials.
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

### 1. Email inbox go-live
Apply 0019, connect Gmail, confirm the first sync. Possible follow-ups: ignore a whole thread, match by company domain, show thread grouping.

### 2. More unit tests
Reports helpers, cell validation.

### 3. Bundle / housekeeping (when idle)
`/companies` First Load toward 160 kB · Pass 3 drop unused `tags` / `company_tags` via migration · Dependabot for security bumps.

### Considerations (not scheduled — Bonsai)
Proposal view tracking · fulfillment handoff · intake forms · fixed automations · meeting→CRM. Skip: time tracking, Gantt, Stripe product, e-sign suite.

---

## Schema / migration state (prod)

| Through | Status |
|---|---|
| 0000–0017 | ✅ applied (2026-11-24) |
| 0018 `sponsor_portal_links` | ✅ applied (2026-12-25, Neon MCP) |
| 0019 `email_connections`, `inbox_emails` | ❌ pending |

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
