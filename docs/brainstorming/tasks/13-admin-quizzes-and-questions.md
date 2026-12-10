# 13 · Admin quizzes and questions

**Status:** done · **Lane:** C · admin API · **Size:** M

## Goal
Admins create, edit, soft-delete quizzes (in-video at a second, or end of chapter) and their multiple-choice questions, with the placement rules and protected history (§3.4, §3.5).

## Scope
- `POST /admin/v1/chapters/{chapterId}/quizzes`, `PATCH`/`DELETE /admin/v1/quizzes/{quizId}`: in-video needs a `ready` video of the same chapter (`video_not_ready`), `atSecond < duration` (`at_second_out_of_range` 422), one end quiz per chapter (`chapter_end_quiz_exists`); pass score 0–100; `required`.
- `POST …/questions` `{prompt, options:[{label,isCorrect}]}` (≥ 2 options, ≥ 1 correct, A-08), `PUT …/question-order`, `PATCH`/`DELETE /admin/v1/questions/{questionId}` (PATCH replaces prompt and options: old option rows soft-deleted, new ones inserted; past attempts untouched).

## Out of scope
- Quiz drawer UI (task 30)
- Learner quiz (task 17)

## Mockup
None: no screen in this task.

## ⚠️ Strict rules: must be fully respected
These rules are not suggestions. Breaking one is a defect even if the feature works, and the task is **not done**.
Read each ID in [`docs/brainstorming/CONVENTIONS.md`](../CONVENTIONS.md) before writing code (don't copy the text here, follow it there). If a rule seems to block the task, stop, write it under **Needs Mehdi** in `docs/brainstorming/LEARNINGS.md`, and never bend the rule.

- **Every task:** R-ST-04, R-ST-05, R-NM-01, R-CD-01, R-CD-02, R-CD-03, R-GT-01, R-GT-02, R-GT-03, R-GT-04, R-GT-05
- **This task:** R-API-05, R-API-06, R-API-08, R-API-09, R-AU-02, R-DB-05 (rules in service, not SQL), R-DB-07, R-DB-08, R-TS-01, R-TS-03, R-TS-04, R-TS-05

## Implements
- **Requirements:** FR-ADM-6, FR-ADM-7 (API side), FR-ADM-8, FR-ADM-9, FR-ADM-10
- **Decisions:** A-07, A-08, A-11, 06a review #5 (quiz only on ready video)

## Touches
- **Routes:** POST `/admin/v1/chapters/{chapterId}/quizzes`; PATCH/DELETE `/admin/v1/quizzes/{quizId}`; POST `…/questions`; PUT `…/question-order`; PATCH/DELETE `/admin/v1/questions/{questionId}` (all 🛠)
- **Errors:** `chapter_not_found`, `quiz_not_found`, `question_not_found`, `video_not_ready`, `at_second_out_of_range`, `chapter_end_quiz_exists`, `order_mismatch`, `limit_reached`, `validation_failed`
- **Tables:** quizzes, questions, options (rw), videos (read)
- **Files:** `apps/api/src/modules/content/{quizzes,questions}.{controller,service}.ts` + specs

## Read first
- `docs/brainstorming/LEARNINGS.md` (all of it)
- `docs/brainstorming/CONVENTIONS.md` (the IDs above)
- `docs/brainstorming/07-test-strategy.md` (how to test, what is `@critical`)
- `docs/brainstorming/06a-data-model.md` quizzes
- `docs/brainstorming/06b-api-contract.md` quiz rows

## Dependencies
- **Needs done:** 05, 06, 07
- **Parallel:** Beside 10–12, 14–17.

## Acceptance tests
- [ ] Matrix: anonymous → 401 `unauthenticated` · learner → 403 `forbidden` · admin → 2xx (each of the 7 routes)
- [ ] Nominal: create in-video quiz at 30 s on a ready 60 s video; add 2 questions; reorder; edit; delete.
- [ ] Validation: question with 1 option → 422; with 0 correct → 422; passScore 101 → 422.
- [ ] Business: atSecond = duration → 422 `at_second_out_of_range`.
- [ ] Business: quiz on a `processing` video → 409 `video_not_ready`.
- [ ] Business: second end-of-chapter quiz → 409 `chapter_end_quiz_exists`.
- [ ] Business: edit a question after an attempt exists → the attempt's snapshot is byte-for-byte unchanged (R-DB-08).
- [ ] Every 2xx response body parses with its contract zod schema (R-TS-04).

## CI-critical tests (tag `@critical`)
These acceptance tests run in permanent CI on every push. Tag them exactly as written in [`docs/brainstorming/07-test-strategy.md`](../07-test-strategy.md) §6:
- editing a question after an attempt leaves the snapshot unchanged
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
- `feat(content): add quiz crud with placement rules`
- `feat(content): add question crud and reorder`
- `test(content): cover quiz and question routes`

## Learnings rule
- **Before:** read `docs/brainstorming/LEARNINGS.md` from top to bottom.
- **After:** append one entry per finding: `### 13 · <date> · <title>`, what happened, the fix, which later tasks it affects.
- **A finding changes a later spec?** Edit that spec and add `> Changed by task 13: …` at its top.
- **It touches a LOCKED doc** (requirements, conventions, data model, API contract, UI design, assumptions)? Don't edit it. Add it under **Needs Mehdi** at the top of `docs/brainstorming/LEARNINGS.md`, then continue with the safest reading.
