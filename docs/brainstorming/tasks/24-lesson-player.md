# 24 · Lesson player

**Status:** done · **Lane:** E · web · **Size:** L

## Goal
A calm custom player that resumes, reports progress reliably, never lets the learner seek past what they've earned, and pauses at quizzes (§4.3, P-07).

## Scope
- `/courses/:id/videos/:videoId`: native `<video>` (`preload=metadata`, poster, `playsinline`) with custom controls: play, seek bar as `role=slider` with reachable zone + quiz markers, time, speed menu 1×–2× ("2× maximum"), mute, fullscreen on the container (L10).
- Resume at `resumeAt` with "Reprise à 3:24" toast + "Revoir depuis le début"; seek beyond credited snaps back with a toast; free seeking once validated (P-13, "Vidéo validée · avance libre pour réviser"); "Vidéo validée ✓" toast at 90 % (L6); end card with next item, no autoplay (L7).
- Progress reporter in `features/player/` (a mutation hook, no fetch): on start, every ~15 s, pause, end, `pagehide`; `clientSeq` = ms clock; offline queue + retry with `keepalive` and "Hors ligne" pill (EDU-7, L11); `quiz_not_answered` → pause and open the quiz.
- Fresh signed URL when a range request fails (06b review #1). Side outline (desktop) / collapsible list under the video (mobile).
- Pauses at an unsubmitted quiz marker and hands over to the quiz overlay (task 25).

## Out of scope
- Quiz overlay content (25)
- HLS, captions (§7, documented only)

## Mockup
Live canvas: [maquette UI](https://claude.ai/artifact/LEQhrVkaY7VLS4Fh6eLzHD) · design system: [Univerwin DS](https://claude.ai/artifact/6Wu6XuTpDtjWECHYdv8FwP). The mockup is **LOCKED** (version 1796745110-dbd8): build what the board shows, no more, no less. Board sources: `/mnt/project-files/mockup-src/` (project files).
- **Board 5 · Leçon (cliquable)** (`Lesson.dc.html`)
- **Board 6 · Leçon mobile** (`LessonMobile.dc.html`)
- Speed menu (P-07) and free review after validation (P-13) are on board 5.

## ⚠️ Strict rules: must be fully respected
These rules are not suggestions. Breaking one is a defect even if the feature works, and the task is **not done**.
Read each ID in [`docs/brainstorming/CONVENTIONS.md`](../CONVENTIONS.md) before writing code (don't copy the text here, follow it there). If a rule seems to block the task, stop, write it under **Needs Mehdi** in `docs/brainstorming/LEARNINGS.md`, and never bend the rule.

- **Every task:** R-ST-04, R-ST-05, R-NM-01, R-CD-01, R-CD-02, R-CD-03, R-GT-01, R-GT-02, R-GT-03, R-GT-04, R-GT-05
- **This task:** R-FE-01, R-FE-02, R-FE-03, R-FE-04, R-FE-05, R-NM-03, R-ED-06, R-API-02 (use generated hooks, never edit them), R-ED-07

## Implements
- **Requirements:** FR-LRN-4, FR-LRN-5, FR-LRN-6, FR-LRN-7 (pause), NFR-EDU-6, NFR-EDU-7, NFR-UX-3
- **Decisions:** A-23, A-29, P-07, P-13, 06c deep review #5, #6, #9, #11, L6–L11

## Touches
- **Routes used:** GET `/v1/videos/{videoId}/playback`, POST `…/progress`, GET `/v1/courses/{courseId}` (outline)
- **Errors:** `not_enrolled` (enrol button), `quiz_not_answered` (open quiz), `video_not_found`, network (queue)
- **Files:** `apps/web/src/routes/lesson.tsx`, `features/player/**`

## Read first
- `docs/brainstorming/LEARNINGS.md` (all of it)
- `docs/brainstorming/CONVENTIONS.md` (the IDs above)
- `docs/brainstorming/07-test-strategy.md` (how to test, what is `@critical`)
- boards 5 and 6
- `docs/brainstorming/05-architecture.md` progress flow
- task 16 spec

## Dependencies
- **Needs done:** 16, 19
- **Parallel:** Beside 20–23, 26–32. Task 25 builds on it.

## Acceptance tests
- [ ] Space toggles play, ←/→ move 5 s inside the reachable zone only.
- [ ] Dragging past the limit snaps back and shows the toast.
- [ ] Reports go out at ~15 s, on pause, on end and on tab hide (network log in Playwright).
- [ ] Offline: reports queue, pill shows, then flush in order when back online.
- [ ] Reload resumes at the last reported position.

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
- `feat(web): add custom video player`
- `feat(web): add progress reporter with retry`
- `feat(web): add lesson page layout`

## Learnings rule
- **Before:** read `docs/brainstorming/LEARNINGS.md` from top to bottom.
- **After:** append one entry per finding: `### 24 · <date> · <title>`, what happened, the fix, which later tasks it affects.
- **A finding changes a later spec?** Edit that spec and add `> Changed by task 24: …` at its top.
- **It touches a LOCKED doc** (requirements, conventions, data model, API contract, UI design, assumptions)? Don't edit it. Add it under **Needs Mehdi** at the top of `docs/brainstorming/LEARNINGS.md`, then continue with the safest reading.
