# 06 · API kernel and test harness

**Status:** done · **Lane:** A · foundation (by hand) · **Size:** M

## Goal
The shared pieces every module uses, built once: business exception + global problem+json filter, zod validation, cursor pagination, live-content query helpers, and a table-driven test harness so 41 × 3 tests stay cheap.

## Scope
- `AppError(code, status, extensions?)` + one global exception filter → `application/problem+json` `{type,title,status,detail,code,…}`; zod errors → `validation_failed` 422 with `errors[]`; unknown → 500 without internals.
- Validation pipe using the generated zod schemas (body, params, query).
- Cursor helper: opaque base64 keyset cursor on (sort key, id), `limit` default 20 / max 100.
- Live-content helpers: filter `deleted_at` on the item and all its parents, and hide in-video quizzes of deleted videos (06a review #3).
- Test harness per `docs/brainstorming/07-test-strategy.md` §4–§5: Vitest `globalSetup` with Testcontainers Postgres + Valkey (+ MinIO), migrated once; Nest app factory; factories for every table (R-TS-05); `loginAs(role)`; `expectProblem(res, code)`; `expectContract(res, op)` (R-TS-04); an overridable `Clock` provider used by every service that needs time.
- Generated permission matrix: `test/matrix.ts` table (one row per OpenAPI operation: `access` + a valid `request(fixtures)`), `matrix.int.spec.ts` looping over it (tagged `@critical`). Rows are added by each route task.

## Out of scope
- Auth and guard (task 07)
- Idempotency-Key helper (task 17, its only user)
- Any route

## Mockup
None: no screen in this task.

## ⚠️ Strict rules: must be fully respected
These rules are not suggestions. Breaking one is a defect even if the feature works, and the task is **not done**.
Read each ID in [`docs/brainstorming/CONVENTIONS.md`](../CONVENTIONS.md) before writing code (don't copy the text here, follow it there). If a rule seems to block the task, stop, write it under **Needs Mehdi** in `docs/brainstorming/LEARNINGS.md`, and never bend the rule.

- **Every task:** R-ST-04, R-ST-05, R-NM-01, R-CD-01, R-CD-02, R-CD-03, R-GT-01, R-GT-02, R-GT-03, R-GT-04, R-GT-05
- **This task:** R-API-04, R-API-05, R-API-06, R-API-08, R-API-09, R-DB-07, R-TS-01, R-TS-03, R-TS-04, R-TS-05

## Implements
- **Requirements:** NFR-API-3, NFR-API-4, NFR-API-5, NFR-CODE-2, NFR-TEST-1, NFR-TEST-3, FR-ADM-10
- **Decisions:** A-13, 06b "Rules made explicit" (check order 404 → 403 → 422 → 409)

## Touches
- **Files:** `apps/api/src/shared/{errors,validation,pagination,live}/`, `apps/api/test/{app,factories,matrix,problem}.ts`
- **Routes:** none
- **Tables:** all (read only, via helpers and factories)

## Read first
- `docs/brainstorming/LEARNINGS.md` (all of it)
- `docs/brainstorming/CONVENTIONS.md` (the IDs above)
- `docs/brainstorming/07-test-strategy.md` (how to test, what is `@critical`)
- `docs/brainstorming/06b-api-contract.md` (errors, rules made explicit)
- `docs/brainstorming/05-architecture.md` (shared module)

## Dependencies
- **Needs done:** 04, 05
- **Parallel:** Beside 02, 03, 08, 09.

## Acceptance tests
- [ ] Filter: `AppError('course_not_found',404)` → problem+json with stable `code`; zod failure → 422 `validation_failed` + `errors[]`; thrown `Error` → 500 with no stack in the body.
- [ ] Cursor: round-trip, `limit=0` and `limit=101` → 422, a tampered cursor → 422.
- [ ] Live helpers: a video under a deleted chapter is hidden; an in-video quiz of a deleted video is hidden.
- [ ] Factories create a full course tree in one call.
- [ ] `Clock` override moves time forward without sleeping.
- [ ] Matrix runner: a dummy row with the wrong expected status fails (prove once, remove).

## CI-critical tests (tag `@critical`)
These acceptance tests run in permanent CI on every push. Tag them exactly as written in [`docs/brainstorming/07-test-strategy.md`](../07-test-strategy.md) §6:
- the matrix runner itself (it carries all 41 × 3 rows)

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
- `feat(api): add business error and problem filter`
- `feat(api): add zod validation pipe`
- `feat(api): add cursor pagination helper`
- `feat(api): add live content query helpers`
- `test(api): add testcontainers harness and factories`

## Learnings rule
- **Before:** read `docs/brainstorming/LEARNINGS.md` from top to bottom.
- **After:** append one entry per finding: `### 06 · <date> · <title>`, what happened, the fix, which later tasks it affects.
- **A finding changes a later spec?** Edit that spec and add `> Changed by task 06: …` at its top.
- **It touches a LOCKED doc** (requirements, conventions, data model, API contract, UI design, assumptions)? Don't edit it. Add it under **Needs Mehdi** at the top of `docs/brainstorming/LEARNINGS.md`, then continue with the safest reading.
