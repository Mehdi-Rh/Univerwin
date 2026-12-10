# 23 · Course page

**Status:** done · **Lane:** E · web · **Size:** M

## Goal
A learner sees the course outline, their progress, what's left and one main button (§4.2).

## Scope
- `/courses/:id`: hero (cover, title, description, progress ring, main button "S'inscrire et commencer" / "Continuer : … à 3:24" / "Voir mon certificat"), what's left line, chapters with state icons, quizzes "requis"/"facultatif" with best score, locked end quiz with reason (L4), archived banner (L5), completion card + certificate state (L16).

## Out of scope
- Unenrol (A-22)

## Mockup
Live canvas: [maquette UI](https://claude.ai/artifact/LEQhrVkaY7VLS4Fh6eLzHD) · design system: [Univerwin DS](https://claude.ai/artifact/6Wu6XuTpDtjWECHYdv8FwP). The mockup is **LOCKED** (version 1796745110-dbd8): build what the board shows, no more, no less. Board sources: `/mnt/project-files/mockup-src/` (project files).
- **Board 4 · Page formation** (`Course.dc.html`)

## ⚠️ Strict rules: must be fully respected
These rules are not suggestions. Breaking one is a defect even if the feature works, and the task is **not done**.
Read each ID in [`docs/brainstorming/CONVENTIONS.md`](../CONVENTIONS.md) before writing code (don't copy the text here, follow it there). If a rule seems to block the task, stop, write it under **Needs Mehdi** in `docs/brainstorming/LEARNINGS.md`, and never bend the rule.

- **Every task:** R-ST-04, R-ST-05, R-NM-01, R-CD-01, R-CD-02, R-CD-03, R-GT-01, R-GT-02, R-GT-03, R-GT-04, R-GT-05
- **This task:** R-FE-01, R-FE-02, R-FE-03, R-FE-04, R-FE-05, R-NM-03, R-ED-06, R-API-02 (use generated hooks, never edit them)

## Implements
- **Requirements:** FR-LRN-2, FR-LRN-3, FR-LRN-12 (state), NFR-UX-3
- **Decisions:** D-04, D-05, A-21, P-09, P-10, 06c L2–L5, L16

## Touches
- **Routes used:** GET `/v1/courses/{courseId}`, POST `…/enrollment`
- **Errors:** `course_not_found` (friendly 404 → catalogue), `course_not_published`
- **Files:** `apps/web/src/routes/course.tsx`, `features/courses/Outline.tsx`

## Read first
- `docs/brainstorming/LEARNINGS.md` (all of it)
- `docs/brainstorming/CONVENTIONS.md` (the IDs above)
- `docs/brainstorming/07-test-strategy.md` (how to test, what is `@critical`)
- board 4

## Dependencies
- **Needs done:** 15, 19
- **Parallel:** Beside 20–22, 24–32.

## Acceptance tests
- [ ] "S'inscrire et commencer" enrols and opens the first video in one click (L2).
- [ ] All four states of the board render: not enrolled, in progress, completed + certificate, archived (enrolled).
- [ ] Draft id → friendly 404 with a link to the catalogue.

**UI checks**
- [ ] Matches the board(s) at 1280 px and 375 px: `pnpm test:screens` (Playwright, tag `@local`) saves `docs/for-ai/design/screens/NN-<screen>-desktop.png` / `-mobile.png` for the morning review (docs/ is gitignored).
- [ ] Logic in this screen (formatting, state decisions, client checks) lives in pure functions or hooks with Vitest unit tests.
- [ ] Loading skeleton, empty state and error state are all reachable and match board 14 (États partagés).
- [ ] Every error code listed under *Touches* is handled through the shared code map (P-11), with its French message and action.
- [ ] Keyboard only: every control reachable, visible focus ring, labels on icon buttons (NFR-EDU-6).
- [ ] `pnpm check` passes: no physical CSS (R-FE-03), no `fetch` or direct client import in screens (R-FE-01).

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
- `feat(web): add course page`

## Learnings rule
- **Before:** read `docs/brainstorming/LEARNINGS.md` from top to bottom.
- **After:** append one entry per finding: `### 23 · <date> · <title>`, what happened, the fix, which later tasks it affects.
- **A finding changes a later spec?** Edit that spec and add `> Changed by task 23: …` at its top.
- **It touches a LOCKED doc** (requirements, conventions, data model, API contract, UI design, assumptions)? Don't edit it. Add it under **Needs Mehdi** at the top of `docs/brainstorming/LEARNINGS.md`, then continue with the safest reading.
