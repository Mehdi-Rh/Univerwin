# Story: details

Annex of the [story one-pager](../one-pagers/story.md).

## What is graded

The brief lists seven criteria. This is how each one is answered.

| Criterion | Where to look |
|---|---|
| Data model: constraints, indexes, soft delete, attempt history | [DESIGN.md](../../DESIGN.md#tables), `db/migrations/` |
| Progression: anti-skip, duplicate or late reports, resume | [DESIGN.md](../../DESIGN.md#anti-skip-rules), `apps/api/src/modules/learning/progression.ts` |
| Security: roles, hidden drafts, answers never sent | [Tests](../one-pagers/tests.md#what-is-protected), `apps/api/test/matrix.ts` |
| API: TypeSpec contract, generated client, errors, pagination | `packages/contracts/src/`, [setup details](setup-details.md#generated-code) |
| Tests: rules, permission matrix, end-to-end | [Tests](../one-pagers/tests.md) |
| Design and UX | The app itself; screenshots in `docs/for-ai/design/screens/` |
| Code: clarity and simplicity | Module shape in [architecture details](architecture-details.md#backend-modules) |

## Timeline

| Date | Step |
|---|---|
| 2026-12-08 | Brief decoded; requirements, decisions, architecture, data model, API contract and UI mockup written and locked; first tasks built |
| 2026-12-09 | Tasks built one at a time by an overnight loop (it started on 2026-12-08 at task 01); test strategy changed to save AI usage (same tests, fewer full runs) |
| 2026-12-09 18:00 | Deadline (Algiers time) |
| 2026-12-10 | Last tasks (end-to-end, docs); docs restructured; CI commands run locally because GitHub CI is blocked by an account billing lock |

## Scope cuts

| Cut | Why | What protects the gap |
|---|---|---|
| Transactional outbox (the brief's bonus) | First item in the planned cut order | Idempotent jobs; certificate re-queued from "Mes formations" |
| Uploading several videos at once | Time | One upload at a time, with a clear message |
| Full test suite in CI on every push | CI time and cost | CI runs the high-risk set and the end-to-end; the full suite runs locally and on a manual CI run |
| Some builder tooltips and confirmations | Time | Publish blockers are shown before the click |

Out of scope in the brief: sign-up, PDF certificates, video transcoding, real-time updates, payment, translations, 2FA.

## What comes next

1. Fix the GitHub account and run CI there; do the fresh-clone check.
2. Transactional outbox, so a job can never be lost.
3. Resumable and parallel uploads for large videos.
4. A statistics cache for large cohorts.
5. PDF certificates and a certificate column in the learners list.
6. Production basics: HTTPS, security headers, monitoring, backups ([production readiness](../one-pagers/production-readiness.md)).
