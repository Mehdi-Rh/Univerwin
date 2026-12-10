# 00 · Decode the evaluation

Source: `test-academie.pdf` (Univerwin, "Test technique : module Académie"). Step 0 only: what is graded, what to deliver, what is non-negotiable, where the risk is.

## 1. What is graded (section 9) and how they will check it

| # | Criterion | What they look at | How a reviewer will likely probe it |
|---|---|---|---|
| 1 | Data model | Constraints, indexes, soft delete, attempt history preserved | Read migrations: CHECKs, FK indexes, UUIDv7, `deleted_at`. Edit a question, then look at an old attempt. Delete content, then check progress still exists. |
| 2 | Progression | Anti-skip, duplicate / out-of-order sends, resume | Seek past max in the player; call the progress API with a big jump; replay or reorder requests; reload and expect resume. |
| 3 | Security | Roles respected, drafts invisible, correct answers never sent | Hit admin routes as learner/anonymous; fetch a draft course by id; inspect quiz JSON in devtools for any "correct" flag. |
| 4 | API | TypeSpec contract, generated client, errors, pagination | Is TypeSpec the source? Are generated files untouched? `problem+json` with stable codes? Cursor `{ items, nextCursor }`, limits on every list. |
| 5 | Tests | Business rules, permission matrix, e2e | `pnpm test` green; per route: anonymous/learner/admin matrix + happy path + validation error; Playwright watch → quiz → progress saved. |
| 6 | Design & UX | Visual quality and fluidity, admin and learner | **Weighs as much as the code.** Drag-and-drop reorder, upload progress, quiz placement from preview, readable stats, loading/empty/error states, mobile. |
| 7 | Code | Clarity and simplicity | Minimal code, no speculative abstraction, small functions, one-line "why" comments only. |

Implicit criterion: **following the annex conventions** (section 10, "à respecter"). A stack or convention miss is visible in seconds and reads as "didn't read the brief".

## 2. Deliverables (section 8)

1. Git repo, commits in annex format.
2. `docker compose up` starts everything: Postgres, Valkey, MinIO, API, worker, web.
3. Seed: 1 admin + 3 learners; 2 published courses with both quiz types (in-video and end-of-chapter) and varied progress; 1 draft course.
4. Green tests: per-route matrix/nominal/validation; progression and scoring rules; one Playwright e2e.
5. `README.md`: run the project, run the tests, seed accounts.
6. `DESIGN.md`, **one page**: table schema, anti-skip rules, how stats are computed.

## 3. Time budget

- The brief allows **2 days**; Mehdi chose to deliver in **1 day (+ night loop)** at high quality. Plan for 1 day. Deadline and submission channel: still to confirm.
- Scope is large for either budget (~13 screens, ~40 routes, 2 jobs, full test matrix), so the plan's cut order still applies: outbox bonus → charts become tables → single sort key. Never cut anti-skip, permission matrix, attempt snapshot, e2e, seed.

## 4. Hard constraints (annex, section 10)

**Structure & stack**
- pnpm monorepo: `apps/api` (NestJS HTTP + BullMQ worker, same code, two entry points), `apps/web` (React, learner + `/admin`), `packages/contracts` (TypeSpec → OpenAPI → generated client/zod/hooks), `db/migrations` (dbmate SQL).
- TypeScript strict, **no `any`**. Postgres 17 + Kysely + kysely-codegen. dbmate SQL only. BullMQ on Valkey. MinIO presigned URLs. `@hey-api/openapi-ts`. CASL. React + Vite + TanStack Query + React Router + Tailwind. Vitest + Testcontainers (real Postgres/Valkey) + Playwright.
- **No other major dependency** (no ORM, no heavy UI library).

**Naming**: English in code/routes/DB; DB `snake_case`, JSON `camelCase`; UI may be French.

**Database**
- Every change via a dbmate migration; regenerate and **commit** Kysely types after each.
- UUIDv7 ids; `text + CHECK`, no enums; only constraints, indexes and `updated_at` triggers, **no business logic in SQL**; every FK indexed; `deleted_at` on content tables.

**API**
- Contract first: TypeSpec → generate → implement. Never hand-edit generated files.
- Learner routes `/v1/...`, admin `/admin/v1/...`.
- Cursor pagination `{ items, nextCursor }`, no offset; every list has a limit.
- RFC 9457 `application/problem+json` with stable `code` (e.g. `quiz_not_answered`, `course_not_published`).
- `Idempotency-Key` on double-click-sensitive actions (quiz submit).
- Every input validated with generated zod schemas.
- Module shape: Controller (HTTP + permission only) → Service (logic, Kysely) → one business exception with a code, mapped by a global filter → `*.spec.ts` beside the code.

**Auth & permissions**
- Opaque session in httpOnly cookie, stored in Valkey with TTL. **No JWT.**
- Every route declares a CASL permission; public routes marked explicitly; a global guard denies everything else.
- Roles: `admin`, `learner`. Data-dependent rules ("enrolled", "published") are module policy functions, tested separately.

**Side effects**: handler writes data then enqueues; worker does the work; jobs idempotent. Bonus: transactional outbox.

**Media**: browser uploads straight to storage; file never passes through the API; DB stores keys, never URLs; API signs read URLs on demand; worker reads duration (ffprobe).

**Frontend**: data only via TanStack Query + generated hooks, **no hand-written fetch** in screens; errors handled per RFC 9457 code; **logical CSS only** (`ps-4`, `margin-inline-start`, never left/right) for RTL; global store only for UI state.

**Tests**: per route matrix (anonymous/learner/admin) + nominal + validation error; unit tests for progression, score, certificate eligibility; API responses validated against contract zod schemas; data via factories.

**Code**: minimum code, no speculative options, no single-use abstractions; no secrets (`.env.example` only).

**Commits**: exactly one line, English, `type(scope): summary`; types feat/fix/perf/refactor/test/docs/chore/ci/build; **no body, no trailer** (turn off Co-Authored-By in any tooling).

## 5. Top risks

1. **Convention slips that are cheap to spot**: a commit with a trailer, an `any`, a hand-written `fetch`, a `left:` in CSS, an enum type, an offset param. Mitigation: a conventions checklist + lint/CI checks from day one.
2. **Anti-skip done only in the player.** The grader will call the API directly. Server must cap credit at 2× elapsed, ignore duplicate/out-of-order sends, and refuse progress past an unanswered in-video quiz.
3. **Leaking correct answers** through a shared model or an admin DTO reused for learners. Needs a separate contract model and a test that asserts absence.
4. **`docker compose up` failing on a fresh clone**: MinIO bucket + CORS, browser-reachable presign host, ffprobe in the worker image, migrations + seed ordering. One failure here sinks everything else.
5. **Design under-invested.** It counts as much as the code; leaving UI to the end is the classic trap.
6. **Test matrix volume** (3 roles × every route + nominal + validation). Needs a table-driven helper early, not hand-written tests per route.
7. **Contract-first friction**: TypeSpec + hey-api setup and the regenerate-and-commit loop (also for Kysely types) can eat hours if not wired first.
8. **Attempt history**: editing a question must not alter past attempts, so attempts need a snapshot.
9. **Time**: 1 day for this scope is tight; scope cuts must be decided in advance, not at the end.

## Open questions for Mehdi
- Exact deadline and how to submit?
