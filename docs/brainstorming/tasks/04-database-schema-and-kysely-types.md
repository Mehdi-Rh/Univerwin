# 04 · Database schema and Kysely types

**Status:** done · **Lane:** A · foundation (by hand) · **Size:** M

## Goal
The full schema from the locked data model, in dbmate SQL, with Kysely types generated and the schema test guarding the annex rules. Frozen after this task so features don't block each other.

## Scope
- Migration 1: `set_updated_at()` trigger function. Migrations 2+: every table, CHECK, unique and partial index, composite FK of `06a-data-model.md`, exactly as written.
- kysely-codegen with `CamelCasePlugin`; output committed under `apps/api/src/shared/db/types.ts` (generated, never edited).
- UUIDv7 generated in the app (`uuidv7` lib), one helper.
- Testcontainers helper: start Postgres 17, run dbmate migrations, give a Kysely instance.
- Schema test: every FK column has an index whose leading column it is; every content table has `deleted_at`; no ENUM types.

## Out of scope
- Seed (task 33)
- Factories (task 06)
- Any column or table not in 06a (needs Mehdi)

## Mockup
None: no screen in this task.

## ⚠️ Strict rules: must be fully respected
These rules are not suggestions. Breaking one is a defect even if the feature works, and the task is **not done**.
Read each ID in [`docs/brainstorming/CONVENTIONS.md`](../CONVENTIONS.md) before writing code (don't copy the text here, follow it there). If a rule seems to block the task, stop, write it under **Needs Mehdi** in `docs/brainstorming/LEARNINGS.md`, and never bend the rule.

- **Every task:** R-ST-04, R-ST-05, R-NM-01, R-CD-01, R-CD-02, R-CD-03, R-GT-01, R-GT-02, R-GT-03, R-GT-04, R-GT-05
- **This task:** R-DB-01, R-DB-02, R-DB-03, R-DB-04, R-DB-05, R-DB-06, R-DB-07, R-DB-08, R-NM-02, R-MD-02, R-ED-01, R-ED-02, R-ED-10, R-TS-03

## Implements
- **Requirements:** NFR-DATA-1, NFR-DATA-2, NFR-DATA-3, NFR-EDU-1, NFR-EDU-2, NFR-EDU-10, FR-LRN-3, FR-ADM-9, FR-ADM-10
- **Decisions:** 06a (locked), A-06, A-07, A-08, A-12, A-13, A-26

## Touches
- **Tables:** users, courses, chapters, videos, quizzes, questions, options, enrollments, video_progress, quiz_attempts, certificates
- **Files:** `db/migrations/*.sql`, `apps/api/src/shared/db/{types.ts,db.ts,uuid.ts}`, `apps/api/test/db.ts`, `apps/api/src/shared/db/schema.spec.ts`
- **Routes:** none

## Read first
- `docs/brainstorming/LEARNINGS.md` (all of it)
- `docs/brainstorming/CONVENTIONS.md` (the IDs above)
- `docs/brainstorming/07-test-strategy.md` (how to test, what is `@critical`)
- `docs/brainstorming/06a-data-model.md` (all of it, incl. deep review)

## Dependencies
- **Needs done:** 01
- **Parallel:** Beside 02, 03, 05. Blocks every backend feature task.

## Acceptance tests
- [ ] Schema test (FK indexes, `deleted_at`, no enums) passes.
- [ ] Constraint tests on the migrated DB: duplicate enrolment refused; `ready` video without duration refused; in-video quiz pointing at another chapter's video refused (composite FK); second live end-of-chapter quiz in a chapter refused; certificate code not matching `^[A-Z2-7]{12}$` refused; attempt with `submitted_at < started_at` refused.
- [ ] Soft-deleted chapter frees its `position` (partial unique index).
- [ ] `pnpm gen` then `git diff --exit-code` is clean.

## CI-critical tests (tag `@critical`)
These acceptance tests run in permanent CI on every push. Tag them exactly as written in [`docs/brainstorming/07-test-strategy.md`](../07-test-strategy.md) §6:
- schema rules test (FK indexes, `deleted_at`, no enums)
- constraint tests (duplicate enrolment, ready video without duration, cross-chapter quiz, second end quiz, certificate code format, attempt timestamps)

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
- `feat(db): add updated_at trigger`
- `feat(db): add content tables`
- `feat(db): add learning tables`
- `build(db): generate kysely types`
- `test(db): add schema rules test`

## Learnings rule
- **Before:** read `docs/brainstorming/LEARNINGS.md` from top to bottom.
- **After:** append one entry per finding: `### 04 · <date> · <title>`, what happened, the fix, which later tasks it affects.
- **A finding changes a later spec?** Edit that spec and add `> Changed by task 04: …` at its top.
- **It touches a LOCKED doc** (requirements, conventions, data model, API contract, UI design, assumptions)? Don't edit it. Add it under **Needs Mehdi** at the top of `docs/brainstorming/LEARNINGS.md`, then continue with the safest reading.

## Notes
- No business logic in SQL: cross-table rules (atSecond < duration, ≥ 1 correct option) live in services.
