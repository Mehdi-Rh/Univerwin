# Tests

**In short:** 75 Vitest files and 2 Playwright end-to-end files protect the rules that are graded: anti-skip, scoring without leaking answers, roles, history and certificates. Every API route is tested for anonymous, learner and admin callers. Integration tests run on real Postgres, Valkey and MinIO. All tests pass locally. CI has never run on GitHub because of an account billing lock, so the same CI commands were run locally and passed.

## What runs, and when

| Set | Command | What | Time (local, 2026-12-10) |
|---|---|---|---|
| Everything | `pnpm test` | 47 unit files + 28 integration files (1117 tests in the last full run) | 93–163 s |
| High-risk only | `pnpm test:critical` | Tests tagged `@critical`: 25 files, 256 tests | 27 s |
| End-to-end | `pnpm test:e2e` | One learner journey in a real browser | 1.5 min |
| CI | `pnpm verify:ci` | Lint, types, convention checks, generated files, high-risk tests, end-to-end | 189 s |

Integration tests start their own containers (Testcontainers), so Docker must run. Details: [Test sets](../annex/tests-details.md#test-sets).

## What is protected

1. **Anti-skip.** The server credits at most 2× real time, ignores duplicate or late reports, never double-credits two reports at the same time, and stops at an unanswered quiz.
2. **No answer leak.** Learner responses never contain the right answer. A test scans the quiz responses, and a contract test checks the learner schemas.
3. **Roles.** One table lists all 41 routes. Each route is called as anonymous, learner and admin, and must answer the expected status. A test fails if a route has no row.
4. **History.** Editing a question after an attempt leaves the attempt's snapshot (frozen copy) unchanged. Deleting a video or chapter keeps learners' progress.
5. **Certificates.** Running the job twice still gives one certificate. The public page shows no email. Codes are random, not sequential.
6. **Double click.** The same `Idempotency-Key` creates one quiz attempt; a reused key with another body is refused.
7. **Learner isolation.** A learner who is not enrolled cannot watch, report progress or answer a quiz in that course.

Each point maps to a "critical area": [Critical areas](../annex/tests-details.md#critical-areas).

## The end-to-end journey

One Playwright test plays the real product: a learner logs in, enrols, watches at 2× until the player stops at the quiz, answers with the keyboard only, continues, pauses and reloads. Position, credit and course % are kept. An accessibility check (axe) runs on the lesson, the quiz and its feedback. Details: [End-to-end](../annex/tests-details.md#end-to-end).

## How a test is written

- Data comes from factories (small builders), never from shared fixtures.
- Time is set through a clock, never waited for.
- Every successful response is checked against the contract's schema; every error against its stable code.
- Rules are pure functions (no database), so their unit tests run in milliseconds.

Details: [How tests are built](../annex/tests-details.md#how-tests-are-built).

## Limits

- CI on GitHub never ran (account billing lock). Proof instead: the same commands passed locally on macOS. Linux is not proven yet.
- There is one end-to-end journey, as the brief asks. Admin screens have screenshot tests, but they run only locally, with the Docker app stopped.
- There is no automatic visual comparison with the mockup; screenshots are reviewed by eye.
- An extra H.264 playback test from the first day is still in CI, waiting for a decision.

Details: [Known gaps](../annex/tests-details.md#known-gaps).
