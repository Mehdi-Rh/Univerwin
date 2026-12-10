# 17 · Quiz delivery and submission

**Status:** done · **Lane:** D · learner API · **Size:** M

## Goal
Learners get quiz questions without any correctness data, submit once per double click (Idempotency-Key), and get a server score with right/wrong per question; each attempt keeps an immutable snapshot (§4.4–§4.6, §3.5).

## Scope
- `GET /v1/quizzes/{quizId}`: live questions + options as `LearnerQuestion`, my best score; end-of-chapter quiz before the chapter's last video is completed → 409 `quiz_locked`.
- Idempotency helper in `shared/idempotency` (Valkey `SET NX` while running, stored response 24 h, scoped user + route; same key different body → `idempotency_key_reused`; running → `request_in_progress`; Valkey down → 503).
- `POST /v1/quizzes/{quizId}/attempts` `{startedAt, answers}`: answers must match the live question set exactly (`answers_mismatch` 422); score (task 09); insert attempt with snapshot, `started_at` clamped, `submitted_at`; update `last_activity_at`; return `{attemptId, score, passed, bestScore, questions:[{questionId, correct}]}`; if a required quiz is now passed → `checkAndEnqueue`.

## Out of scope
- Quiz UI (25)
- Admin learner detail (18)

## Mockup
None: no screen in this task.

## ⚠️ Strict rules: must be fully respected
These rules are not suggestions. Breaking one is a defect even if the feature works, and the task is **not done**.
Read each ID in [`docs/brainstorming/CONVENTIONS.md`](../CONVENTIONS.md) before writing code (don't copy the text here, follow it there). If a rule seems to block the task, stop, write it under **Needs Mehdi** in `docs/brainstorming/LEARNINGS.md`, and never bend the rule.

- **Every task:** R-ST-04, R-ST-05, R-NM-01, R-CD-01, R-CD-02, R-CD-03, R-GT-01, R-GT-02, R-GT-03, R-GT-04, R-GT-05
- **This task:** R-AU-05, R-API-07, R-DB-08, R-ED-01, R-AU-04, R-AU-02, R-API-05, R-API-09, R-ED-11, R-TS-01, R-TS-02, R-TS-03, R-TS-04

## Implements
- **Requirements:** FR-LRN-7, FR-LRN-8, FR-LRN-9, FR-LRN-10, FR-ADM-9, NFR-SEC-3, NFR-REL-3, NFR-EDU-1, NFR-CONS-1
- **Decisions:** D-05, D-06, A-09, A-11, A-12, A-24, A-25, 06b deep review #2, #6

## Touches
- **Routes:** GET `/v1/quizzes/{quizId}`; POST `/v1/quizzes/{quizId}/attempts` (🎓)
- **Errors:** `quiz_not_found`, `not_enrolled`, `quiz_locked`, `answers_mismatch`, `idempotency_key_reused`, `request_in_progress`, `validation_failed`, `service_unavailable`
- **Tables:** quiz_attempts (insert only), quizzes, questions, options, video_progress (read), enrollments (last_activity_at)
- **Files:** `apps/api/src/modules/assessment/**`, `apps/api/src/shared/idempotency/**`

## Read first
- `docs/brainstorming/LEARNINGS.md` (all of it)
- `docs/brainstorming/CONVENTIONS.md` (the IDs above)
- `docs/brainstorming/07-test-strategy.md` (how to test, what is `@critical`)
- `docs/brainstorming/06b-api-contract.md` quiz rows
- `docs/brainstorming/05-architecture.md` quiz submit
- task 09 spec and code

## Dependencies
- **Needs done:** 05, 06, 07, 09, 14
- **Parallel:** Beside 15, 16, 18.

## Acceptance tests
- [ ] Matrix: anonymous → 401 `unauthenticated` · admin → 403 `forbidden` · learner → 2xx (both routes)
- [ ] Nominal: get quiz, submit right answers → passed, score 100, attempt row with snapshot and both timestamps.
- [ ] Validation: missing `Idempotency-Key` → 422; non-UUID key → 422; answers missing a question → 422 `answers_mismatch`.
- [ ] Business: same key + same body twice → one attempt, identical response.
- [ ] Business: same key, different body → 409 `idempotency_key_reused`.
- [ ] Business: no `isCorrect` / correct option anywhere in GET or POST responses (deep JSON scan).
- [ ] Business: not enrolled → 403 `not_enrolled` on quiz GET and submit.
- [ ] Business: end quiz before last video completed → 409 `quiz_locked`.
- [ ] Business: retake: best score is the max; a later lower score doesn't lower it.
- [ ] Business: editing the question afterwards leaves the snapshot unchanged.
- [ ] Every 2xx response body parses with its contract zod schema (R-TS-04).

## CI-critical tests (tag `@critical`)
These acceptance tests run in permanent CI on every push. Tag them exactly as written in [`docs/brainstorming/07-test-strategy.md`](../07-test-strategy.md) §6:
- same Idempotency-Key twice → one attempt; reused key, different body → 409
- no `isCorrect` anywhere in quiz GET/POST (deep scan)
- `quiz_locked` before the last video
- snapshot unchanged after a question edit
- not enrolled → refused on quiz GET and submit
- `answers_mismatch` (options from another quiz or missing questions)
- matrix rows

## Definition of done
- [ ] Tests written for every behaviour this task adds, per [`docs/brainstorming/07-test-strategy.md`](../07-test-strategy.md) §2 (unit for rules, integration for routes, run-twice for jobs, screenshots for screens)
- [ ] `pnpm verify:task` green ([`docs/brainstorming/07-test-strategy.md`](../07-test-strategy.md) §2, amended 2026-12-09): static checks once + this task's, related, module and matrix tests; it runs the **full** suite by itself if the task touches migrations, contract, API kernel or test helpers. Full `pnpm verify` also at the end of tasks 18, 32 and 36. Screenshots: this task's screen only, all screens if shared UI changed.
- [ ] Every acceptance test above exists (`*.spec.ts` unit, `*.int.spec.ts` integration, beside the code) and passes; critical ones tagged `@critical`
- [ ] Contract or migration touched → `pnpm gen` run; generated files committed with their source, never edited by hand
- [ ] Commits: exactly one line `type(scope): summary`, English, no body, no trailer (no Co-Authored-By); small commits, no squash
- [ ] Diff re-read once against every Strict rule ID above
- [ ] `docs/brainstorming/LEARNINGS.md` updated (finding, or `NN · no finding`)
- [ ] Status set to `done` here and in `docs/brainstorming/tasks/README.md`

## Suggested commits
- `feat(assessment): add learner quiz without answers`
- `feat(api): add idempotency key handling`
- `feat(assessment): add quiz submission with snapshot`
- `test(assessment): cover quiz routes and idempotency`

## Learnings rule
- **Before:** read `docs/brainstorming/LEARNINGS.md` from top to bottom.
- **After:** append one entry per finding: `### 17 · <date> · <title>`, what happened, the fix, which later tasks it affects.
- **A finding changes a later spec?** Edit that spec and add `> Changed by task 17: …` at its top.
- **It touches a LOCKED doc** (requirements, conventions, data model, API contract, UI design, assumptions)? Don't edit it. Add it under **Needs Mehdi** at the top of `docs/brainstorming/LEARNINGS.md`, then continue with the safest reading.
