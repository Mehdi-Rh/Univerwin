# Tests: details

Annex of the [tests one-pager](../one-pagers/tests.md). The full list of test files with their IDs (U-, I-, E-, S-) is in the [test plan for agents](../for-ai/strategy/test-plan.md#test-id-catalogue).

## Test sets

| Set | Command | Content | Runs where | Time |
|---|---|---|---|---|
| Unit | `pnpm test:unit` | 47 files: pure rules (progression, scoring, eligibility, policies, cursor), web logic, contract checks, script checks | Locally | Part of `pnpm test` |
| Integration | `pnpm test:int` | 28 files: every route through the real Nest app on real Postgres 17, Valkey and MinIO (Testcontainers + supertest) | Locally | Part of `pnpm test` |
| All Vitest | `pnpm test` | Unit + integration | Locally; CI manual run | 93 s, 103 s, 111 s, 134 s and 163 s in five local runs on 2026-12-10 (1117 tests in the last one) |
| High-risk | `pnpm test:critical` | Vitest tests whose title ends with `@critical` | CI on every push | 27 s (local) |
| End-to-end | `pnpm test:e2e` | Playwright tests tagged `@critical` (one journey) | CI on every push | 1.5 min (local) |
| H.264 check | `pnpm --filter @univerwin/web exec playwright test e2e/h264.spec.ts` | Checks the seed videos play in Chrome | CI, last step | 6.5 s, 3 tests (local) |
| Screens | `pnpm test:screens` | 14 Playwright files: screenshots at 1280 and 375 px plus screen checks | Locally only | 202 s, 145 tests (2026-12-10), with the Docker app stopped |
| Full check | `pnpm verify` | Lint, types, convention checks, generated files, `pnpm test` | Locally | Not timed alone |
| CI check | `pnpm verify:ci` | Lint, types, checks, generated files, high-risk, end-to-end | CI on every push | 189 s (local) |

**CI on GitHub.** The workflow (`.github/workflows/ci.yml`) has one run, on 2026-12-10, and it did not start: "the account is locked due to a billing issue". The same two CI commands were run locally on 2026-12-10 (commit `2c21e30`, macOS, Node 24.5, Docker 28.5): `pnpm verify:ci` exit 0 in 189 s, then the H.264 check, 3 passed.

## Critical areas

A test is tagged `@critical` only if it belongs to one of these areas.

| # | Area | Protects | Main test files |
|---|---|---|---|
| C1 | Progression engine | 2× cap, duplicates and order, concurrent reports, quiz stop, 90 % rule | `learning/progression.spec.ts`, `learning/progress.int.spec.ts` |
| C2 | Scoring and no answer leak | All-or-nothing scoring, best score, no "correct" flag to learners | `assessment/scoring.spec.ts`, `contracts/test/no-answers.spec.ts`, `assessment/quizzes.int.spec.ts` |
| C3 | Permissions and drafts | 41 routes × 3 roles; draft → 404; archived only for enrolled learners | `test/matrix.int.spec.ts`, `src/routes.spec.ts`, `learning/courses.int.spec.ts` |
| C4 | Attempt history | Snapshot unchanged after a question edit | `content/questions.int.spec.ts`, `assessment/quizzes.int.spec.ts` |
| C5 | Publish gate and certificates | Unready video blocks publishing; one certificate; no email on the public page | `content/courses.int.spec.ts`, `certificates/*.spec.ts` |
| C6 | Idempotency | One attempt per key; reused key with another body → 409 | `shared/idempotency/idempotency.int.spec.ts` |
| C7 | Contract and schema | Every route in the contract; FK indexes, no enums, constraints | `contracts/test/contract.spec.ts`, `shared/db/schema.int.spec.ts` |
| C8 | Learner journey | Watch, quiz, progress kept, accessibility | `apps/web/e2e/learner.spec.ts` |
| C9 | Learner isolation | Not enrolled → 403; no report on another course's enrolment | `learning/playback.int.spec.ts`, `learning/progress.int.spec.ts` |
| C10 | Records survive deletes | Delete chapter or video → progress and attempts kept | `content/chapters.int.spec.ts`, `content/videos.int.spec.ts` |

Paths are under `apps/api/src/modules/` unless they start with `test/`, `src/`, `shared/` (under `apps/api/`), `contracts/` (under `packages/`) or `apps/`.

## Permission matrix

`apps/api/test/matrix.ts` has one row per API operation: 41 rows (29 admin, 8 learner, 2 any logged-in user, 2 public). Each row gives the access level and builds a valid request. The test calls it three times:

| Access level | Anonymous | Learner | Admin |
|---|---|---|---|
| admin | 401 | 403 | 2xx |
| learner | 401 | 2xx | 403 |
| any logged-in user | 401 | 2xx | 2xx |
| public | 2xx | 2xx | 2xx |

`routes.spec.ts` fails if an OpenAPI operation or a Nest handler has no row, or if a handler has neither a permission nor the public marker.

## End-to-end

`apps/web/e2e/learner.spec.ts`, one test in four steps:
1. Log in as Lina (the seed learner who has not started "Sécurité des données"), open the course, enrol.
2. Play at 2× until the player stops at the quiz.
3. Answer with Tab, Space and Enter; check the feedback; check that focus goes back to the player.
4. Play past the quiz, pause, reload: position, credit and course % are kept.

Axe (an accessibility checker) must find no serious or critical issue. The test starts its own compose project (`univerwin-e2e`, ports 18280, 19280, 19281) and removes it after, so every run starts from a fresh seed.

## How tests are built

- **Factories** (`apps/api/test/factories.ts`) insert test data with unique values.
- **Containers:** one Postgres, Valkey and MinIO per run, migrated once (`apps/api/test/global-setup.ts`).
- **Clock:** a `Clock` provider that tests replace, so "15 s later" is set, not waited for.
- **Contract checks:** `expectContract` parses each 2xx body with the generated zod schema; `expectProblem` checks the error format and its code.
- **Names** describe the rule in English, for example `credits at most 2 × elapsed time`.

## Known gaps

| Gap | Why | Next step |
|---|---|---|
| CI never ran on GitHub | Account billing lock | Fix the account, run the workflow |
| Not proven on Linux | Only run on macOS so far | First GitHub run |
| Screens not in CI | Screenshots are for review, not assertions | Keep local |
| 4 screen tests fail while the Docker app runs | Some API calls are not faked and reach the real app on port 8080, which answers 401 | Stop the Docker app before `pnpm test:screens`; fake the missing calls |
| "Renvoyer le fichier" on an interrupted upload | The screen test checks only that the button is shown; the real server refuses the new file (409) | Decide the fix (accept `uploading` on the server, or hide the button), then test the click against the API |
| No automatic image comparison | Not in scope | Review by eye |
| H.264 check still in CI | Waiting for a decision | Remove or keep |
