# 29 · Builder uploads

**Status:** done · **Lane:** F · admin web · **Size:** M

## Goal
Dropping an MP4 on a chapter creates a video that upload straight to MinIO with visible progress and states (§3.3, §6).

## Scope
- `useUpload` hook (XHR upload progress wrapped in `useMutation`, own file, never in a screen; P-02), presigned URL from generated hooks.
- Drop one MP4 (one video, title from file name), client checks (MP4, ≤ 500 MB) before presign, progress bar with `aria-live`.
- States uploading / processing (refetch every 2 s, P-03) / ready (duration) / failed (reason + "Renvoyer le fichier"). Cover upload in the settings drawer reuses the hook.

## Out of scope
- Resumable / chunked uploads
- **Skipped on purpose** (scope cut 2026-12-09, Mehdi): multi-file drop and the `beforeunload` guard. Not a gap against the locked board: build the board's single-file flow only.

## Mockup
Live canvas: [maquette UI](https://claude.ai/artifact/LEQhrVkaY7VLS4Fh6eLzHD) · design system: [Univerwin DS](https://claude.ai/artifact/6Wu6XuTpDtjWECHYdv8FwP). The mockup is **LOCKED** (version 1796745110-dbd8): build what the board shows, no more, no less. Board sources: `/mnt/project-files/mockup-src/` (project files).
- **Board 10 · Éditeur** (`Builder.dc.html`)

## ⚠️ Strict rules: must be fully respected
These rules are not suggestions. Breaking one is a defect even if the feature works, and the task is **not done**.
Read each ID in [`docs/brainstorming/CONVENTIONS.md`](../CONVENTIONS.md) before writing code (don't copy the text here, follow it there). If a rule seems to block the task, stop, write it under **Needs Mehdi** in `docs/brainstorming/LEARNINGS.md`, and never bend the rule.

- **Every task:** R-ST-04, R-ST-05, R-NM-01, R-CD-01, R-CD-02, R-CD-03, R-GT-01, R-GT-02, R-GT-03, R-GT-04, R-GT-05
- **This task:** R-FE-01, R-FE-02, R-FE-03, R-FE-04, R-FE-05, R-NM-03, R-ED-06, R-API-02 (use generated hooks, never edit them), R-MD-01

## Implements
- **Requirements:** FR-ADM-5, NFR-MEDIA-1
- **Decisions:** A-10, P-02, P-03, 06c deep review #1–#3, A7

## Touches
- **Routes used:** POST `…/videos`, `…/upload-url`, `…/upload-complete`, `…/cover-upload`, GET course tree
- **Errors:** `video_not_replaceable`, `upload_missing`, `validation_failed`
- **Files:** `apps/web/src/api/useUpload.ts`, `features/builder/Upload*.tsx`

## Read first
- `docs/brainstorming/LEARNINGS.md` (all of it)
- `docs/brainstorming/CONVENTIONS.md` (the IDs above)
- `docs/brainstorming/07-test-strategy.md` (how to test, what is `@critical`)
- board 10
- task 12 spec
- P-02 in ASSUMPTIONS

## Dependencies
- **Needs done:** 12, 28
- **Parallel:** Beside 30–32.

## Acceptance tests
- [ ] Drop one MP4 → 1 row, 1 bar, reaches "Prête" with a duration.
- [ ] A .mov or 600 MB file is refused before any request.
- [ ] Failed video shows the reason and re-uploads.
- [ ] ESLint still passes: XHR only inside `api/useUpload.ts` (logged in DECISIONS).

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
- `feat(web): add upload hook with progress`
- `feat(web): add drop to upload in builder`

## Learnings rule
- **Before:** read `docs/brainstorming/LEARNINGS.md` from top to bottom.
- **After:** append one entry per finding: `### 29 · <date> · <title>`, what happened, the fix, which later tasks it affects.
- **A finding changes a later spec?** Edit that spec and add `> Changed by task 29: …` at its top.
- **It touches a LOCKED doc** (requirements, conventions, data model, API contract, UI design, assumptions)? Don't edit it. Add it under **Needs Mehdi** at the top of `docs/brainstorming/LEARNINGS.md`, then continue with the safest reading.
