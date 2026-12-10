# 01 · Monorepo and tooling

**Status:** done · **Lane:** A · foundation (by hand) · **Size:** S

## Goal
Create the pnpm monorepo with the exact layout the annex imposes, and every dev-only guard rail from CONVENTIONS, so every later task starts on a strict, checked base.

## Scope
- pnpm workspace: `apps/api` (NestJS, `src/main.ts` HTTP entry + `src/worker.ts` worker entry, both boot and exit cleanly), `apps/web` (Vite + React + Tailwind, one blank page), `packages/contracts` (empty TypeSpec project), `db/migrations` (empty).
- Shared `tsconfig` with `strict` + `noUncheckedIndexedAccess`; type-aware typescript-eslint (`no-explicit-any`, `no-unsafe-*`), `no-restricted-globals`/`no-restricted-imports` (no `fetch` or direct client import in `apps/web/src/routes|features`, no `kysely` in `*.controller.ts`), eslint-plugin-react-hooks, Prettier.
- `.githooks/commit-msg` plain script with the regex from CONVENTIONS + one-line check; `pnpm prepare` sets `core.hooksPath`.
- Grep scripts in `scripts/`: migrations (ENUM, CREATE FUNCTION except `set_updated_at`, `_url` columns) and web CSS (physical classes/properties).
- Root scripts (names used by every later task, defined in `docs/brainstorming/07-test-strategy.md` §7): `pnpm lint`, `pnpm typecheck`, `pnpm gen` (contracts + Kysely types), `pnpm check` (grep scripts), `pnpm test`, `test:unit`, `test:int`, `test:related`, `test:critical`, `test:e2e`, `test:screens`, `pnpm verify` and `pnpm verify:ci`. Vitest projects split `*.spec.ts` (unit) and `*.int.spec.ts` (integration).
- `.env.example` (no secrets), `.gitignore` keeps `docs/`, `CLAUDE.local.md`, `.env`.

## Out of scope
- Docker compose (task 02), CI (task 03), any route or table.
- Any dependency not in the stack list or 05-architecture "Dependencies this implies".

## Mockup
None: no screen in this task.

## ⚠️ Strict rules: must be fully respected
These rules are not suggestions. Breaking one is a defect even if the feature works, and the task is **not done**.
Read each ID in [`docs/brainstorming/CONVENTIONS.md`](../CONVENTIONS.md) before writing code (don't copy the text here, follow it there). If a rule seems to block the task, stop, write it under **Needs Mehdi** in `docs/brainstorming/LEARNINGS.md`, and never bend the rule.

- **Every task:** R-ST-04, R-ST-05, R-NM-01, R-CD-01, R-CD-02, R-CD-03, R-GT-01, R-GT-02, R-GT-03, R-GT-04, R-GT-05
- **This task:** R-ST-01, R-ST-02, R-ST-03, R-FE-01 (lint rule), R-FE-03 (grep), R-API-09 (lint rule), R-DB-04/05 and R-MD-02 (grep)

## Implements
- **Requirements:** NFR-ARCH-1, NFR-ARCH-2, NFR-CODE-1, NFR-CODE-3, NFR-GIT-1, NFR-SEC-5
- **Decisions:** CONVENTIONS "Automated checks" table (final set)

## Touches
- **Files:** root `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `eslint.config.js`, `.prettierrc`, `.githooks/commit-msg`, `scripts/check-*.sh`, `.env.example`, `apps/*/package.json`, `apps/api/src/{main,worker}.ts`
- **Routes:** none
- **Tables:** none

## Read first
- `docs/brainstorming/LEARNINGS.md` (all of it)
- `docs/brainstorming/CONVENTIONS.md` (the IDs above)
- `docs/brainstorming/07-test-strategy.md` (how to test, what is `@critical`)
- `docs/brainstorming/05-architecture.md` (modules, two entry points, dependencies)
- `docs/brainstorming/02-deliverables.md`

## Dependencies
- **Needs done:** none
- **Parallel:** Start first. Task 08 and 09 (pure functions) can start as soon as this is done.

## Acceptance tests
- [ ] commit-msg hook rejects: a body line, a `Co-Authored-By` trailer, type `feature`, missing scope; accepts `chore(repo): init monorepo`.
- [ ] A temp file with `any` fails `pnpm lint`; a `fetch(` in `apps/web/src/routes` fails; `import { Kysely }` in a `*.controller.ts` fails.
- [ ] `scripts/check-css` flags `ml-2`, `text-right`, `left:`; accepts `ms-2`, `text-start`.
- [ ] `scripts/check-migrations` flags `CREATE TYPE x AS ENUM`, a `CREATE FUNCTION foo`, a `cover_url` column.
- [ ] `pnpm --filter api start` and `start:worker` both boot and stop cleanly.

## CI-critical tests (tag `@critical`)
None: this task's tests run locally and in the full pre-submit run only ([`docs/brainstorming/07-test-strategy.md`](../07-test-strategy.md) §3). Don't tag them `@critical`.

## Definition of done
- [ ] Tests written for every behaviour this task adds, per [`docs/brainstorming/07-test-strategy.md`](../07-test-strategy.md) §2 (unit for rules, integration for routes, run-twice for jobs, screenshots for screens)
- [ ] `pnpm verify` green locally: lint, typecheck, convention checks, generated files clean, **full** unit + integration suite (before task 03, run what exists so far)
- [ ] Every acceptance test above exists (`*.spec.ts` unit, `*.int.spec.ts` integration, beside the code) and passes; critical ones tagged `@critical`
- [ ] Contract or migration touched → `pnpm gen` run; generated files committed with their source, never edited by hand
- [ ] Commits: exactly one line `type(scope): summary`, English, no body, no trailer (no Co-Authored-By); small commits, no squash
- [ ] Diff re-read once against every Strict rule ID above
- [ ] `docs/brainstorming/LEARNINGS.md` updated (finding, or `NN · no finding`)
- [ ] Status set to `done` here and in `docs/brainstorming/tasks/README.md`

## Suggested commits
- `chore(repo): set up pnpm monorepo`
- `build(repo): add strict tsconfig, eslint and prettier`
- `chore(git): add commit-msg hook`
- `chore(repo): add convention check scripts`

## Learnings rule
- **Before:** read `docs/brainstorming/LEARNINGS.md` from top to bottom.
- **After:** append one entry per finding: `### 01 · <date> · <title>`, what happened, the fix, which later tasks it affects.
- **A finding changes a later spec?** Edit that spec and add `> Changed by task 01: …` at its top.
- **It touches a LOCKED doc** (requirements, conventions, data model, API contract, UI design, assumptions)? Don't edit it. Add it under **Needs Mehdi** at the top of `docs/brainstorming/LEARNINGS.md`, then continue with the safest reading.

## Notes
- Graders spot a slip here in seconds (an `any`, a trailer). These guards are what keep the overnight loop honest.
