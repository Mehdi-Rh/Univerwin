# Conventions (single source of truth) · LOCKED (2026-12-08)

Locked by Mehdi. Changes need his explicit OK.

**[STRICT]** = written in the brief (annex §10 or spec §3–§8), worded as the brief says it. Breaking it is a defect.
**[LOCKED]** = not in the brief, but approved by Mehdi and locked in `01-requirements.md` (edtech additions, project rules). Same weight as STRICT, but kept apart so the brief's own rules stay unmixed.
**[DEFAULT]** = our own choice inside what the brief allows; change only with a logged reason. Never contradicts a STRICT rule.
Every task spec lists the rule IDs it touches under "Strict rules". Don't copy rule text into specs: reference the ID.
**Check:** `auto` = enforced by a tool (planned below), `manual` = morning review checklist.

## Structure & stack (§10.1)
| ID | Tag | Rule | Check | NFR |
|---|---|---|---|---|
| R-ST-01 | STRICT | pnpm monorepo: `apps/api` (HTTP API + BullMQ worker), `apps/web` (learner space + admin space under `/admin`), `packages/contracts` (TypeSpec, OpenAPI, generated client and zod schemas), `db/migrations` (dbmate SQL) | manual | ARCH-1 |
| R-ST-02 | STRICT | API and worker = same NestJS code, two entry points | manual | ARCH-1 |
| R-ST-03 | STRICT | Stack exactly: NestJS, Postgres 17, Kysely + kysely-codegen, dbmate, BullMQ/Valkey, MinIO, TypeSpec + @hey-api/openapi-ts, CASL, React + Vite + TanStack Query + React Router + Tailwind, Vitest + Testcontainers + Playwright | manual: package.json review | ARCH-2 |
| R-ST-04 | STRICT | No other major dependency (no ORM, no heavy UI library) | manual: package.json review | CODE-3 |
| R-ST-05 | STRICT | TypeScript strict everywhere, no `any` | auto: tsc strict + eslint `no-explicit-any` | CODE-1 |

## Naming (§10.2)
| ID | Tag | Rule | Check | NFR |
|---|---|---|---|---|
| R-NM-01 | STRICT | English in code, routes, DB | manual | UX-5 |
| R-NM-02 | STRICT | DB `snake_case`, JSON `camelCase` | Kysely CamelCasePlugin + manual | DATA-2, API-2 |
| R-NM-03 | DEFAULT | UI text in French | manual | UX-5 |

## Database (§10.3)
| ID | Tag | Rule | Check | NFR |
|---|---|---|---|---|
| R-DB-01 | STRICT | Every change via a dbmate SQL migration | manual | DATA-1 |
| R-DB-02 | STRICT | Regenerate Kysely types after each migration and commit them | auto: CI diff check | DATA-1 |
| R-DB-03 | STRICT | UUIDv7 ids | manual | DATA-2 |
| R-DB-04 | STRICT | `text` + `CHECK`, never `CREATE TYPE … ENUM` | auto: grep migrations | DATA-2 |
| R-DB-05 | STRICT | Only constraints, indexes, `updated_at` triggers; no business logic in SQL functions | auto: grep `CREATE FUNCTION` except the updated_at one | DATA-2 |
| R-DB-06 | STRICT | Every foreign key has an index | auto: schema test | DATA-2 |
| R-DB-07 | STRICT | `deleted_at` soft delete on content tables | auto: schema test | DATA-3 |
| R-DB-08 | STRICT | Each attempt keeps the questions and answers as they were when it was made (spec §3.5, not annex) | test | DATA-3 |

## API (§10.4)
| ID | Tag | Rule | Check | NFR |
|---|---|---|---|---|
| R-API-01 | STRICT | Contract first: write the route in TypeSpec, generate (OpenAPI, then client, types, zod schemas and TanStack Query hooks via @hey-api/openapi-ts), then implement | manual | API-1 |
| R-API-02 | STRICT | Generated files never edited by hand | auto: CI regenerate + git diff | API-1 |
| R-API-03 | STRICT | Learner routes `/v1/...`, admin `/admin/v1/...` | manual (routes come from the contract) | API-2 |
| R-API-04 | STRICT | Cursor pagination `{ items, nextCursor }`, no offset, every list has a limit | manual | API-4 |
| R-API-05 | STRICT | Errors RFC 9457 `application/problem+json` with stable `code` | test | API-3 |
| R-API-06 | STRICT | One business exception with a code + one global filter | manual | API-3 |
| R-API-07 | STRICT | `Idempotency-Key` on every action a double click must not repeat (quiz submit is the brief's example) | test | REL-3 |
| R-API-08 | STRICT | Every input validated with generated zod schemas | manual | API-5 |
| R-API-09 | STRICT | Controller = HTTP only: declares the route and its permission, uses the contract types, calls the service. Service = the logic, with Kysely. Tests beside the code (`*.spec.ts`) | auto: no-restricted-imports (no Kysely in controllers) + manual | CODE-2 |

## Auth & permissions (§10.5)
| ID | Tag | Rule | Check | NFR |
|---|---|---|---|---|
| R-AU-01 | STRICT | Opaque session in httpOnly cookie, stored in Valkey with TTL; no JWT | manual | SEC-0 |
| R-AU-02 | STRICT | Every route declares a CASL permission; public routes marked; global guard denies the rest | test: route list vs permissions | SEC-1 |
| R-AU-03 | STRICT | Roles `admin`, `learner` only | manual | SEC-1 |
| R-AU-04 | STRICT | Data rules (enrolled, published) = module policy functions, tested separately | test | SEC-2 |
| R-AU-05 | STRICT | Correct answers never sent to the browser (spec §4.6, not annex) | test | SEC-3 |

## Side effects & media (§10.6, §10.7)
| ID | Tag | Rule | Check | NFR |
|---|---|---|---|---|
| R-JB-01 | STRICT | Side effect = any work the HTTP response doesn't need (video processing, certificate, notification, external call). The handler reads and writes data, then enqueues a job; the worker does the work | manual | REL-2 |
| R-JB-02 | STRICT | Jobs idempotent: run twice, same result | test | REL-2 |
| R-JB-03 | DEFAULT | Bonus: transactional outbox (job recorded in the same transaction as the data), if time allows | – | REL-2 |
| R-MD-01 | STRICT | Browser uploads straight to MinIO via presigned URL; file never through the API | manual | MEDIA-1 |
| R-MD-02 | STRICT | DB stores storage keys, never URLs; API generates a signed read URL on demand | auto: grep `_url` columns in migrations | SEC-4 |
| R-MD-03 | STRICT | The worker processes the file (here: reads the duration) | manual | MEDIA-1 |

## Frontend (§10.8)
| ID | Tag | Rule | Check | NFR |
|---|---|---|---|---|
| R-FE-01 | STRICT | Server data only via TanStack Query + generated hooks; no hand-written `fetch` in screens | auto: ESLint ban on `fetch` and on direct API-client imports in screens (generated hooks only) | FE-1 |
| R-FE-02 | STRICT | Every screen handles errors by RFC 9457 code | manual | UX-2 |
| R-FE-03 | STRICT | Logical CSS properties (`margin-inline-start`, `ps-4`…), never left/right, to support right-to-left Arabic | auto: grep script for `ml-`, `mr-`, `pl-`, `pr-`, `left-`, `right-`, `text-left`, `text-right`, `left:`, `right:` | UX-4 |
| R-FE-04 | STRICT | Global store (zustand or other) only for UI state; server data stays in TanStack Query | manual | FE-1 |
| R-FE-05 | STRICT | Loading, empty and error states on every screen; responsive, usable on mobile (spec §6, not annex) | manual | UX-2, UX-3 |

## Tests (§10.9)
| ID | Tag | Rule | Check | NFR |
|---|---|---|---|---|
| R-TS-01 | STRICT | Per route: permission matrix (anonymous, learner, admin, with the expected result for each) + nominal path + validation error | auto: test that every route has a matrix entry | TEST-1 |
| R-TS-02 | STRICT | Unit tests: progression, score, certificate eligibility | manual | TEST-2 |
| R-TS-03 | STRICT | Integration on real Postgres + Valkey (Testcontainers) | manual | TEST-3 |
| R-TS-04 | STRICT | API responses validated with contract zod schemas | manual | TEST-3 |
| R-TS-05 | STRICT | Test data via factories | manual | TEST-3 |
| R-TS-06 | STRICT | One Playwright e2e: learner watches, answers the quiz, progress is saved (spec §8) | CI | TEST-4 |

## Code (§10.10)
| ID | Tag | Rule | Check | NFR |
|---|---|---|---|---|
| R-CD-01 | STRICT | Minimum code; no speculative option; no single-use abstraction | manual | CODE-1 |
| R-CD-02 | STRICT | Clear names, small functions; comments only for a why, one line | manual | CODE-1 |
| R-CD-03 | STRICT | No secrets in the repo; `.env.example` only | `.env` in .gitignore + manual | SEC-5 |

**R-CD-02 broken on purpose (Mehdi, 2026-12-10).** The code was written by the AI build loop. Mehdi must read and change it by hand, so every function, component, CSS token and file gets a short comment in simple English: what it does, what it does not do, and why when the reason is not clear. These comments can be longer than one line and can say "what", not only "why". Mehdi knows R-CD-02 comes from the brief (§10.10) and accepts that reviewers may see it as broken. Rule for new code: write the same kind of comment. The comments never change behaviour; generated files get none.

## Git (§10.11)
| ID | Tag | Rule | Check | NFR |
|---|---|---|---|---|
| R-GT-01 | STRICT | Exactly one line `type(scope): summary`, English | auto: commit-msg hook | GIT-1 |
| R-GT-02 | STRICT | Types: feat, fix, perf, refactor, test, docs, chore, ci, build. Scope = the area concerned (academy, db, web, contracts…) | auto: commit-msg hook | GIT-1 |
| R-GT-03 | STRICT | No body, no trailer (no Co-Authored-By) | auto: commit-msg hook | GIT-1 |
| R-GT-04 | DEFAULT | Small commits, no squash | manual | – |
| R-GT-05 | LOCKED | Only deliverables are pushed; working notes in `docs/` (gitignored) | auto: .gitignore | – |

## Approved additions (LOCKED, beyond the brief)
| ID | Tag | Rule | Check | NFR |
|---|---|---|---|---|
| R-ED-01 | LOCKED | Attempt `startedAt` / `submittedAt` | test | EDU-1 |
| R-ED-02 | LOCKED | Certificate code high-entropy, non-sequential | test | EDU-2 |
| R-ED-03 | LOCKED | Public certificate page: name, course, date only | test | EDU-3 |
| R-ED-04 | LOCKED | Data minimisation, no third-party trackers | manual | EDU-4 |
| R-ED-05 | LOCKED | Short-lived signed video URLs | manual | EDU-5 |
| R-ED-06 | LOCKED | Accessibility basics on player and quiz (keyboard, focus, aria-live, contrast, reduced motion) | auto: @axe-core/playwright in the e2e + manual keyboard check | EDU-6 |
| R-ED-07 | LOCKED | `preload="metadata"`, lazy images, progress `keepalive` + retry | manual | EDU-7 |
| R-ED-08 | LOCKED | Stats only from progress and attempts | manual | EDU-8 |
| R-ED-09 | LOCKED | Login rate limit; cookie SameSite=Lax, Secure via env | test | EDU-9 |
| R-ED-10 | LOCKED | Progress write = one indexed upsert; stats queries indexed | manual | EDU-10 |
| R-ED-11 | LOCKED | CP core in Postgres transactions, refuse when Valkey is down; AP edges (retry, jobs, stale stats) | manual | CONS-1 |
| R-ED-12 | LOCKED | README "Edtech considerations" section | manual | DOC-2 |

## Automated checks (dev-only, final set)
Each layer catches what the others can't. All are dev dependencies; nothing ships at runtime.

| Layer | What it catches | Rules |
|---|---|---|
| `tsc` strict + `noUncheckedIndexedAccess` | type holes, unchecked index access | R-ST-05 |
| typescript-eslint (type-aware): `no-explicit-any`, `no-unsafe-*` | explicit and leaked `any` | R-ST-05 |
| ESLint `no-restricted-globals` / `no-restricted-imports` | `fetch` or direct API-client imports in web screens; Kysely imported in a controller | R-FE-01, R-API-09 |
| eslint-plugin-react-hooks | broken hook rules | R-CD-02 |
| Prettier | formatting noise in diffs | R-CD-02 |
| commit-msg hook: plain script in `.githooks/`, `git config core.hooksPath`; regex `^(feat\|fix\|perf\|refactor\|test\|docs\|chore\|ci\|build)\([a-z0-9-]+\): .+$`, one line only | format, body, trailers | R-GT-01…03 |
| grep script: migrations | `ENUM`, `CREATE FUNCTION` other than updated_at, `_url` columns | R-DB-04, R-DB-05, R-MD-02 |
| grep script: web CSS | physical classes/properties (`ml-`, `pr-`, `left-`, `text-right`, `left:`…) | R-FE-03 |
| CI "generated is clean": regenerate TypeSpec, hey-api, kysely-codegen, then `git diff --exit-code` | hand-edited or stale generated files | R-API-02, R-DB-02 |
| Schema test (one integration test on the migrated DB) | FK without index; content table without `deleted_at` | R-DB-06, R-DB-07 |
| Route test | route without a permission or without a matrix entry | R-AU-02, R-TS-01 |
| @axe-core/playwright inside the existing e2e | accessibility violations on player and quiz | R-ED-06 |

**Dropped as out of scope, redundant or low value for a 1-day build:** dependency allowlist (a glance at package.json does it), route-prefix test (routes come from the contract), offset grep (contract review), gitleaks / secret scanning (`.env` is gitignored and `.env.example` holds no secrets), coverage thresholds (the brief grades which tests exist, not a percentage).

## Manual review checklist (morning)
R-ST-01/02, R-NM-01, R-DB-01/03/07, R-API-01/06/08/09, R-AU-03, R-JB-01, R-MD-01, R-FE-02/04/05, R-CD-01/02, R-ED-04…08/10/11.

## Annex §10 → rule coverage (strict recheck, 2026-12-08)

| Annex | Bullet | Rule |
|---|---|---|
| 10.1 | Monorepo layout (4 entries, API + worker same code, web with /admin) | R-ST-01, R-ST-02 |
| 10.1 | TypeScript strict, no any | R-ST-05 |
| 10.1 | NestJS / Postgres 17 + Kysely + kysely-codegen / dbmate SQL / BullMQ on Valkey / MinIO presigned / TypeSpec → OpenAPI → hey-api / CASL / React, Vite, TanStack Query, React Router, Tailwind / Vitest, Testcontainers, Playwright | R-ST-03 |
| 10.1 | No other major dependency (ORM, heavy UI lib) | R-ST-04 |
| 10.2 | English in code, routes, DB | R-NM-01 |
| 10.2 | DB snake_case, JSON camelCase | R-NM-02 |
| 10.2 | UI may be French | R-NM-03 (DEFAULT: we choose French) |
| 10.3 | Every change via dbmate migration | R-DB-01 |
| 10.3 | Regenerate and commit Kysely types after each migration | R-DB-02 |
| 10.3 | UUIDv7 | R-DB-03 |
| 10.3 | text + CHECK, no enum | R-DB-04 |
| 10.3 | Only constraints, indexes, updated_at triggers; no logic in SQL functions | R-DB-05 |
| 10.3 | Every FK indexed | R-DB-06 |
| 10.3 | deleted_at on content tables | R-DB-07 |
| 10.4 | Contract first; generated files never hand-edited | R-API-01, R-API-02 |
| 10.4 | /v1 and /admin/v1 | R-API-03 |
| 10.4 | Cursor `{ items, nextCursor }`, no offset; every list limited | R-API-04 |
| 10.4 | RFC 9457 with stable code | R-API-05 |
| 10.4 | Idempotency-Key on double-click-sensitive actions | R-API-07 |
| 10.4 | Inputs validated with generated zod | R-API-08 |
| 10.4 | Module: controller / service / one business exception + global filter / tests beside code | R-API-09, R-API-06 |
| 10.5 | Opaque httpOnly session in Valkey with TTL, no JWT | R-AU-01 |
| 10.5 | CASL per route, explicit public routes, global guard | R-AU-02 |
| 10.5 | Two roles | R-AU-03 |
| 10.5 | Data rules as module policy functions, tested separately | R-AU-04 |
| 10.6 | Definition of side effect; handler writes then enqueues; worker works | R-JB-01 |
| 10.6 | Jobs idempotent | R-JB-02 |
| 10.6 | Bonus outbox | R-JB-03 |
| 10.7 | Direct presigned upload, never through API | R-MD-01 |
| 10.7 | Keys not URLs; signed read URL on demand | R-MD-02 |
| 10.7 | Worker processes the file | R-MD-03 |
| 10.8 | TanStack Query + generated hooks, no hand fetch | R-FE-01 |
| 10.8 | Errors handled by RFC 9457 code | R-FE-02 |
| 10.8 | Logical CSS, never left/right | R-FE-03 |
| 10.8 | Global store only for UI state | R-FE-04 |
| 10.9 | Per-route matrix (3 roles), nominal, validation error | R-TS-01 |
| 10.9 | Unit tests: progression, score, certificate eligibility | R-TS-02 |
| 10.9 | API responses validated with contract zod | R-TS-04 |
| 10.9 | Factories | R-TS-05 |
| 10.1 (tests row) | Integration on real Postgres + Valkey with Testcontainers; Playwright e2e | R-TS-03, R-TS-06 |
| 10.10 | Minimum code, no speculative option, no single-use abstraction | R-CD-01 |
| 10.10 | Clear names, small functions, one-line why comments | R-CD-02 |
| 10.10 | No secrets, .env.example | R-CD-03 |
| 10.11 | One line, English, `type(scope): summary` | R-GT-01 |
| 10.11 | Allowed types, scope = area | R-GT-02 |
| 10.11 | No body, no trailer | R-GT-03 |

All 46 annex bullets map to a STRICT rule (R-NM-03 is DEFAULT because the annex makes French optional). STRICT rules that come from the spec rather than the annex are labelled in their row: R-DB-08, R-AU-05, R-FE-05, R-TS-06. DEFAULT rules (R-NM-03, R-JB-03, R-GT-04) contradict nothing and add no dependency.
