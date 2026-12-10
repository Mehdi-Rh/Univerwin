# 09 · Scoring and certificate eligibility (pure functions)

**Status:** done · **Lane:** B · core rules (by hand) · **Size:** S

## Goal
Quiz scoring, best score and certificate eligibility as pure functions with unit tests (§4.6, §4.8, R-TS-02).

## Scope
- `assessment/scoring.ts`: `score(questions, answers)` all-or-nothing per question (D-06), score = correct / total × 100, `passed = score ≥ passScore`; `buildSnapshot(...)` per the 06a JSON shape; `toLearnerResult(snapshot)` drops correct options (right/wrong per question only).
- `best(attempts)`: highest score; passed = any attempt passed (A-24).
- `certificates/eligibility.ts`: eligible when all live ready videos completed and all live required quizzes passed (FR-PRG-4, FR-PRG-7).

## Out of scope
- Submission endpoint (task 17)
- Job (task 14)

## Mockup
None: no screen in this task.

## ⚠️ Strict rules: must be fully respected
These rules are not suggestions. Breaking one is a defect even if the feature works, and the task is **not done**.
Read each ID in [`docs/brainstorming/CONVENTIONS.md`](../CONVENTIONS.md) before writing code (don't copy the text here, follow it there). If a rule seems to block the task, stop, write it under **Needs Mehdi** in `docs/brainstorming/LEARNINGS.md`, and never bend the rule.

- **Every task:** R-ST-04, R-ST-05, R-NM-01, R-CD-01, R-CD-02, R-CD-03, R-GT-01, R-GT-02, R-GT-03, R-GT-04, R-GT-05
- **This task:** R-TS-02, R-DB-08, R-AU-05, R-ED-01

## Implements
- **Requirements:** FR-LRN-9, FR-LRN-12, FR-PRG-4, FR-PRG-7, FR-ADM-9, NFR-TEST-2, NFR-SEC-3
- **Decisions:** D-06, A-11, A-12, A-24, A-25

## Touches
- **Files:** `apps/api/src/modules/assessment/scoring.ts` + spec, `apps/api/src/modules/certificates/eligibility.ts` + spec
- **Routes:** none
- **Tables:** none

## Read first
- `docs/brainstorming/LEARNINGS.md` (all of it)
- `docs/brainstorming/CONVENTIONS.md` (the IDs above)
- `docs/brainstorming/07-test-strategy.md` (how to test, what is `@critical`)
- `docs/brainstorming/ASSUMPTIONS.md` D-06, A-11, A-12, A-24
- `docs/brainstorming/06a-data-model.md` (snapshot shape)

## Dependencies
- **Needs done:** 01
- **Parallel:** Fully parallel with 02–08.

## Acceptance tests
- [ ] Multi-answer: partial selection = wrong; exact set = right; extra option = wrong.
- [ ] 2 of 3 right with pass 70 → 67, not passed; pass 60 → passed.
- [ ] Snapshot holds prompt, options with `isCorrect`, selected ids, `correct` per question; learner result has no `isCorrect` and no option correctness.
- [ ] Best score picks the highest; `passed` is true if any attempt passed.
- [ ] Eligibility: false with one video short; an unpassed optional quiz doesn't block; a deleted video or quiz is ignored; a course with no required quiz needs videos only.

## CI-critical tests (tag `@critical`)
These acceptance tests run in permanent CI on every push. Tag them exactly as written in [`docs/brainstorming/07-test-strategy.md`](../07-test-strategy.md) §6:
- every acceptance test of this task (scoring, snapshot without answers for learners, best score, eligibility)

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
- `feat(assessment): add quiz scoring and snapshot`
- `feat(certificates): add eligibility rule`
- `test(assessment): cover scoring and eligibility`

## Learnings rule
- **Before:** read `docs/brainstorming/LEARNINGS.md` from top to bottom.
- **After:** append one entry per finding: `### 09 · <date> · <title>`, what happened, the fix, which later tasks it affects.
- **A finding changes a later spec?** Edit that spec and add `> Changed by task 09: …` at its top.
- **It touches a LOCKED doc** (requirements, conventions, data model, API contract, UI design, assumptions)? Don't edit it. Add it under **Needs Mehdi** at the top of `docs/brainstorming/LEARNINGS.md`, then continue with the safest reading.
