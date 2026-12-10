# 03 · CI pipeline and H.264 playback check

**Status:** done · **Lane:** A · foundation (by hand) · **Size:** S

## Goal
CI runs `pnpm verify` and the e2e job on every push, and the riskiest unknown (Playwright playing an H.264 MP4) is answered in the first hour, not the last.

## Scope
- GitHub Actions, two workflows (07-test-strategy §3): on every push `pnpm verify:ci` (lint, typecheck, convention checks, generated-clean diff, `test:critical` with Docker for Testcontainers) then the e2e job; a manual `workflow_dispatch` job runs the full `pnpm verify` + e2e.
- Commit 2–4 tiny real MP4s (20–60 s, H.264 + AAC, small) in `seed/media/`.
- Spike e2e `apps/web/e2e/h264.spec.ts`: a static page plays `seed/media/<clip>.mp4` with `channel: 'chrome'`, asserts `currentTime` advances. If it fails in CI, re-encode the clips to a codec Chromium decodes and log it in LEARNINGS.

## Out of scope
- The real e2e (task 34)
- Deployment

## Mockup
None: no screen in this task.

## ⚠️ Strict rules: must be fully respected
These rules are not suggestions. Breaking one is a defect even if the feature works, and the task is **not done**.
Read each ID in [`docs/brainstorming/CONVENTIONS.md`](../CONVENTIONS.md) before writing code (don't copy the text here, follow it there). If a rule seems to block the task, stop, write it under **Needs Mehdi** in `docs/brainstorming/LEARNINGS.md`, and never bend the rule.

- **Every task:** R-ST-04, R-ST-05, R-NM-01, R-CD-01, R-CD-02, R-CD-03, R-GT-01, R-GT-02, R-GT-03, R-GT-04, R-GT-05
- **This task:** R-TS-03, R-TS-06, R-API-02, R-DB-02 (generated-clean step)

## Implements
- **Requirements:** NFR-TEST-3, NFR-TEST-4, NFR-API-1, NFR-DATA-1
- **Decisions:** 05-architecture "Risk to verify first"

## Touches
- **Files:** `.github/workflows/ci.yml`, `apps/web/playwright.config.ts`, `apps/web/e2e/h264.spec.ts`, `seed/media/*.mp4`
- **Routes:** none
- **Tables:** none

## Read first
- `docs/brainstorming/LEARNINGS.md` (all of it)
- `docs/brainstorming/CONVENTIONS.md` (the IDs above)
- `docs/brainstorming/07-test-strategy.md` (how to test, what is `@critical`)
- `docs/brainstorming/05-architecture.md` (risk to verify first)

## Dependencies
- **Needs done:** 01
- **Parallel:** Beside 02, 04, 05.

## Acceptance tests
- [ ] CI green on a trivial commit; a deliberately failing test tagged `@critical` fails CI, the same failing test without the tag doesn't (then remove both).
- [ ] H.264 spike passes in CI (or the codec fallback is applied and logged).
- [ ] CI fails when a generated file is edited by hand (try once, revert).

## CI-critical tests (tag `@critical`)
None: this task's tests run locally and in the full pre-submit run only ([`docs/brainstorming/07-test-strategy.md`](../07-test-strategy.md) §3). Don't tag them `@critical`.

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
- `ci(repo): run verify and e2e on push`
- `test(web): check h264 playback in playwright`
- `chore(seed): add sample mp4 clips`

## Learnings rule
- **Before:** read `docs/brainstorming/LEARNINGS.md` from top to bottom.
- **After:** append one entry per finding: `### 03 · <date> · <title>`, what happened, the fix, which later tasks it affects.
- **A finding changes a later spec?** Edit that spec and add `> Changed by task 03: …` at its top.
- **It touches a LOCKED doc** (requirements, conventions, data model, API contract, UI design, assumptions)? Don't edit it. Add it under **Needs Mehdi** at the top of `docs/brainstorming/LEARNINGS.md`, then continue with the safest reading.

## Notes
- Remove `h264.spec.ts` in task 34 once the real e2e covers playback.
