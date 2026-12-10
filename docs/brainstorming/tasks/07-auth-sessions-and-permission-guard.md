# 07 · Auth, sessions and permission guard

**Status:** done · **Lane:** A · foundation (by hand) · **Size:** M

## Goal
Login, logout and `/v1/me` with an opaque Valkey session cookie, a global CASL guard that denies every route not explicitly allowed, and the route test that proves it for all 41 routes.

## Scope
- `POST /v1/auth/login` (scrypt check, session id in Valkey with 7-day sliding TTL, cookie httpOnly + SameSite=Lax + Secure from env), `POST /v1/auth/logout` (delete key, clear cookie), `GET /v1/me`.
- Login rate limit in Valkey (per email + IP) → `too_many_login_attempts` 429.
- CASL abilities for `admin` and `learner`; `@Permission(...)` and `@Public()` decorators; global guard: 401 `unauthenticated`, 403 `forbidden`. Valkey down → 503 `service_unavailable` (CP stance), never let through.
- Route test: lists every Nest handler, fails if one has neither `@Permission` nor `@Public`, or has no matrix entry.

## Out of scope
- Login screen (task 20)
- Sign-up, password reset, 2FA (§7)

## Mockup
None: no screen in this task.

## ⚠️ Strict rules: must be fully respected
These rules are not suggestions. Breaking one is a defect even if the feature works, and the task is **not done**.
Read each ID in [`docs/brainstorming/CONVENTIONS.md`](../CONVENTIONS.md) before writing code (don't copy the text here, follow it there). If a rule seems to block the task, stop, write it under **Needs Mehdi** in `docs/brainstorming/LEARNINGS.md`, and never bend the rule.

- **Every task:** R-ST-04, R-ST-05, R-NM-01, R-CD-01, R-CD-02, R-CD-03, R-GT-01, R-GT-02, R-GT-03, R-GT-04, R-GT-05
- **This task:** R-AU-01, R-AU-02, R-AU-03, R-ED-09, R-ED-11, R-ED-04, R-API-05, R-TS-01

## Implements
- **Requirements:** FR-AUTH-1, FR-AUTH-2, FR-AUTH-3, NFR-SEC-0, NFR-SEC-1, NFR-EDU-4, NFR-EDU-9, NFR-CONS-1
- **Decisions:** A-01, A-02, A-03

## Touches
- **Routes:** `POST /v1/auth/login` 🌐, `POST /v1/auth/logout` 👤, `GET /v1/me` 👤
- **Errors:** `invalid_credentials`, `too_many_login_attempts`, `unauthenticated`, `forbidden`, `service_unavailable`, `validation_failed`
- **Tables:** users (read)
- **Files:** `apps/api/src/modules/auth/**`, `apps/api/src/routes.spec.ts`

## Read first
- `docs/brainstorming/LEARNINGS.md` (all of it)
- `docs/brainstorming/CONVENTIONS.md` (the IDs above)
- `docs/brainstorming/07-test-strategy.md` (how to test, what is `@critical`)
- `docs/brainstorming/06b-api-contract.md` (auth rows, access legend)
- `docs/brainstorming/05-architecture.md` (auth module)

## Dependencies
- **Needs done:** 06
- **Parallel:** Beside 08, 09, 19. Blocks every feature route task.

## Acceptance tests
- [ ] Matrix `login`: anonymous, learner and admin → 2xx (public route). `logout`, `me`: anonymous → 401 · learner → 2xx · admin → 2xx.
- [ ] Nominal: login sets an httpOnly SameSite=Lax cookie and a Valkey key with TTL; `me` returns id/name/email/role only; logout deletes the key (next `me` → 401).
- [ ] Validation: login without email → 422 `validation_failed`.
- [ ] Business: wrong password → 401 `invalid_credentials` (same body as unknown email); 6th fast attempt → 429; Valkey stopped → 503, not 200.
- [ ] Route test fails on a handler with no permission (prove once with a temp handler).

## CI-critical tests (tag `@critical`)
These acceptance tests run in permanent CI on every push. Tag them exactly as written in [`docs/brainstorming/07-test-strategy.md`](../07-test-strategy.md) §6:
- matrix rows for login, logout, me
- route test (every handler has a permission or `@Public` and a matrix row)
- cookie flags + logout kills the session
- Valkey down → 503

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
- `feat(auth): add login, logout and me`
- `feat(auth): add casl abilities and global guard`
- `feat(auth): add login rate limit`
- `test(auth): check every route declares a permission`

## Learnings rule
- **Before:** read `docs/brainstorming/LEARNINGS.md` from top to bottom.
- **After:** append one entry per finding: `### 07 · <date> · <title>`, what happened, the fix, which later tasks it affects.
- **A finding changes a later spec?** Edit that spec and add `> Changed by task 07: …` at its top.
- **It touches a LOCKED doc** (requirements, conventions, data model, API contract, UI design, assumptions)? Don't edit it. Add it under **Needs Mehdi** at the top of `docs/brainstorming/LEARNINGS.md`, then continue with the safest reading.
