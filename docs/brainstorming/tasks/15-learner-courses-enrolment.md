# 15 · Learner catalogue, course page, enrolment, my courses

**Status:** done · **Lane:** D · learner API · **Size:** M

## Goal
Learners browse published courses, see a course outline with their progress and next action, enrol idempotently, and list their courses with what's left (§4.1, §4.2, §4.7).

## Scope
- Policies (`learning/policies.ts`, tested alone): `isVisible(course, enrollment)` (published, or archived + enrolled, D-04), `isEnrolled`.
- `GET /v1/courses` (published, newest first, cursor, signed cover URL, my enrolment + % if any); `GET /v1/courses/{courseId}` (outline, %, next action P-09, what's left L3, certificate code or pending state); draft/deleted/not visible → 404 `course_not_found`.
- `POST /v1/courses/{courseId}/enrollment` idempotent (`ON CONFLICT DO NOTHING`, 200 same body); archived → 409 `course_not_published`.
- `GET /v1/me/courses` with %, next action, `remainingVideos`, `remainingRequiredQuizzes`, `lastActivityAt`, certificate state; re-enqueue the certificate job if eligible without one (D-07).

## Out of scope
- Playback and progress (16)
- Quiz (17)
- Screens (21, 22, 23)

## Mockup
None: no screen in this task.

## ⚠️ Strict rules: must be fully respected
These rules are not suggestions. Breaking one is a defect even if the feature works, and the task is **not done**.
Read each ID in [`docs/brainstorming/CONVENTIONS.md`](../CONVENTIONS.md) before writing code (don't copy the text here, follow it there). If a rule seems to block the task, stop, write it under **Needs Mehdi** in `docs/brainstorming/LEARNINGS.md`, and never bend the rule.

- **Every task:** R-ST-04, R-ST-05, R-NM-01, R-CD-01, R-CD-02, R-CD-03, R-GT-01, R-GT-02, R-GT-03, R-GT-04, R-GT-05
- **This task:** R-AU-04, R-AU-02, R-API-04, R-API-05, R-API-09, R-DB-07, R-MD-02, R-ED-05, R-TS-01, R-TS-03, R-TS-04, R-TS-05

## Implements
- **Requirements:** FR-LRN-1, FR-LRN-2, FR-LRN-3, FR-LRN-11, FR-PRG-7, NFR-SEC-2
- **Decisions:** D-04, D-05, A-14, A-21, A-22, A-27, P-09, P-14, 06c L1–L5

## Touches
- **Routes:** GET `/v1/courses`; GET `/v1/courses/{courseId}`; POST `/v1/courses/{courseId}/enrollment`; GET `/v1/me/courses` (all 🎓)
- **Errors:** `course_not_found`, `course_not_published`, `validation_failed`
- **Tables:** courses, chapters, videos, quizzes, enrollments, video_progress, quiz_attempts, certificates (read); enrollments (insert)
- **Files:** `apps/api/src/modules/learning/{catalog,courses,enrollments}.*`, `learning/policies.ts` + specs

## Read first
- `docs/brainstorming/LEARNINGS.md` (all of it)
- `docs/brainstorming/CONVENTIONS.md` (the IDs above)
- `docs/brainstorming/07-test-strategy.md` (how to test, what is `@critical`)
- `docs/brainstorming/06b-api-contract.md` learner rows
- `docs/brainstorming/ASSUMPTIONS.md` D-04, D-05, A-21, A-27, P-09

## Dependencies
- **Needs done:** 05, 06, 07, 08, 14
- **Parallel:** Beside 16, 17, 18 (different files).

## Acceptance tests
- [ ] Matrix: anonymous → 401 `unauthenticated` · admin → 403 `forbidden` · learner → 2xx (each of the 4 routes)
- [ ] Nominal: catalogue lists 2 published courses newest first with cursor; course page returns outline, %, next action; enrol twice → one row, same 200 body.
- [ ] Validation: `limit=0` → 422; non-UUID course id → 422.
- [ ] Business: draft course by id → 404 `course_not_found` (not 403).
- [ ] Business: archived course: enrolled → visible; not enrolled → 404; enrol → 409 `course_not_published`.
- [ ] Business: deleted video not in outline nor in %.
- [ ] Business: policy functions unit-tested alone (R-AU-04).
- [ ] Business: course page / catalogue responses never include `isCorrect` or storage keys.
- [ ] Every 2xx response body parses with its contract zod schema (R-TS-04).

## CI-critical tests (tag `@critical`)
These acceptance tests run in permanent CI on every push. Tag them exactly as written in [`docs/brainstorming/07-test-strategy.md`](../07-test-strategy.md) §6:
- draft course by id → 404 (not 403)
- archived course visibility (enrolled vs not)
- no `isCorrect` or storage keys in responses
- deleted video leaves the outline and the %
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
- `feat(learning): add catalogue and course page`
- `feat(learning): add idempotent enrolment`
- `feat(learning): add my courses with next action`
- `test(learning): cover learner course routes and policies`

## Learnings rule
- **Before:** read `docs/brainstorming/LEARNINGS.md` from top to bottom.
- **After:** append one entry per finding: `### 15 · <date> · <title>`, what happened, the fix, which later tasks it affects.
- **A finding changes a later spec?** Edit that spec and add `> Changed by task 15: …` at its top.
- **It touches a LOCKED doc** (requirements, conventions, data model, API contract, UI design, assumptions)? Don't edit it. Add it under **Needs Mehdi** at the top of `docs/brainstorming/LEARNINGS.md`, then continue with the safest reading.
