# 33 · Seed

**Status:** done · **Lane:** G · integration · **Size:** M

## Goal
A re-runnable seed that makes the app demo-ready: 1 admin, 3 learners, 2 published courses with both quiz types and varied progress, 1 draft (§8.3).

## Scope
- `seed` command (compose one-shot service): users (scrypt), courses mirroring the mockup story (Python course: Sara 62 %, Yacine 100 % with certificate, Lina 25 %), second published course with a multi-answer question, one draft; MP4s from `seed/media` uploaded to MinIO with real durations, status ready; activity spread over 14 days; attempts with real snapshots (a failed then retaken one).
- Seed goes through the same services/factories rules (UUIDv7, snapshots via `buildSnapshot`), not hand-written SQL rows.
- README seed accounts table filled.

## Out of scope
- Bulk/fake data generators

## Mockup
None: no screen in this task.

## ⚠️ Strict rules: must be fully respected
These rules are not suggestions. Breaking one is a defect even if the feature works, and the task is **not done**.
Read each ID in [`docs/brainstorming/CONVENTIONS.md`](../CONVENTIONS.md) before writing code (don't copy the text here, follow it there). If a rule seems to block the task, stop, write it under **Needs Mehdi** in `docs/brainstorming/LEARNINGS.md`, and never bend the rule.

- **Every task:** R-ST-04, R-ST-05, R-NM-01, R-CD-01, R-CD-02, R-CD-03, R-GT-01, R-GT-02, R-GT-03, R-GT-04, R-GT-05
- **This task:** R-DB-03, R-DB-08, R-MD-02, R-CD-03 (demo passwords documented, not secrets), R-JB-02, R-TS-05

## Implements
- **Requirements:** FR-OPS-2, FR-OPS-1, NFR-DOC-1
- **Decisions:** 02-deliverables seed outline, mockup story (locked)

## Touches
- **Files:** `apps/api/src/seed/**`, `seed/media/*`, `compose.yaml` (seed service), `README.md` (accounts)
- **Tables:** all (write)
- **Routes:** none

## Read first
- `docs/brainstorming/LEARNINGS.md` (all of it)
- `docs/brainstorming/CONVENTIONS.md` (the IDs above)
- `docs/brainstorming/07-test-strategy.md` (how to test, what is `@critical`)
- `docs/brainstorming/02-deliverables.md` seed outline
- boards 2, 4, 8, 12, 13 (numbers to mirror)

## Dependencies
- **Needs done:** 02, 04, 09, 12, 14 (and the content rules of 10–13)
- **Parallel:** Beside the web tasks.

## Acceptance tests
- [ ] Running the seed twice leaves the same row counts (idempotent).
- [ ] Yacine has exactly one certificate; Sara's % on `/v1/me/courses` is 62.
- [ ] Learner never sees the draft; admin does.
- [ ] Every seeded video plays (signed URL works).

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
- `feat(seed): add users and courses`
- `feat(seed): add learner progress and attempts`
- `docs(readme): add seed accounts`

## Learnings rule
- **Before:** read `docs/brainstorming/LEARNINGS.md` from top to bottom.
- **After:** append one entry per finding: `### 33 · <date> · <title>`, what happened, the fix, which later tasks it affects.
- **A finding changes a later spec?** Edit that spec and add `> Changed by task 33: …` at its top.
- **It touches a LOCKED doc** (requirements, conventions, data model, API contract, UI design, assumptions)? Don't edit it. Add it under **Needs Mehdi** at the top of `docs/brainstorming/LEARNINGS.md`, then continue with the safest reading.
