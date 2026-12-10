# 18 · Admin statistics routes

**Status:** done · **Lane:** C · admin API · **Size:** M

## Goal
The four admin stats views, computed by indexed SQL at read time from progress and attempts only (§3 stats).

## Scope
- `GET /admin/v1/courses`: list with per-course enrolled, active 7 d (D-01), completion rate (D-02), avg best score (D-03), `status` filter, cursor; plus `summary` {learners, active7d, avgCompletion, avgScore} (P-15).
- `GET /admin/v1/courses/{courseId}/stats`: chapter completion (A-15), quiz pass rate (A-16) + most-missed question from snapshots (A-17), video drop-off in 10 buckets (A-18).
- `GET …/learners`: cursor on (sort key, id), `sort=progress|lastActivity|name`, `order`; progress %, last activity, quizzes passed / total, avg best score.
- `GET …/learners/{userId}`: videos with credited % and completed, attempts with given answers from snapshots (most recent 100).

## Out of scope
- Stats screens (27, 31, 32)
- Cache or materialised views (A-20)

## Mockup
None: no screen in this task.

## ⚠️ Strict rules: must be fully respected
These rules are not suggestions. Breaking one is a defect even if the feature works, and the task is **not done**.
Read each ID in [`docs/brainstorming/CONVENTIONS.md`](../CONVENTIONS.md) before writing code (don't copy the text here, follow it there). If a rule seems to block the task, stop, write it under **Needs Mehdi** in `docs/brainstorming/LEARNINGS.md`, and never bend the rule.

- **Every task:** R-ST-04, R-ST-05, R-NM-01, R-CD-01, R-CD-02, R-CD-03, R-GT-01, R-GT-02, R-GT-03, R-GT-04, R-GT-05
- **This task:** R-ED-08, R-ED-10, R-API-04, R-AU-02, R-API-05, R-API-09, R-DB-07, R-TS-01, R-TS-03, R-TS-04, R-TS-05

## Implements
- **Requirements:** FR-STAT-1, FR-STAT-2, FR-STAT-3, FR-STAT-4, NFR-EDU-8, NFR-EDU-10
- **Decisions:** D-01, D-02, D-03, A-14…A-20, P-15, 06c A13–A16

## Touches
- **Routes:** GET `/admin/v1/courses`; GET `…/{courseId}/stats`; GET `…/learners`; GET `…/learners/{userId}` (🛠)
- **Errors:** `course_not_found`, `learner_not_found`, `validation_failed`
- **Tables:** all learning tables + content (read only)
- **Files:** `apps/api/src/modules/stats/**`

## Read first
- `docs/brainstorming/LEARNINGS.md` (all of it)
- `docs/brainstorming/CONVENTIONS.md` (the IDs above)
- `docs/brainstorming/07-test-strategy.md` (how to test, what is `@critical`)
- `docs/brainstorming/ASSUMPTIONS.md` D-01…D-03, A-14…A-20
- `docs/brainstorming/06b-api-contract.md` stats rows

## Dependencies
- **Needs done:** 05, 06, 07, 08
- **Parallel:** Beside 10–17.

## Acceptance tests
- [ ] Matrix: anonymous → 401 `unauthenticated` · learner → 403 `forbidden` · admin → 2xx (each of the 4 routes)
- [ ] Nominal: a factory cohort of 3 learners gives the exact numbers of the board-12 story (e.g. chapter 2 completion 1/3).
- [ ] Validation: `sort=foo` → 422; `limit=101` → 422.
- [ ] Business: active 7 d counts only progress or attempts within 7 days (fake clock).
- [ ] Business: avg score uses best score per (learner, quiz), not every attempt.
- [ ] Business: most-missed question comes from snapshots, so editing a question later doesn't change it.
- [ ] Business: drop-off buckets sum to the number of learners who started the video.
- [ ] Business: learners pagination stable across pages for each sort key.
- [ ] Business: `EXPLAIN` of each stats query uses an index (R-ED-10), one test or a LEARNINGS note.
- [ ] Every 2xx response body parses with its contract zod schema (R-TS-04).

## CI-critical tests (tag `@critical`)
These acceptance tests run in permanent CI on every push. Tag them exactly as written in [`docs/brainstorming/07-test-strategy.md`](../07-test-strategy.md) §6:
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
- `feat(stats): add course list stats and summary`
- `feat(stats): add course detail stats`
- `feat(stats): add learners list and detail`
- `test(stats): cover stats definitions`

## Learnings rule
- **Before:** read `docs/brainstorming/LEARNINGS.md` from top to bottom.
- **After:** append one entry per finding: `### 18 · <date> · <title>`, what happened, the fix, which later tasks it affects.
- **A finding changes a later spec?** Edit that spec and add `> Changed by task 18: …` at its top.
- **It touches a LOCKED doc** (requirements, conventions, data model, API contract, UI design, assumptions)? Don't edit it. Add it under **Needs Mehdi** at the top of `docs/brainstorming/LEARNINGS.md`, then continue with the safest reading.
