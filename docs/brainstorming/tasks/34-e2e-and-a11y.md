# 34 · End-to-end test and accessibility check

**Status:** done · **Lane:** G · integration · **Size:** M

## Goal
The one Playwright e2e the brief asks for: a learner watches, answers the quiz, and progress is saved; plus axe on player and quiz (§8.4, R-ED-06).

## Scope
- `apps/web/e2e/learner.spec.ts` on the compose stack + seed: log in as the fresh learner, open a course, enrol, play to the in-video quiz (fast-forward allowed only by real playback at 2×), answer, see feedback, continue, reload → resume position and credited progress kept, course % increased.
- @axe-core/playwright on the lesson page and open quiz overlay; answer the quiz with the keyboard only (Tab, Space, Enter) and check focus returns to the player.
- Remove the H.264 spike from task 03.

## Out of scope
- Admin e2e (not asked)

## Mockup
Live canvas: [maquette UI](https://claude.ai/artifact/LEQhrVkaY7VLS4Fh6eLzHD) · design system: [Univerwin DS](https://claude.ai/artifact/6Wu6XuTpDtjWECHYdv8FwP). The mockup is **LOCKED** (version 1796745110-dbd8): build what the board shows, no more, no less. Board sources: `/mnt/project-files/mockup-src/` (project files).
- **Board 5 · Leçon (cliquable)** (`Lesson.dc.html`)

## ⚠️ Strict rules: must be fully respected
These rules are not suggestions. Breaking one is a defect even if the feature works, and the task is **not done**.
Read each ID in [`docs/brainstorming/CONVENTIONS.md`](../CONVENTIONS.md) before writing code (don't copy the text here, follow it there). If a rule seems to block the task, stop, write it under **Needs Mehdi** in `docs/brainstorming/LEARNINGS.md`, and never bend the rule.

- **Every task:** R-ST-04, R-ST-05, R-NM-01, R-CD-01, R-CD-02, R-CD-03, R-GT-01, R-GT-02, R-GT-03, R-GT-04, R-GT-05
- **This task:** R-TS-06, R-ED-06, R-CD-01

## Implements
- **Requirements:** NFR-TEST-4, NFR-EDU-6
- **Decisions:** 05-architecture H.264 note

## Touches
- **Files:** `apps/web/e2e/**`, `.github/workflows/ci.yml`
- **Routes:** learner routes through the UI
- **Tables:** none directly

## Read first
- `docs/brainstorming/LEARNINGS.md` (all of it)
- `docs/brainstorming/CONVENTIONS.md` (the IDs above)
- `docs/brainstorming/07-test-strategy.md` (how to test, what is `@critical`)
- task 03 learnings on codecs

## Dependencies
- **Needs done:** 24, 25, 33
- **Parallel:** Beside 31, 32, 35.

## Acceptance tests
- [ ] e2e green locally and in CI, 3 runs in a row (no flake).
- [ ] axe: zero serious/critical violations.

## CI-critical tests (tag `@critical`)
These acceptance tests run in permanent CI on every push. Tag them exactly as written in [`docs/brainstorming/07-test-strategy.md`](../07-test-strategy.md) §6:
- the learner journey, keyboard-only quiz pass and axe check (Playwright `{ tag: '@critical' }`)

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
- `test(web): add learner watch and quiz e2e`
- `test(web): add axe check on player and quiz`

## Learnings rule
- **Before:** read `docs/brainstorming/LEARNINGS.md` from top to bottom.
- **After:** append one entry per finding: `### 34 · <date> · <title>`, what happened, the fix, which later tasks it affects.
- **A finding changes a later spec?** Edit that spec and add `> Changed by task 34: …` at its top.
- **It touches a LOCKED doc** (requirements, conventions, data model, API contract, UI design, assumptions)? Don't edit it. Add it under **Needs Mehdi** at the top of `docs/brainstorming/LEARNINGS.md`, then continue with the safest reading.
