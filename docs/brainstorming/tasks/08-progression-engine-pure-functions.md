# 08 · Progression engine (pure functions)

**Status:** done · **Lane:** B · core rules (by hand) · **Size:** M

## Goal
The anti-skip rules of §5 as small pure functions with exhaustive unit tests. Graded heavily; no I/O, readable by a reviewer in one sitting.

## Scope
- `learning/progression.ts`: `applyReport(state, report, now, quizGates)` → new state + outcome (`ignored` | `credited` | `quiz_not_answered` with `atSecond`).
- Rules: first report = baseline (A-29); `clientSeq ≤ lastSeq` ignored (A-31); credit = min(max(0, position − credited), 2 × server elapsed) (A-30); cap at first unsubmitted quiz `atSecond` (A-32); completed when credited ≥ 0.9 × duration, permanent (A-33); `lastPosition` = reported position.
- `courseProgress(items)` → % per A-14 (live, ready videos + required quizzes), shared by learner and stats.

## Out of scope
- The endpoint and row locking (task 16)
- Player (task 24)

## Mockup
None: no screen in this task.

## ⚠️ Strict rules: must be fully respected
These rules are not suggestions. Breaking one is a defect even if the feature works, and the task is **not done**.
Read each ID in [`docs/brainstorming/CONVENTIONS.md`](../CONVENTIONS.md) before writing code (don't copy the text here, follow it there). If a rule seems to block the task, stop, write it under **Needs Mehdi** in `docs/brainstorming/LEARNINGS.md`, and never bend the rule.

- **Every task:** R-ST-04, R-ST-05, R-NM-01, R-CD-01, R-CD-02, R-CD-03, R-GT-01, R-GT-02, R-GT-03, R-GT-04, R-GT-05
- **This task:** R-TS-02, R-CD-01, R-CD-02

## Implements
- **Requirements:** FR-PRG-1…7, FR-LRN-6, FR-LRN-7, NFR-REL-1, NFR-TEST-2
- **Decisions:** A-14, A-23, A-28…A-33, P-13, 06a review #1 (credited = seek limit)

## Touches
- **Files:** `apps/api/src/modules/learning/progression.ts` + `.spec.ts`
- **Routes:** none
- **Tables:** none

## Read first
- `docs/brainstorming/LEARNINGS.md` (all of it)
- `docs/brainstorming/CONVENTIONS.md` (the IDs above)
- `docs/brainstorming/07-test-strategy.md` (how to test, what is `@critical`)
- `docs/brainstorming/01-requirements.md` §2.5
- `docs/brainstorming/ASSUMPTIONS.md` A-28…A-33
- `docs/brainstorming/06a-data-model.md` (deep review #1, accepted 5-min pause case)

## Dependencies
- **Needs done:** 01
- **Parallel:** Fully parallel with 02–07 and 09.

## Acceptance tests
- [ ] Brief example: 15 s elapsed, +10 min claimed → credit 30 s.
- [ ] Duplicate seq and older seq → `ignored`, state unchanged.
- [ ] Backwards position: no credit lost, `lastPosition` updated (resume point).
- [ ] Exactly 90 % → completed; 89.9 % → not; completed stays true after later reports.
- [ ] Unsubmitted quiz at 120 s, report at 200 s → credited capped at 120, outcome `quiz_not_answered`; submitted quiz → no cap.
- [ ] First report credits nothing. Zero or negative elapsed (clock skew) credits nothing.
- [ ] `courseProgress` ignores deleted and not-ready items, counts only required quizzes.

## CI-critical tests (tag `@critical`)
These acceptance tests run in permanent CI on every push. Tag them exactly as written in [`docs/brainstorming/07-test-strategy.md`](../07-test-strategy.md) §6:
- every acceptance test of this task (the whole anti-skip rule set)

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
- `feat(learning): add progression engine`
- `test(learning): cover anti-skip rules`

## Learnings rule
- **Before:** read `docs/brainstorming/LEARNINGS.md` from top to bottom.
- **After:** append one entry per finding: `### 08 · <date> · <title>`, what happened, the fix, which later tasks it affects.
- **A finding changes a later spec?** Edit that spec and add `> Changed by task 08: …` at its top.
- **It touches a LOCKED doc** (requirements, conventions, data model, API contract, UI design, assumptions)? Don't edit it. Add it under **Needs Mehdi** at the top of `docs/brainstorming/LEARNINGS.md`, then continue with the safest reading.
