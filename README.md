# Univerwin · Académie module

Video courses with in-video and end-of-chapter quizzes, server-enforced progression (no skipping ahead), certificates and admin statistics.

New here? Read **[STORY.md](STORY.md)** first: one page on why the project looks the way it does.

## Quick start

You need **Docker** (with Compose) and nothing else to run the app.

```bash
cp .env.example .env    # optional: compose.yaml has the same defaults
docker compose up --build
```

Then open **http://localhost:8080** and log in with a [seed account](#seed-accounts).

`docker compose up` starts Postgres 17, Valkey 8, MinIO, runs the migrations and the seed, then starts the API, the worker and the web app. The web app opens once the seed has run.

| What | URL |
|---|---|
| Web app (learner and admin) | http://localhost:8080 |
| API (behind the web app's proxy) | http://localhost:8080/v1/… and http://localhost:8080/admin/v1/… |
| MinIO console (video files) | http://localhost:9001 (user and password in `.env.example`) |

Ports can be changed in `.env` (`WEB_PORT`, `MINIO_PORT`, `MINIO_CONSOLE_PORT`).

## Seed accounts

<!-- FINAL (task 35): fill from seed/ once task 33 is done. Demo passwords only, not secrets. -->

| Role | Email | Password | State in seed |
|---|---|---|---|
| admin | TODO | TODO | – |
| learner | TODO | TODO | TODO (e.g. new, nothing started) |
| learner | TODO | TODO | TODO (e.g. halfway through a course) |
| learner | TODO | TODO | TODO (e.g. finished a course, has a certificate) |

The seed also has 2 published courses (both quiz types, in-video and end-of-chapter) and 1 draft course.

## Run the tests

Integration tests start their own Postgres, Valkey and MinIO containers (Testcontainers), so **Docker must be running**. You need Node 24 and pnpm (`corepack enable`).

```bash
pnpm install
pnpm test           # all unit + integration tests
pnpm test:critical  # only the high-risk tests (what CI runs on every push)
pnpm test:e2e       # the Playwright journey: watch a video, answer the quiz, progress saved
pnpm verify         # lint, typecheck, convention checks, generated files clean, all tests
```

What is tested, and why: every route is tested for the 3 callers (anonymous, learner, admin), its happy path and a validation error; the progression, scoring and certificate rules have unit tests; one end-to-end test walks the learner journey. <!-- FINAL (task 35): add the final test counts (files / tests) and the e2e + axe result. -->

## Project layout

```
apps/api            NestJS API (main.ts) and background worker (worker.ts)
  src/modules/      auth · content · media · learning · assessment · certificates · stats
  test/             test app, factories, the permission matrix (one row per route)
apps/web            React + Vite + Tailwind web app
packages/contracts  TypeSpec contract (the source of truth) and the generated client
db/migrations       SQL migrations (dbmate)
seed/               demo data loaded by `docker compose up`
scripts/            convention checks used by `pnpm verify`
```

## Generated code

The API contract is written in TypeSpec (`packages/contracts/src/*.tsp`). Everything else is generated from it and from the database, and is never edited by hand:

```bash
pnpm gen   # TypeSpec → OpenAPI → typed client and TanStack Query hooks; migrations → Kysely DB types
```

`pnpm check:gen` fails if a generated file is out of date.

## Stack

| Part | Choice |
|---|---|
| API | NestJS, Kysely (typed SQL, no ORM), zod validation, errors as RFC 9457 `problem+json` with stable codes |
| Jobs | BullMQ on Valkey (video probe, certificate issue), idempotent so a job can safely run twice |
| Data | Postgres 17 (UUIDv7 keys, CHECK constraints, soft delete), MinIO for video files (presigned upload and playback URLs) |
| Contract | TypeSpec → OpenAPI → hey-api client and TanStack Query hooks |
| Web | React, Vite, Tailwind, TanStack Query |
| Tests | Vitest + Testcontainers + supertest, Playwright + axe |

## Spec gaps and decisions

The brief leaves a few points open. I filled each one with a documented decision and its reason: see [DECISIONS.md](DECISIONS.md).

## Edtech considerations

<!-- FINAL (task 35): check each line against the finished app, keep ~15 lines. -->
- **Learning integrity:** progress is credited by the server, at most 2× real time, so seeking ahead or a fake request can't complete a video ([anti-skip rules](DESIGN.md#anti-skip-rules)).
- **Trust:** correct answers never leave the server; each attempt keeps a snapshot of the quiz as the learner saw it, so editing a quiz never changes past results.
- **Privacy by default:** a learner only sees their own records; the public certificate page shows name, course and date, never the email.
- **Accessibility:** keyboard-only quiz and player, visible focus, labels on icon buttons, axe check in the e2e. <!-- FINAL: confirm after task 34 -->
- **Low bandwidth and mobile:** progress reports are small and retried; the quiz becomes a full-screen sheet on mobile. <!-- FINAL: confirm after tasks 24–25 -->
- **Scale for cohort peaks:** progress writes lock one row per learner and video; stats are plain SQL at read time, easy to cache later.

## Design notes

One page on the tables, the anti-skip rules and how each statistic is computed: [DESIGN.md](DESIGN.md).
