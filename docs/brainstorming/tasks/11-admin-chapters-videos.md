# 11 · Admin chapters and video editing, reorder

**Status:** done · **Lane:** C · admin API · **Size:** M

## Goal
Admins create, rename, soft-delete and reorder chapters, and rename, soft-delete and reorder videos (incl. moving a video to another chapter), with positions kept unique (§3.2).

## Scope
- `POST /admin/v1/courses/{courseId}/chapters` (appended), `PATCH`/`DELETE /admin/v1/chapters/{chapterId}`, `PUT …/chapter-order` (exact set, else `order_mismatch` 422).
- `PUT /admin/v1/chapters/{chapterId}/video-order` (ids from another chapter of the same course are moved in; in-video quizzes follow via `ON UPDATE CASCADE`), `PATCH`/`DELETE /admin/v1/videos/{videoId}`.
- Reorder in one transaction, two passes (negative, then final positions) as in 06a.

## Out of scope
- `POST …/videos` + upload (task 12)
- Builder UI (task 28)

## Mockup
None: no screen in this task.

## ⚠️ Strict rules: must be fully respected
These rules are not suggestions. Breaking one is a defect even if the feature works, and the task is **not done**.
Read each ID in [`docs/brainstorming/CONVENTIONS.md`](../CONVENTIONS.md) before writing code (don't copy the text here, follow it there). If a rule seems to block the task, stop, write it under **Needs Mehdi** in `docs/brainstorming/LEARNINGS.md`, and never bend the rule.

- **Every task:** R-ST-04, R-ST-05, R-NM-01, R-CD-01, R-CD-02, R-CD-03, R-GT-01, R-GT-02, R-GT-03, R-GT-04, R-GT-05
- **This task:** R-API-05, R-API-06, R-API-08, R-API-09, R-AU-02, R-DB-07, R-TS-01, R-TS-03, R-TS-04, R-TS-05

## Implements
- **Requirements:** FR-ADM-3, FR-ADM-4, FR-ADM-10
- **Decisions:** A-06, A-13, 06a "Reorder under a unique position", 06c A6

## Touches
- **Routes:** POST `/admin/v1/courses/{courseId}/chapters`; PUT `…/chapter-order`; PATCH/DELETE `/admin/v1/chapters/{chapterId}`; PUT `/admin/v1/chapters/{chapterId}/video-order`; PATCH/DELETE `/admin/v1/videos/{videoId}` (all 🛠)
- **Errors:** `course_not_found`, `chapter_not_found`, `video_not_found`, `order_mismatch`, `limit_reached`, `validation_failed`
- **Tables:** chapters, videos (rw), quizzes (cascade)
- **Files:** `apps/api/src/modules/content/{chapters,videos}.{controller,service}.ts` + specs

## Read first
- `docs/brainstorming/LEARNINGS.md` (all of it)
- `docs/brainstorming/CONVENTIONS.md` (the IDs above)
- `docs/brainstorming/07-test-strategy.md` (how to test, what is `@critical`)
- `docs/brainstorming/06a-data-model.md` (reorder, composite FK)
- `docs/brainstorming/06b-api-contract.md`

## Dependencies
- **Needs done:** 05, 06, 07
- **Parallel:** Beside 10, 12–17.

## Acceptance tests
- [ ] Matrix: anonymous → 401 `unauthenticated` · learner → 403 `forbidden` · admin → 2xx (each of the 7 routes)
- [ ] Nominal: create two chapters, reverse their order, GET shows new order; rename; delete → hidden from tree.
- [ ] Validation: chapter-order with a missing id → 422 `order_mismatch`; empty title → 422.
- [ ] Business: move a video with an in-video quiz to another chapter: quiz follows, positions stay unique in both chapters.
- [ ] Business: video-order with a video of another course → 422 `order_mismatch`.
- [ ] Business: deleted chapter's progress rows still exist.
- [ ] Every 2xx response body parses with its contract zod schema (R-TS-04).

## CI-critical tests (tag `@critical`)
These acceptance tests run in permanent CI on every push. Tag them exactly as written in [`docs/brainstorming/07-test-strategy.md`](../07-test-strategy.md) §6:
- delete a video or chapter → learners' progress and attempts still exist
- matrix rows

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
- `feat(content): add chapter crud and reorder`
- `feat(content): add video edit and reorder`
- `test(content): cover chapter and video routes`

## Learnings rule
- **Before:** read `docs/brainstorming/LEARNINGS.md` from top to bottom.
- **After:** append one entry per finding: `### 11 · <date> · <title>`, what happened, the fix, which later tasks it affects.
- **A finding changes a later spec?** Edit that spec and add `> Changed by task 11: …` at its top.
- **It touches a LOCKED doc** (requirements, conventions, data model, API contract, UI design, assumptions)? Don't edit it. Add it under **Needs Mehdi** at the top of `docs/brainstorming/LEARNINGS.md`, then continue with the safest reading.
