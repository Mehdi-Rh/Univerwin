# 14 · Certificates: issue job and public check

**Status:** done · **Lane:** D · learner API · **Size:** S

## Goal
When a course is completed, a job issues exactly one certificate with a high-entropy code; anyone can verify a code without login (§4.8).

## Scope
- `certificates.checkAndEnqueue(enrollmentId)`: after commit, if eligible (task 09) enqueue `certificate.issue` with job id `cert:<enrollmentId>`.
- Processor `certificate.issue`: re-check eligibility, insert with `UNIQUE (enrollment_id)` + `ON CONFLICT DO NOTHING`, code = 12 random base32 chars (crypto), set `enrollments.completed_at` once.
- `GET /v1/certificates/{code}` 🌐 → `{holderName, courseTitle, issuedAt}` only (accepts `XXXX-XXXX-XXXX` or plain); `certificate_not_found` 404.

## Out of scope
- Certificate screens (task 26)
- PDF, revocation

## Mockup
None: no screen in this task.

## ⚠️ Strict rules: must be fully respected
These rules are not suggestions. Breaking one is a defect even if the feature works, and the task is **not done**.
Read each ID in [`docs/brainstorming/CONVENTIONS.md`](../CONVENTIONS.md) before writing code (don't copy the text here, follow it there). If a rule seems to block the task, stop, write it under **Needs Mehdi** in `docs/brainstorming/LEARNINGS.md`, and never bend the rule.

- **Every task:** R-ST-04, R-ST-05, R-NM-01, R-CD-01, R-CD-02, R-CD-03, R-GT-01, R-GT-02, R-GT-03, R-GT-04, R-GT-05
- **This task:** R-JB-01, R-JB-02, R-ED-02, R-ED-03, R-AU-02, R-API-05, R-TS-01, R-TS-02, R-TS-03, R-TS-04

## Implements
- **Requirements:** FR-LRN-12, FR-PUB-1, NFR-REL-2, NFR-EDU-2, NFR-EDU-3
- **Decisions:** A-11, A-26, D-07, 05-architecture "Certificate"

## Touches
- **Routes:** GET `/v1/certificates/{code}` 🌐
- **Errors:** `certificate_not_found`, `validation_failed`
- **Tables:** certificates (rw), enrollments (completed_at), users, courses (read)
- **Files:** `apps/api/src/modules/certificates/**`, `apps/api/src/worker.ts`

## Read first
- `docs/brainstorming/LEARNINGS.md` (all of it)
- `docs/brainstorming/CONVENTIONS.md` (the IDs above)
- `docs/brainstorming/07-test-strategy.md` (how to test, what is `@critical`)
- `docs/brainstorming/05-architecture.md` certificate flow
- `docs/brainstorming/ASSUMPTIONS.md` A-26, D-07

## Dependencies
- **Needs done:** 05, 06, 07, 09
- **Parallel:** Beside 10–13. Must be done before 15, 16, 17 (they call `checkAndEnqueue`).

## Acceptance tests
- [ ] Matrix: anonymous, learner and admin → 2xx (public route)
- [ ] Nominal: eligible enrollment → job → one certificate, code matches `^[A-Z2-7]{12}$`; public GET returns name, course, date.
- [ ] Validation: code with wrong length/characters → 422.
- [ ] Business: job run twice / enqueued twice → still one certificate (R-JB-02).
- [ ] Business: not eligible at job time → no certificate.
- [ ] Business: public response has no email or user id (R-ED-03).
- [ ] Business: unknown code → 404 `certificate_not_found`.
- [ ] Business: codes are not sequential (two in a row differ in more than the last char).
- [ ] Every 2xx response body parses with its contract zod schema (R-TS-04).

## CI-critical tests (tag `@critical`)
These acceptance tests run in permanent CI on every push. Tag them exactly as written in [`docs/brainstorming/07-test-strategy.md`](../07-test-strategy.md) §6:
- job twice → one certificate
- public response has no email or user id
- code format `^[A-Z2-7]{12}$` and non-sequential
- matrix row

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
- `feat(certificates): add issue job`
- `feat(certificates): add public verification route`
- `test(certificates): cover issue job and public check`

## Learnings rule
- **Before:** read `docs/brainstorming/LEARNINGS.md` from top to bottom.
- **After:** append one entry per finding: `### 14 · <date> · <title>`, what happened, the fix, which later tasks it affects.
- **A finding changes a later spec?** Edit that spec and add `> Changed by task 14: …` at its top.
- **It touches a LOCKED doc** (requirements, conventions, data model, API contract, UI design, assumptions)? Don't edit it. Add it under **Needs Mehdi** at the top of `docs/brainstorming/LEARNINGS.md`, then continue with the safest reading.
