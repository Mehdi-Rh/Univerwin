# Setup: details

Annex of the [README](../../README.md). Full steps to run, test and change the project.

## Requirements

| To do | You need |
|---|---|
| Run the app | Docker with Compose. Nothing else |
| Run the tests or change the code | Node 24 and pnpm (`corepack enable` installs the pnpm version set in `package.json`), and Docker running (integration tests start their own containers) |

## Run the app

```bash
cp .env.example .env    # optional: compose.yaml has the same defaults
docker compose up --build
```

Open http://localhost:8080 and log in with a [seed account](../../README.md#seed-accounts).

What starts, in order:
1. `postgres` (Postgres 17), `valkey` (Valkey 8), `minio` (file storage) become healthy.
2. `migrate` runs the SQL migrations; `minio-init` creates the private bucket. Both exit.
3. `seed` loads the demo data and uploads the demo videos (it does nothing if the data is already there). It exits.
4. `api` and `worker` start.
5. `web` starts once the API is healthy and the seed has finished.

| What | URL |
|---|---|
| Web app (learner and admin) | http://localhost:8080 |
| API (through the web app's proxy) | http://localhost:8080/v1/… and http://localhost:8080/admin/v1/… |
| MinIO console (files) | http://localhost:9001 (user and password in `.env.example`) |

Postgres, Valkey and the API have no port open on your machine; only the web app and MinIO do.

## Environment variables

All have defaults in `compose.yaml`, so `.env` is optional. The values are demo values, not secrets.

| Variable | Default | Use |
|---|---|---|
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | `univerwin`, `univerwin-dev`, `univerwin` | Database |
| `MINIO_ROOT_USER`, `MINIO_ROOT_PASSWORD` | `univerwin`, `univerwin-dev-secret` | File storage; also the API's S3 credentials |
| `S3_BUCKET`, `S3_REGION` | `univerwin-media`, `us-east-1` | Bucket |
| `WEB_PORT`, `MINIO_PORT`, `MINIO_CONSOLE_PORT` | `8080`, `9000`, `9001` | Ports on your machine |
| `WEB_ORIGIN` | `http://localhost:8080` | The only origin MinIO accepts from a browser. Change it with `WEB_PORT` |
| `S3_PUBLIC_ENDPOINT` | `http://localhost:9000` | The host that browser links are signed for. Change it with `MINIO_PORT` |
| `COOKIE_SECURE` | `false` | Set `true` behind HTTPS |

## Reset the data

```bash
docker compose down -v   # removes the volumes
docker compose up        # fresh seed
```

The seed runs on every start but does nothing when its admin account exists.

## Run the tests

```bash
pnpm install
pnpm test           # all unit + integration tests
pnpm test:critical  # only the high-risk tests (CI runs these on every push)
pnpm test:e2e       # the learner journey in a real browser
pnpm test:screens   # screenshots of every screen (local only)
pnpm verify         # lint, types, convention checks, generated files, all tests
pnpm verify:ci      # what CI runs on every push
```

`pnpm test:e2e` starts its own compose project (`univerwin-e2e`, ports 18280, 19280, 19281) and removes it after. Playwright needs Chrome: `pnpm --filter @univerwin/web exec playwright install chrome`. More: [tests](../one-pagers/tests.md).

## Work on the web app

```bash
docker compose up         # the API and data
pnpm --filter @univerwin/web dev
```

The Vite dev server forwards `/v1` and `/admin/v1` to http://localhost:8080 (`apps/web/vite.config.ts`), so the session cookie works as in the real app.

## Generated code

The API contract is written in TypeSpec (`packages/contracts/src/*.tsp`). Everything else is generated, and never edited by hand:

```bash
pnpm gen   # TypeSpec → OpenAPI → typed client and TanStack Query hooks; migrations → Kysely database types
```

`pnpm gen` needs Docker: the database types come from a temporary Postgres with the real migrations. `pnpm check:gen` fails if a generated file is out of date.

To change the API: edit the `.tsp` file → `pnpm gen` → implement → test. To change the database: add a dbmate migration in `db/migrations/` → `pnpm gen`.

## Project layout

```
apps/api            NestJS API (main.ts) and background worker (worker.ts)
  src/modules/      auth · content · media · learning · assessment · certificates · stats
  test/             test app, factories, the permission matrix (one row per route)
apps/web            React + Vite + Tailwind web app
packages/contracts  TypeSpec contract (the source of truth) and the generated client
db/migrations       SQL migrations (dbmate)
seed/               demo videos loaded by the seed
scripts/            convention checks used by pnpm verify
docs/one-pagers     one page per topic, for people
docs/annex          details behind each one-pager
docs/for-ai         precise docs for AI agents
docs/brainstorming  working notes from planning and the build
```

## Stack

| Part | Choice |
|---|---|
| Runtime | Node 24, pnpm workspaces |
| API | NestJS 12, Kysely (typed SQL, no ORM), zod 4 validation, errors as RFC 9457 `problem+json` with stable codes |
| Jobs | BullMQ on Valkey 8 (video check with ffprobe, certificate issue); each job can safely run twice |
| Data | Postgres 17 (UUIDv7 keys, CHECK constraints, soft delete), MinIO for files (presigned upload and playback links) |
| Contract | TypeSpec → OpenAPI → hey-api client and TanStack Query hooks |
| Web | React 19, Vite 8, React Router 8, Tailwind 4, `@dnd-kit` for drag and drop (no UI library) |
| Tests | Vitest 5 + Testcontainers + supertest; Playwright for the end-to-end; axe for accessibility |

## Troubleshooting

| Problem | Fix |
|---|---|
| A port is already used | Change `WEB_PORT`, `MINIO_PORT` or `MINIO_CONSOLE_PORT` in `.env`, and update `WEB_ORIGIN` and `S3_PUBLIC_ENDPOINT` to match |
| MinIO answers 507, or images fail to build | The Docker disk is full: `docker builder prune` frees build cache |
| Uploads fail in the browser | `WEB_ORIGIN` must match the address in your browser |
| The data looks old | `docker compose down -v`, then `docker compose up` |
