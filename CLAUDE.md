# CLAUDE.md

Purpose: rules, folders and commands for AI agents working in this repo. Last update: 2026-12-10.

Univerwin "Académie" module: video courses with in-video and end-of-chapter quizzes, server-enforced progression, certificates and admin statistics. Built as a technical assessment. The code is complete (tasks 01–35); current work is docs and final checks.

## Start here

1. [`docs/for-ai/handoff.md`](docs/for-ai/handoff.md): status, risks, what is left. Update it at the end of every session.
2. `CLAUDE.local.md` if it exists (private, not in git). It names the docs to read before a task.
3. The strategy files in [`docs/for-ai/strategy/`](docs/for-ai/strategy/): requirements → decisions → architecture → test plan.

## Rules

- **Scope is LOCKED** ([requirements](docs/for-ai/strategy/requirements.md)). Never add a feature that is not there. A change needs Mehdi's explicit OK.
- **Conventions:** every rule tagged `[STRICT]` or `[LOCKED]` in `docs/brainstorming/CONVENTIONS.md` is non-negotiable. Look a rule up by its ID (for example `grep -n -A8 'R-FE-01' docs/brainstorming/CONVENTIONS.md`).
- **Commits:** exactly one line, English, `type(scope): summary`; types `feat fix perf refactor test docs chore ci build`. No body, no trailer, no `Co-Authored-By`. The `commit-msg` hook in `.githooks/` checks the format.
- **Generated files are never edited by hand:** `packages/contracts/generated/`, `apps/api/src/shared/db/types.ts`. Change the source (`packages/contracts/src/*.tsp`, `db/migrations/*.sql`), run `pnpm gen`, commit the result.
- **Contract first:** TypeSpec → `pnpm gen` → implement.
- **Never skip, delete or weaken a test** to get a green run.
- **IDs are frozen:** code and docs cite FR-, NFR-, D-, A-, P-, R- IDs. Never renumber; new items take the next free number.
- **Facts only:** docs state what the code does. Unknown → write `TODO: confirm` and tell Mehdi.
- **Never push, rebase, reset or switch branch** unless Mehdi asks. Never commit `.env`, keys, `CLAUDE.local.md` or `docs/brainstorming/loop/logs/`.
- **Human docs** (`README.md`, `DESIGN.md`, `docs/one-pagers/`, `docs/annex/`) are written from the AI docs (`docs/for-ai/`), never the other way, and never link into `docs/brainstorming/`.

## Folders

| Path | What |
|---|---|
| `apps/api` | NestJS API (`src/main.ts`) and worker (`src/worker.ts`); modules in `src/modules/`; test helpers in `test/` |
| `apps/web` | React + Vite + Tailwind app (learner and `/admin`); e2e and screen tests in `e2e/` |
| `packages/contracts` | TypeSpec contract (source of truth) and the generated client |
| `db/migrations` | dbmate SQL migrations |
| `seed/` | Demo media used by the seed |
| `scripts/` | Convention checks and their tests |
| `docs/for-ai/` | AI docs: strategy, design, UI spec, handoff, AI log |
| `docs/one-pagers/`, `docs/annex/` | Human docs: one page per topic, details in the annex |
| `docs/brainstorming/` | Working notes: LOCKED planning docs, task specs, build-loop notes. History; edit only if Mehdi asks |

## Commands

| Command | What |
|---|---|
| `docker compose up --build` | Whole stack + seed on http://localhost:8080 |
| `pnpm gen` | Regenerate contract client and DB types (needs Docker) |
| `pnpm verify` | Lint, typecheck, convention checks, generated files clean, all tests. Run before every commit that touches code |
| `pnpm verify:ci` | What CI runs: static checks, `@critical` tests, e2e |
| `pnpm test` / `test:unit` / `test:int` / `test:critical` | Vitest sets (integration needs Docker) |
| `pnpm test:e2e` / `test:screens` | Playwright: learner journey / screenshots |
| `pnpm exec vitest run scripts/docs-links.spec.ts` | Doc links, headings and page length |
