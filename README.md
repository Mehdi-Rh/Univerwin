# Univerwin · Académie module

Video courses with in-video and end-of-chapter quizzes, server-enforced progression (no skipping ahead), certificates and admin statistics.

New here? Read **[STORY.md](docs/one-pagers/story.md)** first: one page on why the project looks the way it does.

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

Demo passwords only, not secrets.

| Role | Email | Password | State in seed |
|---|---|---|---|
| admin | amel@univerwin.dz | amel-demo | Amel Haddad: builds courses, sees the statistics |
| learner | sara@univerwin.dz | sara-demo | Sara: halfway through "Python débutant" (62 %, failed then retook a quiz), 25 % in "Sécurité des données" |
| learner | yacine@univerwin.dz | yacine-demo | Yacine: finished "Python débutant" (100 %), has a certificate |
| learner | lina@univerwin.dz | lina-demo | Lina: 25 % in "Python débutant"; has not started "Sécurité des données" (good for a fresh run) |

The seed also has 2 published courses (both quiz types, in-video and end-of-chapter; a multi-answer question in "Sécurité des données") and 1 draft course ("Git au quotidien", seen by the admin only). Activity is spread over the last 14 days. The seed runs on every `docker compose up` and does nothing when its data is already there.

## Run the tests

Integration tests start their own Postgres, Valkey and MinIO containers (Testcontainers), so **Docker must be running**. You need Node 24 and pnpm (`corepack enable`).

```bash
pnpm install
pnpm test           # all unit + integration tests
pnpm test:critical  # only the high-risk tests (CI runs these on every push)
pnpm test:e2e       # the Playwright journey: watch a video, answer the quiz, progress saved
pnpm verify         # lint, typecheck, convention checks, generated files clean, all tests
```

What is tested: every API route is called as anonymous, learner and admin (one table drives these tests: [`matrix.ts`](apps/api/test/matrix.ts)), plus its happy path and a validation error. The progression, scoring and certificate rules have unit tests. One end-to-end test walks the learner journey. The e2e also runs an accessibility check (axe) on the lesson page, the quiz and its feedback. Screen tests (`pnpm test:screens`) take screenshots of every screen; they are not part of CI.

CI ([`ci.yml`](.github/workflows/ci.yml)) runs on every push: lint, typecheck, convention checks, generated files, `pnpm test:critical` and the e2e. A manual run also runs the full suite.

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

`pnpm gen` needs Docker: the database types come from a temporary Postgres with the real migrations applied.

`pnpm check:gen` fails if a generated file is out of date.

## Stack

| Part | Choice |
|---|---|
| Runtime | Node 24, pnpm workspaces |
| API | NestJS 12, Kysely (typed SQL, no ORM), zod 4 validation, errors as RFC 9457 `problem+json` with stable codes |
| Jobs | BullMQ on Valkey 8 (video check with ffprobe, certificate issue); each job can safely run twice |
| Data | Postgres 17 (UUIDv7 keys, CHECK constraints, soft delete), MinIO for video files (presigned upload and playback URLs) |
| Contract | TypeSpec → OpenAPI → hey-api client and TanStack Query hooks |
| Web | React 19, Vite 8, React Router 8, Tailwind 4, the generated TanStack Query hooks, `@dnd-kit` for drag and drop (no UI library) |
| Tests | Vitest 5 + Testcontainers + supertest; Playwright for the e2e, axe for accessibility |

## Spec gaps and decisions

The brief leaves a few points open. I filled each one with a documented decision and its reason: see [DECISIONS.md](docs/one-pagers/decisions-and-assumptions.md).

## Edtech considerations

- **Learning integrity:** progress is credited by the server, at most 2× real time, so seeking ahead or a fake request can't complete a video ([anti-skip rules](DESIGN.md#anti-skip-rules)).
- **Trust:** correct answers never leave the server (a test scans the quiz responses); each attempt keeps a snapshot of the quiz as the learner saw it, so editing a quiz never changes past results.
- **Privacy by default:** a learner can't read or act on a course they are not enrolled in; users hold only name, email, role and password hash, with no tracker or analytics script; video links are short-lived; the public certificate check returns name, course and date, never the email.
- **Accessibility:** the player and the quiz work with the keyboard alone; focus moves into the quiz and comes back after it; the score is announced to screen readers; icon buttons have labels; animations stop when the system asks for less motion. An axe check runs in the e2e.
- **Low bandwidth and mobile:** videos load only their metadata first (`preload="metadata"`, with a poster), cover images load lazily, progress reports are small and are queued and re-sent in order after a network drop, and the quiz is a full-screen sheet on mobile.
- **Scale for cohort peaks:** a progress write locks only one row (one learner, one video); every stats query is backed by an index, and stats are plain SQL at read time, easy to cache later.
- **Consistency:** scores, progress and certificates are written in database transactions (strict); statistics may be a little late. If the session store is down, requests are refused, never let through.

## Design notes

One page on the tables, the anti-skip rules and how each statistic is computed: [DESIGN.md](DESIGN.md).
