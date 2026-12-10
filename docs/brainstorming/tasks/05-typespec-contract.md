# 05 · TypeSpec contract for all 41 routes

**Status:** done · **Lane:** A · foundation (by hand) · **Size:** L

## Goal
The whole API contract written first in TypeSpec and generated into OpenAPI, client, types, zod schemas and TanStack Query hooks. Frozen after this task so API and web lanes run in parallel.

## Scope
- Namespaces `Auth`, `Public`, `Learner`, `Admin`; shared `Problem` (RFC 9457 + `code` + extensions) and `Page<T>` `{ items, nextCursor }` with `limit` (default 20, max 100) and `cursor`.
- All 41 routes of `06b-api-contract.md` with their bodies, responses and error codes (each route lists the problem codes it can return).
- Separate models `LearnerQuestion` (no correctness) and `AdminQuestion` (`isCorrect`).
- `Idempotency-Key` header (UUID) required on `POST /v1/quizzes/{quizId}/attempts`.
- @hey-api/openapi-ts config: client, types, zod, TanStack Query plugin; output in `packages/contracts/generated/` (committed, never edited).
- Contract test: no learner response schema contains `isCorrect` (walk the OpenAPI).

## Out of scope
- Implementation of any route
- Any route not in 06b (needs Mehdi)

## Mockup
None: no screen in this task.

## ⚠️ Strict rules: must be fully respected
These rules are not suggestions. Breaking one is a defect even if the feature works, and the task is **not done**.
Read each ID in [`docs/brainstorming/CONVENTIONS.md`](../CONVENTIONS.md) before writing code (don't copy the text here, follow it there). If a rule seems to block the task, stop, write it under **Needs Mehdi** in `docs/brainstorming/LEARNINGS.md`, and never bend the rule.

- **Every task:** R-ST-04, R-ST-05, R-NM-01, R-CD-01, R-CD-02, R-CD-03, R-GT-01, R-GT-02, R-GT-03, R-GT-04, R-GT-05
- **This task:** R-API-01, R-API-02, R-API-03, R-API-04, R-API-05, R-API-07, R-API-08, R-AU-05, R-NM-02

## Implements
- **Requirements:** NFR-API-1…5, NFR-SEC-3, NFR-REL-3, FR-LRN-9, FR-LRN-10
- **Decisions:** 06b (locked, incl. amendments: `summary` on admin course list, `remainingVideos`/`remainingRequiredQuizzes`/`lastActivityAt` on `/v1/me/courses`)

## Touches
- **Routes:** all 41 (contract only)
- **Files:** `packages/contracts/src/*.tsp`, `packages/contracts/openapi-ts.config.ts`, `packages/contracts/generated/**`, `packages/contracts/test/no-answers.spec.ts`
- **Tables:** none

## Read first
- `docs/brainstorming/LEARNINGS.md` (all of it)
- `docs/brainstorming/CONVENTIONS.md` (the IDs above)
- `docs/brainstorming/07-test-strategy.md` (how to test, what is `@critical`)
- `docs/brainstorming/06b-api-contract.md` (all of it)
- `docs/brainstorming/06a-data-model.md` (field names)

## Dependencies
- **Needs done:** 01
- **Parallel:** Beside 02, 03, 04. Blocks every API feature and every screen.

## Acceptance tests
- [ ] OpenAPI has exactly 41 operations; paths start with `/v1` or `/admin/v1`.
- [ ] Every list response is `{ items, nextCursor }` with a bounded `limit`; no `offset` parameter anywhere.
- [ ] No learner schema has `isCorrect` (contract test).
- [ ] Generated zod rejects a quiz submit without `Idempotency-Key` and a progress body with a negative position.
- [ ] `pnpm gen` then `git diff --exit-code` clean.

## CI-critical tests (tag `@critical`)
These acceptance tests run in permanent CI on every push. Tag them exactly as written in [`docs/brainstorming/07-test-strategy.md`](../07-test-strategy.md) §6:
- no learner schema has `isCorrect`
- exactly 41 operations, `{ items, nextCursor }` lists, no `offset`

## Definition of done
- [ ] Tests written for every behaviour this task adds, per [`docs/brainstorming/07-test-strategy.md`](../07-test-strategy.md) §2 (unit for rules, integration for routes, run-twice for jobs, screenshots for screens)
- [ ] `pnpm verify` green locally: lint, typecheck, convention checks, generated files clean, **full** unit + integration suite
- [ ] Every acceptance test above exists (`*.spec.ts` unit, `*.int.spec.ts` integration, beside the code) and passes; critical ones tagged `@critical`
- [ ] Contract or migration touched → `pnpm gen` run; generated files committed with their source, never edited by hand
- [ ] Commits: exactly one line `type(scope): summary`, English, no body, no trailer (no Co-Authored-By); small commits, no squash
- [ ] Diff re-read once against every Strict rule ID above
- [ ] `docs/brainstorming/LEARNINGS.md` updated (finding, or `NN · no finding`)
- [ ] Status set to `done` here and in `docs/brainstorming/tasks/README.md`

## Suggested commits
- `feat(contracts): add shared problem and page models`
- `feat(contracts): add auth and public routes`
- `feat(contracts): add learner routes`
- `feat(contracts): add admin content routes`
- `feat(contracts): add admin stats routes`
- `build(contracts): generate client, zod and query hooks`
- `test(contracts): assert learner schemas carry no answers`

## Learnings rule
- **Before:** read `docs/brainstorming/LEARNINGS.md` from top to bottom.
- **After:** append one entry per finding: `### 05 · <date> · <title>`, what happened, the fix, which later tasks it affects.
- **A finding changes a later spec?** Edit that spec and add `> Changed by task 05: …` at its top.
- **It touches a LOCKED doc** (requirements, conventions, data model, API contract, UI design, assumptions)? Don't edit it. Add it under **Needs Mehdi** at the top of `docs/brainstorming/LEARNINGS.md`, then continue with the safest reading.
