# 10 · Admin courses: CRUD, publish, archive

**Status:** done · **Lane:** C · admin API · **Size:** M

## Goal
Admins create, read, edit, soft-delete, publish and archive courses, with the publish gate (§3.1, §3.3).

## Scope
- `POST /admin/v1/courses` (title, description → draft), `GET /admin/v1/courses/{courseId}` (full admin tree incl. video status and options with `isCorrect`), `PATCH` (title, description, `coverKey` must be this course's key and exist in MinIO), `DELETE` (soft, 204).
- `POST …/publish` from draft or archived (A-04): `course_not_publishable` 409 with `blockers[]` (video not ready, empty course or chapter) and status unchanged. `POST …/archive` published → archived.
- Limits on create (`limit_reached` 409) per 06b.

## Out of scope
- `GET /admin/v1/courses` list + stats (task 18)
- Cover upload URL (task 12)
- Chapters, videos, quizzes (11, 12, 13)

## Mockup
None: no screen in this task.

## ⚠️ Strict rules: must be fully respected
These rules are not suggestions. Breaking one is a defect even if the feature works, and the task is **not done**.
Read each ID in [`docs/brainstorming/CONVENTIONS.md`](../CONVENTIONS.md) before writing code (don't copy the text here, follow it there). If a rule seems to block the task, stop, write it under **Needs Mehdi** in `docs/brainstorming/LEARNINGS.md`, and never bend the rule.

- **Every task:** R-ST-04, R-ST-05, R-NM-01, R-CD-01, R-CD-02, R-CD-03, R-GT-01, R-GT-02, R-GT-03, R-GT-04, R-GT-05
- **This task:** R-API-01, R-API-05, R-API-06, R-API-08, R-API-09, R-AU-02, R-DB-07, R-MD-02, R-TS-01, R-TS-03, R-TS-04, R-TS-05, R-ED-11

## Implements
- **Requirements:** FR-ADM-1, FR-ADM-2, FR-ADM-10, NFR-DATA-3
- **Decisions:** A-04, A-05, A-13, P-04, 06b deep review #5

## Touches
- **Routes:** POST `/admin/v1/courses`; GET/PATCH/DELETE `/admin/v1/courses/{courseId}`; POST `…/publish`; POST `…/archive` (all 🛠)
- **Errors:** `course_not_found`, `course_not_publishable`, `limit_reached`, `validation_failed`
- **Tables:** courses (rw), chapters, videos, quizzes, questions, options (read)
- **Files:** `apps/api/src/modules/content/courses.{controller,service}.ts` + specs, `content/policies.ts`

## Read first
- `docs/brainstorming/LEARNINGS.md` (all of it)
- `docs/brainstorming/CONVENTIONS.md` (the IDs above)
- `docs/brainstorming/07-test-strategy.md` (how to test, what is `@critical`)
- `docs/brainstorming/06b-api-contract.md` admin content
- `docs/brainstorming/ASSUMPTIONS.md` A-04, A-05, P-04

## Dependencies
- **Needs done:** 05, 06, 07
- **Parallel:** Beside 11–17 (different files; shared tables are frozen).

## Acceptance tests
- [ ] Matrix: anonymous → 401 `unauthenticated` · learner → 403 `forbidden` · admin → 2xx
- [ ] Nominal: create → draft; get returns tree; patch title; delete → 204 then 404; publish a ready course → published + `published_at` set; archive → archived; re-publish archived.
- [ ] Validation: empty title → 422; non-UUID id → 422.
- [ ] Business: publish with a `processing` video → 409 `course_not_publishable`, `blockers` names it, status still draft.
- [ ] Business: publish an empty course → 409 with the empty blocker.
- [ ] Business: archive a draft → 409; delete twice → second 404.
- [ ] Business: `coverKey` of another course, or a key with no object → 422 `validation_failed`.
- [ ] Every 2xx response body parses with its contract zod schema (R-TS-04).

## CI-critical tests (tag `@critical`)
These acceptance tests run in permanent CI on every push. Tag them exactly as written in [`docs/brainstorming/07-test-strategy.md`](../07-test-strategy.md) §6:
- publish with a not-ready video → 409 with blockers, status unchanged
- publish an empty course → 409
- matrix rows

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
- `feat(content): add admin course crud`
- `feat(content): add publish gate and archive`
- `test(content): cover admin course routes`

## Learnings rule
- **Before:** read `docs/brainstorming/LEARNINGS.md` from top to bottom.
- **After:** append one entry per finding: `### 10 · <date> · <title>`, what happened, the fix, which later tasks it affects.
- **A finding changes a later spec?** Edit that spec and add `> Changed by task 10: …` at its top.
- **It touches a LOCKED doc** (requirements, conventions, data model, API contract, UI design, assumptions)? Don't edit it. Add it under **Needs Mehdi** at the top of `docs/brainstorming/LEARNINGS.md`, then continue with the safest reading.
