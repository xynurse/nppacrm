# AI sponsor research plan

Revised 2026-12-30 from the plan of 2026-12-16. This is the working order. `docs/SESSION-STATE.md` says what has shipped.

## Steps

1. **Prove the current AI works.** Upload the prospectus, run Discovery once and Research once, then check the results and cost. As of 2026-12-30 production had no prospectus and no agent runs. *Needs the user:* AI keys enabled for Production in Vercel, and the prospectus PDF.
2. **AI settings.** Admins choose the model per feature, switch features off, lower the daily cap, test a model and see usage. All AI calls go through one wrapper that checks the cap and records cost. Migration 0020.
3. **Event brief, then Discovery.** "Analyze event" reads the prospectus, goals and tiers and drafts a sponsor research brief. An admin edits and approves it. Discovery uses only the approved brief. Migration 0021.
4. **Mutual-benefit emails.** Email drafts and Research use the brief, event goals and the contact's role. Each draft covers the benefit to the sponsor, to attendees and to the event.
5. **Heat map.** Score each prospect 1–5 on six dimensions with evidence.
6. **Contact Finder.** Suggest contacts by role from public web sources. An admin reviews each one before it is saved.
7. **Inbound email.** Already built (Admin → Email inbox, migration 0019).

## Working decisions

These are defaults until the user changes them.

| Question | Default |
|---|---|
| Heat map dimensions | Audience fit, product relevance, sponsorship history, budget capacity, timing, relationship. The first two count double. |
| When Discovery runs | On click only until its results are proven. |
| Daily cap | $5. `AI_DAILY_SPEND_CAP_USD` is the ceiling; the admin page can only lower it. |
| Contact sources | Public web search only. |
| Who approves | Admins. |

## Deferred

- Reverting settings to an earlier version (changes are in the audit log).
- Budget alert emails.
- Separate Google and OpenAI keys. Those models are available through AI Gateway.

## Rules for the build

- New tables only. Main deploys before migrations are applied, so new columns on existing tables would break live queries.
- Nothing the AI writes reaches a prospect record until a person approves it.
- Keys stay in Vercel environment variables. The app shows only whether one is set.
