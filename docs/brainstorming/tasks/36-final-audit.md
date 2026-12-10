# 36 · Final audit and fresh-clone run

**Status:** todo · **Lane:** G · integration · **Size:** S

## Goal
Prove the deliverable works for the recruiter and follows every convention before submitting (deadline 2026-12-09 18:00 Algiers).

## Scope
- **Pre-submit full test run** (07-test-strategy §8): on a fresh clone, `pnpm verify` (full unit + integration, all 41 routes × matrix + nominal + validation) and `pnpm test:e2e` green. This is what makes §8 "tests verts" true for every route.
- Fresh clone in a new folder → `docker compose up` → log in with each seed account → play, quiz, admin build + upload.
- Check the annex coverage table; `git log` check: every commit one line, no trailer.
- Fix list → small fix tasks or direct `fix(...)` commits; note anything left in LEARNINGS.

## Out of scope
- New features
- **Skipped on purpose** (scope cut 2026-12-09, Mehdi): the manual full CI job, and the line-by-line walk of the DEFAULT convention rules (automated checks in `pnpm verify` still run).

## Mockup
None: no screen in this task.

## ⚠️ Strict rules: must be fully respected
These rules are not suggestions. Breaking one is a defect even if the feature works, and the task is **not done**.
Read each ID in [`docs/brainstorming/CONVENTIONS.md`](../CONVENTIONS.md) before writing code (don't copy the text here, follow it there). If a rule seems to block the task, stop, write it under **Needs Mehdi** in `docs/brainstorming/LEARNINGS.md`, and never bend the rule.

- **Every task:** R-ST-04, R-ST-05, R-NM-01, R-CD-01, R-CD-02, R-CD-03, R-GT-01, R-GT-02, R-GT-03, R-GT-04, R-GT-05
- **This task:** All [STRICT] rule IDs in CONVENTIONS (manual checklist section); DEFAULT rules skipped on purpose

## Implements
- **Requirements:** FR-OPS-1, all NFRs (audit)
- **Decisions:** 00-evaluation risks 1–7

## Touches
- **Files:** any (fixes only)
- **Routes:** all (smoke)
- **Tables:** none

## Read first
- `docs/brainstorming/LEARNINGS.md` (all of it)
- `docs/brainstorming/CONVENTIONS.md` (the IDs above)
- `docs/brainstorming/07-test-strategy.md` (how to test, what is `@critical`)
- `docs/brainstorming/CONVENTIONS.md` manual checklist
- `docs/brainstorming/00-evaluation.md`

## Dependencies
- **Needs done:** all Must tasks
- **Parallel:** Last.

## Acceptance tests
- [ ] Full suite green locally (output saved in LEARNINGS).
- [ ] Fresh clone works with no manual step beyond README.
- [ ] `git log --format=%B | grep -c .` equals the commit count (one line each), no `Co-Authored-By`.
- [ ] No `docs/` or `CLAUDE.local.md` in the repo.

## CI-critical tests (tag `@critical`)
None: this task's tests run locally and in the full pre-submit run only ([`docs/brainstorming/07-test-strategy.md`](../07-test-strategy.md) §3). Don't tag them `@critical`.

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
- `fix(<scope>): … (as needed)`

## Learnings rule
- **Before:** read `docs/brainstorming/LEARNINGS.md` from top to bottom.
- **After:** append one entry per finding: `### 36 · <date> · <title>`, what happened, the fix, which later tasks it affects.
- **A finding changes a later spec?** Edit that spec and add `> Changed by task 36: …` at its top.
- **It touches a LOCKED doc** (requirements, conventions, data model, API contract, UI design, assumptions)? Don't edit it. Add it under **Needs Mehdi** at the top of `docs/brainstorming/LEARNINGS.md`, then continue with the safest reading.
