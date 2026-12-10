# 16 · Playback URL and progress reports

**Status:** done · **Lane:** D · learner API · **Size:** M

## Goal
The server credits watch time it can trust: a signed playback URL for enrolled learners only, and an order-safe, row-locked progress endpoint that uses the progression engine (§4.3, §5).

## Scope
- `GET /v1/videos/{videoId}/playback`: enrolled + visible course + ready video; signed URL valid max(15 min, 2 × duration); `resumeAt`, `creditedSeconds`, quiz markers `{quizId, atSecond, submitted}`; `not_enrolled` 403.
- `POST /v1/videos/{videoId}/progress` `{position (0…duration), clientSeq}`: one transaction: insert-if-missing, `SELECT … FOR UPDATE`, `applyReport` (task 08), update row and `enrollments.last_activity_at`; past an unsubmitted quiz → save credit up to `atSecond`, then 409 `quiz_not_answered` with `quizId`, `creditedSeconds`.
- On the report that completes a video → `certificates.checkAndEnqueue` after commit.

## Out of scope
- Player (24)
- Quiz submit (17)

## Mockup
None: no screen in this task.

## ⚠️ Strict rules: must be fully respected
These rules are not suggestions. Breaking one is a defect even if the feature works, and the task is **not done**.
Read each ID in [`docs/brainstorming/CONVENTIONS.md`](../CONVENTIONS.md) before writing code (don't copy the text here, follow it there). If a rule seems to block the task, stop, write it under **Needs Mehdi** in `docs/brainstorming/LEARNINGS.md`, and never bend the rule.

- **Every task:** R-ST-04, R-ST-05, R-NM-01, R-CD-01, R-CD-02, R-CD-03, R-GT-01, R-GT-02, R-GT-03, R-GT-04, R-GT-05
- **This task:** R-AU-04, R-AU-02, R-API-05, R-API-09, R-MD-02, R-ED-05, R-ED-10, R-ED-11, R-JB-01, R-TS-01, R-TS-03, R-TS-04

## Implements
- **Requirements:** FR-LRN-4, FR-LRN-5 (server side), FR-LRN-6, FR-PRG-1…6, NFR-REL-1, NFR-SEC-4, NFR-EDU-5, NFR-EDU-10, NFR-CONS-1
- **Decisions:** A-23, A-28…A-33, 05-architecture "Progress report", 06b deep review #1, #3

## Touches
- **Routes:** GET `/v1/videos/{videoId}/playback`; POST `/v1/videos/{videoId}/progress` (🎓)
- **Errors:** `video_not_found`, `not_enrolled`, `quiz_not_answered`, `validation_failed`, `service_unavailable`
- **Tables:** video_progress (upsert), enrollments (last_activity_at), videos, quizzes, quiz_attempts (read)
- **Files:** `apps/api/src/modules/learning/{playback,progress}.*` + specs

## Read first
- `docs/brainstorming/LEARNINGS.md` (all of it)
- `docs/brainstorming/CONVENTIONS.md` (the IDs above)
- `docs/brainstorming/07-test-strategy.md` (how to test, what is `@critical`)
- `docs/brainstorming/05-architecture.md` progress flow
- task 08 spec and code

## Dependencies
- **Needs done:** 05, 06, 07, 08, 12 (signed read helper), 14
- **Parallel:** Beside 15, 17, 18.

## Acceptance tests
- [ ] Matrix: anonymous → 401 `unauthenticated` · admin → 403 `forbidden` · learner → 2xx (both routes)
- [ ] Nominal: baseline then +15 s report after 15 s → ~15 s credited; resume returns last position; 90 % → completed and certificate check runs.
- [ ] Validation: position > duration → 422; negative → 422; missing clientSeq → 422.
- [ ] Business: +10 min claimed after 15 s → ≤ 30 s credited (brief example, through HTTP).
- [ ] Business: same clientSeq twice → second ignored, 200 with current state.
- [ ] Business: two concurrent reports → no double credit (row lock).
- [ ] Business: past an unsubmitted quiz → credit stops at `atSecond`, 409 `quiz_not_answered` with `quizId`.
- [ ] Business: not enrolled → 403 `not_enrolled`; draft course video → 404.
- [ ] Business: a report on a video of course B with an enrolment in course A is refused (cross-course check, 06a review #6).
- [ ] Business: signed URL host is the public endpoint and expires.
- [ ] Every 2xx response body parses with its contract zod schema (R-TS-04).

## CI-critical tests (tag `@critical`)
These acceptance tests run in permanent CI on every push. Tag them exactly as written in [`docs/brainstorming/07-test-strategy.md`](../07-test-strategy.md) §6:
- +10 min claimed after 15 s → ≤ 30 s credited
- duplicate / older clientSeq ignored
- concurrent reports → no double credit
- past an unsubmitted quiz → capped, `quiz_not_answered`
- not enrolled → 403, draft → 404
- a report can't touch another course's enrolment (cross-course check)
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
- `feat(learning): add playback url`
- `feat(learning): add progress reports with row lock`
- `test(learning): cover anti-skip through http`

## Learnings rule
- **Before:** read `docs/brainstorming/LEARNINGS.md` from top to bottom.
- **After:** append one entry per finding: `### 16 · <date> · <title>`, what happened, the fix, which later tasks it affects.
- **A finding changes a later spec?** Edit that spec and add `> Changed by task 16: …` at its top.
- **It touches a LOCKED doc** (requirements, conventions, data model, API contract, UI design, assumptions)? Don't edit it. Add it under **Needs Mehdi** at the top of `docs/brainstorming/LEARNINGS.md`, then continue with the safest reading.
