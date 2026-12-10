# 07 · Test strategy

**Status:** PROPOSED, waiting for Mehdi's OK. It amends the locked roadmap: every task spec now links here.

> **Amended by Mehdi on 2026-12-09** (to save time and usage): tasks run a scoped check (`pnpm verify:task`) instead of the full suite; the full suite runs at fixed points. See §2 "Scoped check". What is tested does not change: every critical area keeps all its tests and no test the brief asks for is removed.

Mehdi's two rules:
1. **Locally:** every implementation comes with its tests. A task without tests for what it adds is not done.
2. **Permanent CI:** only the high-risk parts and workflows, tagged `@critical`.

The brief (§8) still asks for green tests on **every** route (matrix, happy path, validation error). So the full suite exists, runs locally on every task, and runs once more before submission (task 36). CI just doesn't run all of it on every push.

## 1. Pyramid

| Level | What | Tool | Where | Speed |
|---|---|---|---|---|
| **Unit** | Pure functions: progression, scoring, snapshot, eligibility, policies, cursor, error map, web logic (seek clamp, report queue, upload checks) | Vitest, no I/O | `*.spec.ts` beside the code | ms |
| **Integration** | Every route through the real Nest app (guard, zod pipe, filter, service, SQL) on real Postgres 17 + Valkey (+ MinIO for media) | Vitest + Testcontainers + supertest | `*.int.spec.ts` beside the controller | seconds |
| **E2E** | The one learner journey: watch, quiz, progress saved, plus axe on player and quiz | Playwright on the compose stack + seed | `apps/web/e2e/` | ~1 min |

No component tests and no extra e2e journeys: the brief asks for one e2e, and UI logic worth testing is pulled into pure functions or hooks and unit-tested. Screens are checked visually with Playwright screenshots (local only, `e2e/screens/`, tag `@local`), not asserted.

## 2. Local: tests over each implementation

Every task writes tests for each behaviour it adds:
- **Pure rule** → unit tests for each rule and edge case (examples from the brief written as tests).
- **Route** → integration tests: its 3 permission-matrix rows, the happy path, one validation error, and one test per business rule / error code it can return. Responses checked against the contract zod schema.
- **Job** → run twice, same result.
- **Migration** → the constraint it adds is tested on the migrated DB.
- **Web logic** → unit tests for the extracted pure functions or hooks.
- **Screen** → screenshot run at 1280 and 375 px (`@local`).

Before a task is marked done: `pnpm verify:task` (scoped check, below). The manager loop runs it again as its final check.

### Scoped check (amended 2026-12-09)
1. **Quiet output:** Vitest `dot` reporter (only failures are printed), Nest logger off in tests. No `--bail`: every failure shows in one run.
2. **While coding:** quick `tsc` / `pnpm typecheck` only.
3. **At the end, once:** lint, typecheck, convention checks, generated files clean; then the task's own tests, the related tests (`vitest related` on changed files), every `*.int.spec.ts` of each API module it touched, the full permission matrix when API code changed, and the route-coverage test (`routes.spec.ts`, "every operation has a matrix row"), which always runs.
4. **Full suite (`pnpm verify`)** when the task touches migrations, the TypeSpec contract, the API kernel (`apps/api/src/shared`, auth module, app/worker modules), `apps/api/test/` (matrix, factories, helpers) or root config; and at three points: end of task 18, end of task 32, task 36. `verify:task` switches to the full suite by itself for those paths; the loop sets `FULL=1` for 18, 32, 36.
5. **Screens:** screenshots only for the screen being built. A task that edits shared UI (layout, shared components, shared states) re-shoots all screens. The e2e runs only in tasks 34 and 36 (and in CI).
6. **Table-driven tests** (`it.each`) for similar cases, keeping the same cases.
7. **No container reuse** between runs: one Postgres + Valkey (+ MinIO) per run, as in §5.
8. Every critical area in §3 keeps all its tests; no test the brief asks for is removed.

## 3. CI: high-risk only (`@critical`)

`pnpm verify:ci` on every push: lint, typecheck, convention checks, generated files clean, `pnpm test:critical`, e2e. A manual `workflow_dispatch` job runs the full suite (`pnpm verify` + e2e) on demand and before submission.

| # | Critical area | Why it's high risk | Tests (task) |
|---|---|---|---|
| 1 | Progression engine | Graded #2; the grader calls the API directly | all unit tests (08); through HTTP: 2× cap, duplicate / out-of-order seq, concurrent reports, `quiz_not_answered` cap, 90 % (16) |
| 2 | Scoring + no answer leak | Graded #3; one leaked `isCorrect` is visible in devtools | scoring unit tests (09); contract test: no `isCorrect` in learner schemas (05); deep scan of quiz GET/POST responses (17) |
| 3 | Permission matrix + draft invisibility | Graded #3; every route × 3 roles | generated matrix for all 41 routes + route test (07); draft by id → 404 (15); archived visibility (15) |
| 4 | Attempt snapshot / history | Graded #1 (§3.5) | edit/delete question → old snapshot unchanged (13, 17) |
| 5 | Publish gate + certificate eligibility | Brief rules (§3.3, §4.8) | publish blocked by unready video (10); eligibility unit tests (09); job twice → one certificate, public page without email (14) |
| 6 | Idempotency-Key | Annex rule, double click | same key → one attempt; reused key → 409 (17) |
| 7 | Contract, generated files, conventions | Cheapest slips to spot | `pnpm gen` + `git diff --exit-code`, grep checks, schema test (FK indexes, `deleted_at`, no enum) and key constraints (04), commit-msg format |
| 8 | The learner journey | §8 e2e; also proves H.264 playback and a11y | `learner.spec.ts` + axe + keyboard-only quiz (34) |

| 9 | Learner data isolation | Edtech privacy (FERPA-style "only the learner and staff see a learner's record"); OWASP top risk is broken access control, and a role matrix alone doesn't catch learner A acting on a course they're not in | not enrolled → playback / progress / quiz GET / submit refused (16, 17); progress or attempt can't attach to another course's enrolment (16, 17) |
| 10 | Learning records survive content changes | Edtech record integrity (§3.6): deleting content must never erase a learner's progress or attempts | delete video / chapter / quiz → progress and attempts still there; deleted items leave % and eligibility (11, 15) |

**Edtech check (2026-12-08).** Compared with how LMS teams prioritise (assessment integrity, progress accuracy, credential validity, learner privacy and role isolation, accessibility, the core journey) and with NFR-EDU-1…10:
- Added rows 9 and 10 above, plus three tests inside existing rows: `answers_mismatch` (row 2, can't score with another quiz's options), certificate code format + non-sequential (row 5, NFR-EDU-2, credential can't be guessed), and a keyboard-only pass through the quiz inside the e2e (row 8, NFR-EDU-6; axe alone misses keyboard traps).
- Kept local only, on purpose: signed-URL lifetime (NFR-EDU-5, a config value, rarely regresses), login rate limit (NFR-EDU-9), stats formulas (NFR-EDU-8), offline retry (NFR-EDU-7), attempt timestamps beyond the DB constraint (NFR-EDU-1, already in row 7).
- Nothing removed: each existing row maps to a graded criterion (§9).

Everything else (admin CRUD happy paths, reorder, media, stats, screens) runs locally on every task and in the full run, not on every push.

## 4. Permission matrix, generated

One table drives 123 tests (41 routes × 3 roles) instead of hand-written ones:

```ts
// apps/api/test/matrix.ts
export const routes: RouteCase[] = [
  { op: 'getCourse', access: 'learner', request: (f) => get(`/v1/courses/${f.publishedCourse.id}`) },
  // one line per OpenAPI operation
];
```
- `access` ∈ `public | user | learner | admin` gives the expected status per role (06b legend): admin route → anon 401, learner 403, admin 2xx; learner route → anon 401, admin 403, learner 2xx; user → anon 401, both 2xx; public → all 2xx.
- `request(fixtures)` builds a **valid** request from shared fixtures, so the 2xx row also proves the happy path is reachable.
- `matrix.int.spec.ts` loops over the table. The **route test** fails if an OpenAPI operation or a Nest handler has no row, or a handler has neither `@Permission` nor `@Public` (R-AU-02, R-TS-01).
- Mutating routes (DELETE, publish…) get fresh fixtures per row so rows don't depend on each other.

Nominal and validation tests stay in each module's `*.int.spec.ts`, written by the task that builds the route.

## 5. Data, time and isolation

- **Factories** (`apps/api/test/factories.ts`, R-TS-05): builders that insert through Kysely with UUIDv7 and unique values, e.g. `course().published().withChapter(c => c.video({ duration: 60 }).quizAt(30))`, `learner()`, `enrol(l, c)`, `report(...)`, `attempt(...)`. No shared mutable fixtures, no SQL dumps.
- **Containers:** one Postgres + Valkey (+ MinIO) per test run (Vitest `globalSetup`), migrated once with dbmate. Tests create their own data and only assert on it; stats tests use their own course so global rows don't bleed in. Valkey keys are flushed per file.
- **Time:** a `Clock` provider (task 06) that tests override, so "15 s elapsed" is set, never slept. Pure functions take `now` as an argument.
- **Contract checks:** `expectContract(res, op)` parses every 2xx body with the generated zod schema (R-TS-04); `expectProblem(res, code)` checks problem+json and the stable code.
- **E2E data:** the seed (task 33), using the fresh learner, so the journey is repeatable.

## 6. Naming and tags

- Files: `*.spec.ts` (unit), `*.int.spec.ts` (integration), `e2e/*.spec.ts` (Playwright).
- Test names describe the rule, in English: `credits at most 2× the elapsed time`.
- Tag: `@critical` at the end of the `describe` or `it` title (Vitest filters by name: `-t @critical`); Playwright uses `{ tag: '@critical' }`. `@local` for screenshot runs. A test is tagged critical only if it belongs to a row of the table in §3.

## 7. Commands

| Command | Runs | When |
|---|---|---|
| `pnpm test` | all unit + integration | locally, any time |
| `pnpm test:unit` / `pnpm test:int` | one level | while coding |
| `pnpm test:related` | Vitest `related` on changed files | while coding |
| `pnpm test:critical` | unit + integration tagged `@critical` | CI on every push |
| `pnpm test:e2e` | Playwright `@critical` (the journey + axe) | CI, before submit |
| `pnpm test:screens` | Playwright `@local` screenshots | UI tasks |
| `pnpm verify:task` | lint, typecheck, checks, gen clean once + scoped tests (§2) | every task's DoD (full suite by itself for shared code) |
| `pnpm verify` | lint, typecheck, checks, gen clean, `pnpm test` | shared-code tasks, end of 18 and 32, task 36 |
| `pnpm verify:ci` | lint, typecheck, checks, gen clean, `test:critical`, `test:e2e` | CI on every push |

## 8. Before submission (task 36)

Full run on a fresh clone: `pnpm verify` + `pnpm test:e2e` green, and the manual CI full job green once. README's "Run the tests" section lists `pnpm test`, `pnpm test:critical`, `pnpm test:e2e`, and says integration tests need Docker.
