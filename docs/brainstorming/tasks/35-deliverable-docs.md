# 35 · Deliverable docs: README, DESIGN, DECISIONS, STORY

> Changed by Mehdi (2026-12-09): README must be strong, and a new human one-pager `STORY.md` is added (scope + acceptance below).

**Status:** done · **Lane:** G · integration · **Size:** M

## Goal
Short, human-friendly docs a reviewer reads in minutes: how to run and test, the one-page design, and the gaps we decided (§8.5, §8.6).

## Scope
- README: prerequisites, `cp .env.example .env && docker compose up`, URLs, seed accounts, tests (one command each), layout, regeneration commands, "Edtech considerations" (~15 lines, 01-requirements §8).
- DESIGN.md (one page): Mermaid ER + non-obvious constraints, anti-skip rules + CP/AP stance in two lines, one line per stat definition.
- DECISIONS.md: Gap | Decision | Why table curated from ASSUMPTIONS (D-01…D-07 + key A/P items), under one page.
- README must be strong: the first screen says what the project is and how to run it in 3 commands; then tests, seed accounts, layout, regeneration, Edtech considerations, and a link to STORY.md near the top.
- **STORY.md** (one page, for a human reader such as the recruiter): the story behind the project in plain English: the brief and the goal, how the work was approached (requirements → design → contract → tests → build), the key choices and why, the hard parts (anti-skip, scoring without answer leak, permissions, certificates), what was cut on purpose and why, and what comes next. It must be complete: every important point is mentioned in one or two sentences, and each one links to its fully detailed place (a section of README / DESIGN / DECISIONS, or a code or test path) instead of being explained inline. Links point only to files committed in the repo (never `docs/`, which is not pushed, R-GT-05).

## Out of scope
- Long architecture essays
- Anything from docs/ pushed as is (R-GT-05)

## Mockup
None: no screen in this task.

## ⚠️ Strict rules: must be fully respected
These rules are not suggestions. Breaking one is a defect even if the feature works, and the task is **not done**.
Read each ID in [`docs/brainstorming/CONVENTIONS.md`](../CONVENTIONS.md) before writing code (don't copy the text here, follow it there). If a rule seems to block the task, stop, write it under **Needs Mehdi** in `docs/brainstorming/LEARNINGS.md`, and never bend the rule.

- **Every task:** R-ST-04, R-ST-05, R-NM-01, R-CD-01, R-CD-02, R-CD-03, R-GT-01, R-GT-02, R-GT-03, R-GT-04, R-GT-05
- **This task:** R-ED-12, R-GT-05, R-NM-01

## Implements
- **Requirements:** NFR-DOC-1, NFR-DOC-2
- **Decisions:** all D-xx, A-xx and P-xx a reviewer would question

## Touches
- **Files:** `README.md`, `DESIGN.md`, `DECISIONS.md`, `STORY.md`
- **Routes:** none
- **Tables:** none

## Read first
- `docs/brainstorming/LEARNINGS.md` (all of it)
- `docs/brainstorming/CONVENTIONS.md` (the IDs above)
- `docs/brainstorming/07-test-strategy.md` (how to test, what is `@critical`)
- `docs/brainstorming/ASSUMPTIONS.md`
- `docs/brainstorming/06a-data-model.md` (choices worth explaining)
- `docs/brainstorming/01-requirements.md` §8

## Dependencies
- **Needs done:** 33 (accounts); can draft earlier
- **Parallel:** Beside 34.

## Acceptance tests
- [ ] A fresh reader can run the app from README alone (checked in task 36).
- [ ] DESIGN.md fits one printed page.
- [ ] Every stat definition in DESIGN matches the stats code.
- [ ] STORY.md fits one printed page, covers every point listed in Scope, and every point with more depth has a working link (a script or `grep` check: each relative link in STORY.md and README.md points to a file or heading that exists in the repo, none into `docs/`).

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
- `docs(readme): document run, tests and edtech considerations`
- `docs(design): add one-page design`
- `docs(decisions): add gaps and decisions table`

## Learnings rule
- **Before:** read `docs/brainstorming/LEARNINGS.md` from top to bottom.
- **After:** append one entry per finding: `### 35 · <date> · <title>`, what happened, the fix, which later tasks it affects.
- **A finding changes a later spec?** Edit that spec and add `> Changed by task 35: …` at its top.
- **It touches a LOCKED doc** (requirements, conventions, data model, API contract, UI design, assumptions)? Don't edit it. Add it under **Needs Mehdi** at the top of `docs/brainstorming/LEARNINGS.md`, then continue with the safest reading.
