# 25 · Quiz overlay, end-of-chapter quiz and feedback

**Status:** done · **Lane:** E · web · **Size:** M

## Goal
Quizzes live inside the video: the overlay opens at the marker, submits once even on double click, and shows clear feedback without revealing answers (§4.4–§4.6).

## Scope
- Overlay on the video (desktop) / full-screen sheet (mobile): "Une ou plusieurs réponses possibles" on every question (L12), checkboxes, submit disabled until all answered with reason (L13), sending state (board 14).
- One `Idempotency-Key` per submit intent (kept across retries of the same click).
- Feedback: score ring, "Réussi" / "Pas encore", ✓ Juste / ✕ Faux per question, `aria-live`, "Continuer la vidéo" / "Réessayer", failed-but-continue text (L14). Focus enters the overlay and returns to the player.
- End-of-chapter quiz shown in place of the player after the last video; locked state with reason; retake from outline and from clickable markers (L9).

## Out of scope
- Showing correct answers (A-25, forbidden)

## Mockup
Live canvas: [maquette UI](https://claude.ai/artifact/LEQhrVkaY7VLS4Fh6eLzHD) · design system: [Univerwin DS](https://claude.ai/artifact/6Wu6XuTpDtjWECHYdv8FwP). The mockup is **LOCKED** (version 1796745110-dbd8): build what the board shows, no more, no less. Board sources: `/mnt/project-files/mockup-src/` (project files).
- **Board 5 · Leçon (cliquable)** (`Lesson.dc.html`)
- **Board 6 · Leçon mobile** (`LessonMobile.dc.html`)
- **Board 14 · États partagés** (`States.dc.html`)
- Board 14 has the sending state and the `quiz_not_answered` toast.

## ⚠️ Strict rules: must be fully respected
These rules are not suggestions. Breaking one is a defect even if the feature works, and the task is **not done**.
Read each ID in [`docs/brainstorming/CONVENTIONS.md`](../CONVENTIONS.md) before writing code (don't copy the text here, follow it there). If a rule seems to block the task, stop, write it under **Needs Mehdi** in `docs/brainstorming/LEARNINGS.md`, and never bend the rule.

- **Every task:** R-ST-04, R-ST-05, R-NM-01, R-CD-01, R-CD-02, R-CD-03, R-GT-01, R-GT-02, R-GT-03, R-GT-04, R-GT-05
- **This task:** R-FE-01, R-FE-02, R-FE-03, R-FE-04, R-FE-05, R-NM-03, R-ED-06, R-API-02 (use generated hooks, never edit them), R-AU-05, R-API-07

## Implements
- **Requirements:** FR-LRN-7, FR-LRN-8, FR-LRN-9, FR-LRN-10, NFR-EDU-6
- **Decisions:** A-09, A-24, A-25, P-08, 06c L9, L12–L14

## Touches
- **Routes used:** GET `/v1/quizzes/{quizId}`, POST `…/attempts`
- **Errors:** `quiz_locked`, `answers_mismatch`, `request_in_progress` (keep waiting), `idempotency_key_reused`, `not_enrolled`
- **Files:** `apps/web/src/features/quiz/**`

## Read first
- `docs/brainstorming/LEARNINGS.md` (all of it)
- `docs/brainstorming/CONVENTIONS.md` (the IDs above)
- `docs/brainstorming/07-test-strategy.md` (how to test, what is `@critical`)
- boards 5, 6, 14
- task 17 spec

## Dependencies
- **Needs done:** 17, 24
- **Parallel:** Beside 26–32.

## Acceptance tests
- [ ] Double click on Valider → one POST attempt row (check via API).
- [ ] Tab/Enter fully operate the quiz; focus returns to the play button after "Continuer la vidéo".
- [ ] No correct option appears in the DOM or network responses after submit.
- [ ] axe has no violations on the open overlay and on feedback.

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
- `feat(web): add quiz overlay and submit`
- `feat(web): add quiz feedback`
- `feat(web): add end-of-chapter quiz view`

## Learnings rule
- **Before:** read `docs/brainstorming/LEARNINGS.md` from top to bottom.
- **After:** append one entry per finding: `### 25 · <date> · <title>`, what happened, the fix, which later tasks it affects.
- **A finding changes a later spec?** Edit that spec and add `> Changed by task 25: …` at its top.
- **It touches a LOCKED doc** (requirements, conventions, data model, API contract, UI design, assumptions)? Don't edit it. Add it under **Needs Mehdi** at the top of `docs/brainstorming/LEARNINGS.md`, then continue with the safest reading.
