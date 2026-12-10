# Test plan (for AI)

Purpose: which test sets exist, how long they take, what each test file protects, and the rules for adding tests. Last update: 2026-12-10.

- **Source:** [`07-test-strategy.md`](../../brainstorming/07-test-strategy.md) (amended by Mehdi 2026-12-09), checked against the repo on 2026-12-10. The ID catalogue below is generated from `git ls-files`, so it lists every test file.
- **Test IDs are per file** (U- unit, I- integration, E- end-to-end, S- screens). They are **not** written in the test names: Mehdi chose on 2026-12-10 not to rename tests. Use the catalogue to go from an ID to its file.
- **IDs follow the sorted file path.** When a test file is added or removed, regenerate the catalogue and keep old IDs where the file still exists (append new files at the end of their group).
- Requirements (FR-, NFR-) are in [requirements.md](requirements.md); decisions in [decisions.md](decisions.md).

## Rules

1. **Valuable tests only.** Every test protects a requirement, a decision or a convention. No component tests; UI logic worth testing is pulled into pure functions (`*-logic.ts`, `*-rules.ts`, `*-state.ts`) and unit-tested.
2. **Every implementation comes with its tests** (Mehdi's rule 1). A route gets its 3 permission-matrix rows, its happy path, one validation error, and one test per business rule or error code it can return.
3. **CI stays fast** (Mehdi's rule 2): on every push, only the `@critical` tests and the e2e. A test is tagged `@critical` only if it belongs to a row of [Critical areas](#critical-areas).
4. **Real infrastructure.** Integration tests use real Postgres 17, Valkey and MinIO through Testcontainers (one set per run, Vitest `globalSetup` in `apps/api/test/global-setup.ts`). Docker must run.
5. **Time is never slept.** A `Clock` provider (`apps/api/src/shared/clock.ts`) is overridden in tests; pure functions take `now` as an argument.
6. **Data from factories** (`apps/api/test/factories.ts`), never shared mutable fixtures or SQL dumps.
7. **Responses are checked against the contract:** `expectContract` parses 2xx bodies with the generated zod schema; `expectProblem` checks problem+json and the stable code.
8. **Never skip, delete or weaken a test** to make a run green. A test file is removed only with Mehdi's OK.
9. Test names describe the rule in English (`credits at most 2× the elapsed time`). Tag `@critical` at the end of the title (Vitest: `-t @critical`; Playwright: `{ tag: '@critical' }`); `@local` for screen runs.

## Test sets

| Set | Command | What runs | Where it runs | Measured time |
|---|---|---|---|---|
| Full unit + integration | `pnpm test` | 75 Vitest files (47 unit, 28 integration) | Locally; CI manual run | 93–163 s (five local runs, 2026-12-10; 1117 tests in the last one) |
| Critical | `pnpm test:critical` | Vitest tests with `@critical` in the title: 25 files, 256 tests | CI on every push | 27 s (local, 2026-12-10) |
| End-to-end | `pnpm test:e2e` | Playwright `@critical`: E-02 only. Starts its own compose project `univerwin-e2e` (ports 18280, 19280, 19281) and removes it after | CI on every push | 1.5 min (local, 2026-12-10, inside `verify:ci`) |
| H.264 spike | `pnpm --filter @univerwin/web exec playwright test e2e/h264.spec.ts` | E-01 (no tag, so not in `test:e2e`) | CI, last step | 3 tests in 6.5 s (local, 2026-12-10) |
| Screens | `pnpm test:screens` | Playwright `@local`: S-01…S-14. Screenshots into `docs/for-ai/design/screens/` plus some screen checks | Locally only, never in CI | 202 s, 145 tests (2026-12-10), with nothing answering on port 8080; see "Known weakness (screens)" |
| Full check | `pnpm verify` | lint, typecheck, convention checks (`pnpm check`), generated files clean (`pnpm check:gen`), `pnpm test` | Locally before a commit | TODO: confirm (not timed alone; the tests inside it take the "Full" time above) |
| CI check | `pnpm verify:ci` | lint, typecheck, checks, generated files, `test:critical`, `test:e2e` | CI on every push (`.github/workflows/ci.yml`) | 189 s locally (2026-12-10, exit 0). Never run on GitHub (see below) |
| Scoped check | `pnpm verify:task` | Static checks once, then the changed files' tests; full suite when shared code changed (`scripts/verify-task.sh`) | Build loop, per task | Varies |

**CI status (2026-12-10).** GitHub Actions has one run (commit `8dd87ed`) and it did not start: "the account is locked due to a billing issue". So no test has ever run on GitHub. The same commands were run locally on 2026-12-10 (commit `2c21e30`, macOS, Node 24.5, Docker 28.5): `pnpm verify:ci` exit 0 in 189 s, then the H.264 test, 3 passed. Not yet proven on a Linux runner.

**Fixed weakness (LD-09).** `scripts/verify-task.sh` used to chain the static checks with `&&` under `set -e`, so a failed lint did not stop it. Fixed on 2026-12-10 (commit `9a16efd`): one command per line. `scripts/verify-task.spec.ts` runs the script with a fake `pnpm` and checks that each failed static check stops it before any test.

**Known weakness (screens).** Some screen tests do not fake every API call. The Vite dev server forwards the others to http://localhost:8080. When the Docker app runs there, it answers 401 and the page goes to the login screen, so 4 tests fail: 3 in `foundations.spec.ts` (`/v1/me/courses` is not faked) and the quiz-marker test in `lesson.spec.ts` (`/v1/quizzes/q3` is not faked). With nothing on port 8080 all 145 pass (checked 2026-12-10 by pointing the proxy of copies of the 14 files to a closed port). Until fixed: stop the Docker app before `pnpm test:screens`. Fix (not done, needs Mehdi's OK): fake the missing calls, or block every call the test does not fake.

## Critical areas

From 07-test-strategy §3. Every `@critical` test belongs to one row.

| # | Area | Why it is high risk | Protects | Test IDs (critical tests in them) |
|---|---|---|---|---|
| C1 | Progression engine | Graded; the reviewer will call the API directly | FR-PRG-1…6, NFR-REL-1 | U-11 (`applyReport`, `courseProgress`); I-15 (2× cap, duplicate or older `clientSeq`, concurrent reports, `quiz_not_answered`) |
| C2 | Scoring and no answer leak | One leaked `isCorrect` is visible in devtools | FR-LRN-9, NFR-SEC-3, D-06 | U-02 (scoring, snapshot, best score); U-01 (`answersMatch`); U-42; I-02 (answers never leave the server, `answers_mismatch`); I-11, I-12 (no correct answers or storage keys) |
| C3 | Permission matrix and draft invisibility | Every route × 3 roles | NFR-SEC-1, FR-AUTH-3, FR-LRN-1, A-02, D-04 | U-15 (every operation has a matrix row); U-19 (access legend); I-26 (matrix, 41 routes); I-12 (draft → 404, archived for enrolled only); I-13 (archived → 409); I-03 (session) |
| C4 | Attempt snapshot and history | Graded data-model point (§3.5) | FR-ADM-9, A-12 | I-08 (protected history); I-02 (editing the question leaves the snapshot unchanged) |
| C5 | Publish gate and certificate | Brief rules §3.3, §4.8 | FR-ADM-2, FR-LRN-12, FR-PUB-1, NFR-EDU-2, NFR-EDU-3 | I-07 (processing video or empty course refused); U-07 (eligibility); U-06 (code format, not sequential); I-05 (job twice → one certificate; public response without email) |
| C6 | Idempotency-Key | Annex rule; double click | FR-LRN-10, NFR-REL-3 | I-21 (same key runs once; reused key with another body → 409); I-02 |
| C7 | Contract, generated files, schema | Cheapest slips for a reviewer to spot | NFR-API-1, NFR-API-4, NFR-DATA-2 | U-41 (routes and lists); I-19 (schema rules, constraints); plus `pnpm check:gen` and the commit-msg hook (not Vitest tests) |
| C8 | Learner journey | §8 e2e; proves H.264 playback and accessibility | NFR-TEST-4, NFR-EDU-6 | E-02 (enrol, watch at 2× to the quiz, answer by keyboard, reload keeps progress, axe clean) |
| C9 | Learner data isolation | Broken access control is the top web risk; the role matrix alone misses "learner A on a course they are not in" | NFR-SEC-2 | I-14, I-15 (not enrolled → 403 `not_enrolled`; cross-course report refused); I-02 (learner data isolation, `quiz_locked`) |
| C10 | Learning records survive content changes | Deleting content must never erase progress or attempts (§3.6) | FR-ADM-10, FR-PRG-7, A-13 | I-06 (delete chapter); I-10 (delete video); I-12 (deleted video leaves the outline and the %) |
| – | Valkey down | Requests must be refused, never let through | NFR-CONS-1 | I-04 |

Kept local on purpose (not `@critical`): signed URL lifetime (NFR-EDU-5), login rate limit (NFR-EDU-9), stats formulas (NFR-EDU-8, I-17), offline retry (NFR-EDU-7, U-36), admin CRUD happy paths, reorder, media (I-16), screens.

## Test ID catalogue

### Unit (U-)

Vitest, no I/O, beside the code.

| ID | File | First suite or test title | Has `@critical` |
|---|---|---|---|
| U-01 | `apps/api/src/modules/assessment/policies.spec.ts` | quizRefusal | yes |
| U-02 | `apps/api/src/modules/assessment/scoring.spec.ts` | scoring | yes |
| U-03 | `apps/api/src/modules/auth/abilities.spec.ts` | abilities | – |
| U-04 | `apps/api/src/modules/auth/cookie.spec.ts` | session cookie | – |
| U-05 | `apps/api/src/modules/auth/password.spec.ts` | password | – |
| U-06 | `apps/api/src/modules/certificates/certificate-code.spec.ts` | certificate code | yes |
| U-07 | `apps/api/src/modules/certificates/eligibility.spec.ts` | certificate eligibility | yes |
| U-08 | `apps/api/src/modules/content/policies.spec.ts` | course lifecycle (A-04) | – |
| U-09 | `apps/api/src/modules/learning/courses.outline.spec.ts` | course outline | – |
| U-10 | `apps/api/src/modules/learning/policies.spec.ts` | learning policies | – |
| U-11 | `apps/api/src/modules/learning/progression.spec.ts` | applyReport | yes |
| U-12 | `apps/api/src/modules/media/ffprobe.spec.ts` | ffprobe output | – |
| U-13 | `apps/api/src/modules/media/policies.spec.ts` | probeVerdict | – |
| U-14 | `apps/api/src/modules/stats/policies.spec.ts` | stats policies | – |
| U-15 | `apps/api/src/routes.spec.ts` | routes | yes |
| U-16 | `apps/api/src/shared/db/uuid.spec.ts` | newId | – |
| U-17 | `apps/api/src/shared/pagination/cursor.spec.ts` | cursor | – |
| U-18 | `apps/api/src/shared/validation/zod.pipe.spec.ts` | ZodPipe | – |
| U-19 | `apps/api/test/matrix.spec.ts` | matrix access legend | yes |
| U-20 | `apps/web/src/api/problem-messages.spec.ts` | problemMessages (P-11) | – |
| U-21 | `apps/web/src/api/useUpload.spec.ts` | putFile | – |
| U-22 | `apps/web/src/app/session.spec.ts` | safeNext | – |
| U-23 | `apps/web/src/features/admin/home-logic.spec.ts` | admin home logic | – |
| U-24 | `apps/web/src/features/admin/new-course-logic.spec.ts` | new course logic | – |
| U-25 | `apps/web/src/features/auth/login-logic.spec.ts` | validateLogin | – |
| U-26 | `apps/web/src/features/builder/builder-logic.spec.ts` | chapterSummary | – |
| U-27 | `apps/web/src/features/builder/quiz-form.spec.ts` | placing the quiz from the preview (P-06) | – |
| U-28 | `apps/web/src/features/builder/upload-rules.spec.ts` | videoRefusal (checked before any request) | – |
| U-29 | `apps/web/src/features/certificates/certificate-code.spec.ts` | certificate code | – |
| U-30 | `apps/web/src/features/courses/course-format.spec.ts` | formatDuration | – |
| U-31 | `apps/web/src/features/courses/my-courses.spec.ts` | splitMyCourses | – |
| U-32 | `apps/web/src/features/courses/outline-state.spec.ts` | outlineStats / statsText | – |
| U-33 | `apps/web/src/features/learners/learners-logic.spec.ts` | learnersQuery | – |
| U-34 | `apps/web/src/features/player/lesson-state.spec.ts` | lesson state | – |
| U-35 | `apps/web/src/features/player/player-rules.spec.ts` | player rules | – |
| U-36 | `apps/web/src/features/player/report-queue.spec.ts` | report queue | – |
| U-37 | `apps/web/src/features/quiz/quiz-rules.spec.ts` | toggleOption | – |
| U-38 | `apps/web/src/features/stats/stats-logic.spec.ts` | biggestDrop and its sentence | – |
| U-39 | `apps/web/src/ui/toast-store.spec.ts` | toast store | – |
| U-40 | `apps/web/src/ui/ui.spec.ts` | nextSort | – |
| U-41 | `packages/contracts/test/contract.spec.ts` | routes and lists | yes |
| U-42 | `packages/contracts/test/no-answers.spec.ts` | correct answers never reach the browser | yes |
| U-43 | `scripts/check-css.spec.ts` | check-css | – |
| U-44 | `scripts/check-migrations.spec.ts` | check-migrations | – |
| U-45 | `scripts/commit-msg.spec.ts` | commit-msg hook | – |
| U-46 | `scripts/docs-links.spec.ts` | doc links | – |
| U-47 | `scripts/verify-task.spec.ts` | verify-task stops at the first failed static check (LD-09) | – |

### Integration (I-)

Vitest + Testcontainers (real Postgres, Valkey, MinIO) + supertest through the real Nest app.

| ID | File | First suite or test title | Has `@critical` |
|---|---|---|---|
| I-01 | `apps/api/src/entrypoints.int.spec.ts` | entry points | – |
| I-02 | `apps/api/src/modules/assessment/quizzes.int.spec.ts` | learner quizzes | yes |
| I-03 | `apps/api/src/modules/auth/auth.int.spec.ts` | auth | yes |
| I-04 | `apps/api/src/modules/auth/valkey-down.int.spec.ts` | Valkey down | yes |
| I-05 | `apps/api/src/modules/certificates/certificates.int.spec.ts` | certificates: issue job and public check | yes |
| I-06 | `apps/api/src/modules/content/chapters.int.spec.ts` | admin chapters | yes |
| I-07 | `apps/api/src/modules/content/courses.int.spec.ts` | admin courses | yes |
| I-08 | `apps/api/src/modules/content/questions.int.spec.ts` | admin questions | yes |
| I-09 | `apps/api/src/modules/content/quizzes.int.spec.ts` | admin quizzes | – |
| I-10 | `apps/api/src/modules/content/videos.int.spec.ts` | admin videos | yes |
| I-11 | `apps/api/src/modules/learning/catalog.int.spec.ts` | learner catalogue | yes |
| I-12 | `apps/api/src/modules/learning/courses.int.spec.ts` | learner course page | yes |
| I-13 | `apps/api/src/modules/learning/enrollments.int.spec.ts` | learner enrolment and my courses | yes |
| I-14 | `apps/api/src/modules/learning/playback.int.spec.ts` | GET /v1/videos/{videoId}/playback | yes |
| I-15 | `apps/api/src/modules/learning/progress.int.spec.ts` | POST /v1/videos/{videoId}/progress | yes |
| I-16 | `apps/api/src/modules/media/media.int.spec.ts` | media uploads and probe job | – |
| I-17 | `apps/api/src/modules/stats/stats.int.spec.ts` | admin stats | – |
| I-18 | `apps/api/src/seed/seed.int.spec.ts` | seed | – |
| I-19 | `apps/api/src/shared/db/schema.int.spec.ts` | schema rules | yes |
| I-20 | `apps/api/src/shared/errors/problem.filter.int.spec.ts` | problem filter | – |
| I-21 | `apps/api/src/shared/idempotency/idempotency.int.spec.ts` | Idempotency | yes |
| I-22 | `apps/api/src/shared/live/live-content.int.spec.ts` | live content helpers | – |
| I-23 | `apps/api/src/shared/pagination/cursor.int.spec.ts` | cursor pagination | – |
| I-24 | `apps/api/test/app.int.spec.ts` | test app | – |
| I-25 | `apps/api/test/factories.int.spec.ts` | factories | – |
| I-26 | `apps/api/test/matrix.int.spec.ts` | permission matrix | yes |
| I-27 | `compose.int.spec.ts` | docker compose stack | – |
| I-28 | `scripts/lint-rules.int.spec.ts` | lint rules | – |

### End-to-end (E-)

Playwright on the compose stack with the seed.

| ID | File | First suite or test title | Has `@critical` |
|---|---|---|---|
| E-01 | `apps/web/e2e/h264.spec.ts` | seed media has clips to play | – |
| E-02 | `apps/web/e2e/learner.spec.ts` | a learner enrols, watches to the quiz, answers it by keyboard, and progress is kept after reload (axe clean) | yes |

### Screens (S-)

Playwright `@local`, one file per screen, run with `pnpm test:screens`. Screenshots go to `docs/for-ai/design/screens/`. Not in CI.

| ID | File | First suite or test title | Has `@critical` |
|---|---|---|---|
| S-01 | `apps/web/e2e/screens/admin-home.spec.ts` | shows 4 indicators with counts and the course table | – |
| S-02 | `apps/web/e2e/screens/builder-uploads.spec.ts` | ${file.name} is refused before any request | – |
| S-03 | `apps/web/e2e/screens/builder.spec.ts` | publish, then archive with a confirmation | – |
| S-04 | `apps/web/e2e/screens/catalogue.spec.ts` | empty and error states | – |
| S-05 | `apps/web/e2e/screens/certificate.spec.ts` | a badly shaped code is refused before any request | – |
| S-06 | `apps/web/e2e/screens/course.spec.ts` | course screenshots at ${viewport.width} px | – |
| S-07 | `apps/web/e2e/screens/foundations.spec.ts` | ${role} layout at ${viewport.width} px | – |
| S-08 | `apps/web/e2e/screens/home.spec.ts` | resume, En cours and Terminées with the next action | – |
| S-09 | `apps/web/e2e/screens/learners.spec.ts` | list matches the board at ${viewport.name} | – |
| S-10 | `apps/web/e2e/screens/lesson.spec.ts` | reload resumes at the last reported position | – |
| S-11 | `apps/web/e2e/screens/login.spec.ts` | admin lands on /admin, learner on /, Enter submits | – |
| S-12 | `apps/web/e2e/screens/quiz-drawer.spec.ts` | scrub to 1:05, "Placer le quiz ici" → atSecond 65 | – |
| S-13 | `apps/web/e2e/screens/quiz.spec.ts` | submit error ${code} goes through the code map | – |
| S-14 | `apps/web/e2e/screens/stats.spec.ts` | shows the board at ${viewport.name} | – |
