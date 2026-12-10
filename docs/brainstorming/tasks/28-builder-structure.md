# 28 · Course builder: structure, reorder, settings, status

**Status:** done · **Lane:** F · admin web · **Size:** L

## Goal
Admins build a full course on one page: chapters and videos in a tree with drag-and-drop, edits in drawers, publish with visible blockers (§3.1, §3.2, §6, P-01).

## Scope
- `/admin/courses/:id`: tree of chapters → videos → quizzes, inline rename, `@dnd-kit` reorder of chapters and videos incl. moving a video to another chapter (keyboard too), optimistic with rollback toast.
- Status menu: Publier / Republier / Archiver / Supprimer; clickable publish blockers that scroll to the item (A5); published-course banner (A4); delete confirm saying progress is kept (A12, P-05).
- Course settings drawer: title, description, cover (upload from task 29's hook), unsaved-changes confirm (A11).
- Tabs Contenu / Statistiques / Apprenants.

## Out of scope
- Upload bars (29)
- Quiz drawer (30)

## Mockup
Live canvas: [maquette UI](https://claude.ai/artifact/LEQhrVkaY7VLS4Fh6eLzHD) · design system: [Univerwin DS](https://claude.ai/artifact/6Wu6XuTpDtjWECHYdv8FwP). The mockup is **LOCKED** (version 1796745110-dbd8): build what the board shows, no more, no less. Board sources: `/mnt/project-files/mockup-src/` (project files).
- **Board 9 · Nouvelle formation** (`NewCourse.dc.html`)
- **Board 10 · Éditeur** (`Builder.dc.html`)

## ⚠️ Strict rules: must be fully respected
These rules are not suggestions. Breaking one is a defect even if the feature works, and the task is **not done**.
Read each ID in [`docs/brainstorming/CONVENTIONS.md`](../CONVENTIONS.md) before writing code (don't copy the text here, follow it there). If a rule seems to block the task, stop, write it under **Needs Mehdi** in `docs/brainstorming/LEARNINGS.md`, and never bend the rule.

- **Every task:** R-ST-04, R-ST-05, R-NM-01, R-CD-01, R-CD-02, R-CD-03, R-GT-01, R-GT-02, R-GT-03, R-GT-04, R-GT-05
- **This task:** R-FE-01, R-FE-02, R-FE-03, R-FE-04, R-FE-05, R-NM-03, R-ED-06, R-API-02 (use generated hooks, never edit them)

## Implements
- **Requirements:** FR-ADM-1, FR-ADM-2, FR-ADM-3, FR-ADM-4, FR-ADM-10, NFR-UX-1
- **Decisions:** A-04, A-05, A-06, P-01, P-04, P-05, 06c A3–A6, A11, A12, A-34

## Touches
- **Routes used:** GET/PATCH/DELETE `/admin/v1/courses/{courseId}`, publish, archive, chapters POST/PATCH/DELETE, chapter-order, video-order, video PATCH/DELETE
- **Errors:** `course_not_publishable` (blockers), `order_mismatch` (rollback), `limit_reached`, `course_not_found`
- **Files:** `apps/web/src/routes/admin/builder.tsx`, `features/builder/**`

## Read first
- `docs/brainstorming/LEARNINGS.md` (all of it)
- `docs/brainstorming/CONVENTIONS.md` (the IDs above)
- `docs/brainstorming/07-test-strategy.md` (how to test, what is `@critical`)
- boards 9 and 10
- tasks 10 and 11 specs

## Dependencies
- **Needs done:** 10, 11, 19
- **Parallel:** Beside 20–27, 31, 32. 29 and 30 plug into it.

## Acceptance tests
- [ ] Drag a chapter, reload: order persisted.
- [ ] Keyboard reorder: space, arrows, space.
- [ ] Publish with a processing video shows blockers; clicking one scrolls to it.
- [ ] Reorder failure rolls back with a toast.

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
- `feat(web): add builder tree with drag reorder`
- `feat(web): add course status menu and blockers`
- `feat(web): add course settings drawer`

## Learnings rule
- **Before:** read `docs/brainstorming/LEARNINGS.md` from top to bottom.
- **After:** append one entry per finding: `### 28 · <date> · <title>`, what happened, the fix, which later tasks it affects.
- **A finding changes a later spec?** Edit that spec and add `> Changed by task 28: …` at its top.
- **It touches a LOCKED doc** (requirements, conventions, data model, API contract, UI design, assumptions)? Don't edit it. Add it under **Needs Mehdi** at the top of `docs/brainstorming/LEARNINGS.md`, then continue with the safest reading.
