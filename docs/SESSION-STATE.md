# Session State — LPD Sponsorship CRM

> **Authoritative handoff.** Read after `docs/AGENT-MEMORY.md` when you need
> HEAD / in-progress / bugs / next queue. Update this file at end of every
> session, then commit + push to `origin/main`.

---

## Last updated
2026-12-11 (America/Chicago) — **Sponsor self-service link** chunk on `cursor/sponsor-self-service-90c3` (PR). Migration **0018** committed; not applied to prod yet.

---

## Current git HEAD
`9389ee7` on `cursor/sponsor-self-service-90c3` — sponsor self-service magic link. Base `main` was `4aae377` at branch time.  
Repo: `xynurse/nppacrm` · Prod: `nppacrm.vercel.app` · Neon: `young-cell-40419191`.

---

## In progress
[PR #27](https://github.com/xynurse/nppacrm/pull/27) open — waiting merge + manual `pnpm db:migrate` for **0018**.

---

## Known bugs / gaps
- **Migration 0018 not applied to prod** — portal link create/open will fail until `pnpm db:migrate`.
- **Not browser-verified** this chunk (Cloud Agent has no signed-in smoke). After migrate: open a confirmed company drawer → Generate link → open `/sponsor/…` incognito.
- **Inbound email ingest not built (NPB-6)** — blocked on mailbox/domain + provider choice.
- **Cloud Agent cannot signed-in smoke** — no `SEED_ADMIN_*` / `.env.local` login.
- **`/companies` First Load** ~229 kB vs 160 kB target.
- **Vercel Production env gaps (user):** `CRON_SECRET` unset; AI keys may still be Development-only. Rotate Neon owner password still owed.

---

## Decisions made (don't re-debate)
- Theme: **Mayo Clinic blue** (`#0057b8`) + Notion/Linear chrome — **no purple**; Deferred = stone.
- Light-only Attio/Twenty shell; Claude Code primary; commit + push `main` after green; **never** `db:migrate` / `db:seed` against prod from agents.
- Rich text = additive `*_doc` + plain-text mirror.
- BOUNCED / DEFERRED = tags, not pipeline statuses.
- Sponsor portal = opaque token URL (`/sponsor/[token]`); store **SHA-256 only**; eligible statuses `committed` | `confirmed`; no multi-tenant auth product.
- Email ingest = future product; Quick update documents paste-to-parse until then.
- Prod migrations may be applied by Claude **through the Neon MCP only when the user explicitly asks**.
- Keep both export packs (user chose "merge 13").

---

## Next sessions queue

Work one chunk per session. Prefer browser verify on a machine with login before starting net-new UI.

### 0. (User, manual — not Claude)
1. Merge sponsor self-service PR · run `pnpm db:migrate` for **0018** on prod · spot-check Generate link → `/sponsor/[token]`.
2. Vercel → Environment Variables: add `CRON_SECRET`; tick Production on AI keys; redeploy.
3. Rotate Neon owner password → update `DATABASE_URL` / `DATABASE_URL_UNPOOLED` in Vercel + `.env.local`.

### 1. NPB-6 — Inbound email agent ingest
Blocked until Michael picks mailbox/domain + provider (Gmail / Outlook / forward-only). Needs Resend (or similar) dep approval for send/IMAP. Until then, paste threads into Quick update → Parse → review.

### 2. Vitest unit tests
`compile.ts` / TipTap serializer / reports helpers. Needs dep approval; no runner in repo today.

### 3. Bundle / housekeeping (when idle)
`/companies` First Load toward 160 kB · Pass 3 drop unused `tags` / `company_tags` via migration · Dependabot for security bumps.

### Considerations (not scheduled — Bonsai)
Proposal view tracking · fulfillment handoff · intake forms · fixed automations · meeting→CRM. Skip: time tracking, Gantt, Stripe product, e-sign suite.

---

## Schema / migration state (prod)

| Through | Status |
|---|---|
| 0000–0017 | ✅ applied (2026-11-24) |
| 0018 `sponsor_portal_links` | ❌ not applied — needs manual `pnpm db:migrate` |

---

## Useful commands

```bash
pnpm typecheck && pnpm lint && pnpm build:offline   # cloud green build
pnpm dev                                            # local (needs .env.local)
# User only, never from Claude/cloud against prod:
# pnpm db:migrate · pnpm db:seed
```

Older session narratives (chunks 1–5, TipTap, outreach batches) live in `CHANGELOG.md` and git history — do not re-litigate fixed audit items from 2026-10.
