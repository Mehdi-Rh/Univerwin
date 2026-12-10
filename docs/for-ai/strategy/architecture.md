# Architecture (for AI)

Purpose: the parts of the system, how data flows, the data model, trust boundaries, and what is real or simulated. Last update: 2026-12-10.

- **Sources:** [`05-architecture.md`](../../brainstorming/05-architecture.md) and [`06a-data-model.md`](../../brainstorming/06a-data-model.md) (both LOCKED 2026-12-08), checked against the code on 2026-12-10.
- **Code wins.** If this file and the code differ, the code is right and this file must be fixed.
- Decisions cited here (AR-, A-, D-, P-) are in [decisions.md](decisions.md). Requirements (FR-, NFR-) are in [requirements.md](requirements.md).

## Shape

**Modular monolith (AR-01).** One NestJS codebase, two processes (API and worker), one Postgres, one Valkey, one MinIO. The browser talks to one origin (nginx) and, for video files only, straight to MinIO.

```mermaid
flowchart LR
  B["Browser<br/>React SPA"]
  N["web<br/>nginx: SPA + proxy"]
  A["api<br/>NestJS main.ts"]
  W["worker<br/>NestJS worker.ts"]
  P[("Postgres 17<br/>source of truth")]
  V[("Valkey 8<br/>sessions, queues,<br/>idempotency, rate limit")]
  S[("MinIO<br/>video and cover files")]
  B -- "/v1, /admin/v1 (cookie)" --> N
  N -- "proxy" --> A
  B -- "PUT file (presigned)" --> S
  B -- "GET video (signed URL)" --> S
  A --> P
  A --> V
  A -- "enqueue job" --> V
  W -- "consume job" --> V
  W --> P
  W -- "ffprobe (internal host)" --> S
  classDef app fill:#dbeafe,stroke:#1e3a8a,color:#111111
  classDef store fill:#fef3c7,stroke:#92400e,color:#111111
  classDef client fill:#dcfce7,stroke:#166534,color:#111111
  class N,A,W app
  class P,V,S store
  class B client
```

## Components

| Component | Code | Runs as (compose service) | Owns |
|---|---|---|---|
| Web app | `apps/web` (React, Vite, Tailwind, TanStack Query, React Router) | `web` (nginx, host port `WEB_PORT`, default 8080) | Learner screens and `/admin` screens. nginx serves the SPA and proxies `^/(admin/)?v1/` to `api:3000` (`apps/web/nginx.conf`) |
| API | `apps/api/src/main.ts` | `api` (port 3000, not exposed to the host) | 41 HTTP routes, permission guard, business rules |
| Worker | `apps/api/src/worker.ts` (same image as the API) | `worker` | Jobs `video.probe` and `certificate.issue` |
| Contract | `packages/contracts/src/*.tsp` | build time only | TypeSpec → OpenAPI → generated client, zod schemas, TanStack hooks (`pnpm gen`) |
| Database | `db/migrations/*.sql` (dbmate, 4 files) | `postgres` (volume `postgres-data`) + one-shot `migrate` | All learning and content data |
| Cache and queues | – | `valkey` (no volume: data is lost on restart) | Sessions, BullMQ queues, idempotency keys, login rate limit. Never a source of truth for learning data |
| File storage | `apps/api/src/shared/storage/storage.ts` | `minio` (volume `minio-data`, ports 9000 and 9001) + one-shot `minio-init` | Private bucket `univerwin-media`. CORS allows only `WEB_ORIGIN` |
| Seed | `apps/api/src/seed/`, `seed/media/*.mp4` | one-shot `seed` (API image) | Demo users, courses, progress. Re-runnable, does nothing if data exists |

Start order in compose: `postgres`, `valkey`, `minio` healthy → `migrate` and `minio-init` finish → `seed`, `api`, `worker` → `web` (waits for a healthy API and a finished seed).

## Backend modules (`apps/api/src/modules`)

| Module | Owns | Pure rule file (unit-tested, no I/O) |
|---|---|---|
| `auth` | Login, logout, session store, CASL abilities, global guard, `@Public()`, login limiter | – |
| `content` | Admin CRUD for courses, chapters, videos, quizzes, questions; reorder; publish gate | `policies.ts` (lifecycle A-04) |
| `media` | Presigned upload and read URLs; `video.probe` job (ffprobe) | `policies.ts` (`probeVerdict`), `ffprobe.ts` |
| `learning` | Catalogue, course page, enrolment, playback URL, progress reports, "Mes formations" | **`progression.ts`** (progression engine), `courses.outline.ts`, `policies.ts` |
| `assessment` | Quiz delivery (no answers), submission, scoring, snapshot, best score | **`scoring.ts`** (scoring engine), `policies.ts` |
| `certificates` | Eligibility, `certificate.issue` job, public check | **`eligibility.ts`**, `certificate-code.ts` |
| `stats` | The admin statistics routes (read-only SQL) | `policies.ts` |

Shared kernel (`apps/api/src/shared`): `db` (Kysely, UUIDv7), `errors` (one `AppError`, RFC 9457 filter), `idempotency`, `live` (live-content helpers that filter `deleted_at` on an item and its parents), `pagination` (cursor), `storage` (two S3 clients), `validation` (zod pipe), `valkey`, `clock` (overridden in tests).

**Module rules.** Controller (HTTP + permission) → service (Kysely) → `policies.ts` (data rules) → `*.spec.ts` beside the code. Modules call each other only through exported services (for example `certificates.checkAndEnqueue`). Two exceptions: `stats` reads every table directly (reporting), and `shared/live` gives every module the same soft-delete filters.

## Frontend (`apps/web/src`)

| Folder | Holds |
|---|---|
| `routes/`, `routes/admin/` | One file per screen (React Router) |
| `api/` | Generated client and hooks only, plus the one upload hook `useUpload.ts` (P-02) and the error map `problem-messages.ts` (P-11) |
| `features/` | Screen parts and their pure logic files (`*-logic.ts`, `*-rules.ts`, `*-state.ts`), unit-tested |
| `ui/` | Small hand-made primitives (button, dialog, drawer, toast, skeleton, empty state) |
| `layouts/`, `app/` | Learner and admin layouts; app setup and session helpers |

Design tokens live in `apps/web/src/index.css` (Tailwind 4). See `docs/for-ai/design/README.md`.

## Data flow: the five key flows

**1. Progress report (FR-PRG-1…6).** The player sends `POST /v1/videos/{videoId}/progress {position, clientSeq}` on play start, about every 15 s, on pause and on end. One transaction on one row: insert-if-missing (the first report is the baseline, A-29), `SELECT … FOR UPDATE`, ignore if `clientSeq ≤ last_seq` (A-31), compute credit with `progression.ts` (2× elapsed, quiz cap; A-30, A-32), update. If the video just completed → certificate check.

**2. Quiz submit (FR-LRN-9, FR-LRN-10).** `POST` attempt with `Idempotency-Key`. Valkey `SET NX` marks the key as running (60 s), then stores the response for 24 h (`shared/idempotency/idempotency.ts`). Valkey down → refused. Server scores (D-06), inserts the attempt with its snapshot (A-12), returns score and right/wrong per question, never the correct options. If a required quiz is now passed → certificate check.

**3. Certificate (FR-LRN-12, AR-03, AR-04).** `checkAndEnqueue` runs after a video completes, after a required quiz is passed, and when "Mes formations" sees an eligible course with no certificate. Job id `cert-<enrolmentId>` collapses duplicates. The job checks eligibility again and inserts under `UNIQUE (enrollment_id)`.

**4. Upload (FR-ADM-5, AR-05, AR-06).** Admin asks for an upload URL → video `uploading` → browser PUTs to MinIO (XHR progress) → `upload-complete` → `processing`, job `probe-<videoId>` → worker HEADs the object and runs ffprobe on a URL signed for the internal host → `ready` + duration, or `failed` and the object is removed. `upload-complete` is safe to call again.

**5. Playback (NFR-SEC-4, NFR-EDU-5).** The API signs a read URL on demand, only for an enrolled learner, for the browser host. Lifetime = max(15 min, 2 × video duration) (`modules/learning/policies.ts`). The DB stores keys, never URLs.

## Data model

11 tables in 4 migrations (`db/migrations/`). Rules everywhere: UUIDv7 ids made by the app, `snake_case`, `text` + `CHECK` (no enums), every FK indexed, `created_at` / `updated_at` with one shared trigger, no business logic in SQL.

```mermaid
erDiagram
  users ||--o{ enrollments : ""
  courses ||--o{ chapters : ""
  courses ||--o{ enrollments : ""
  chapters ||--o{ videos : ""
  chapters ||--o{ quizzes : ""
  videos |o--o{ quizzes : "in-video"
  quizzes ||--o{ questions : ""
  questions ||--o{ options : ""
  enrollments ||--o{ video_progress : ""
  videos ||--o{ video_progress : ""
  enrollments ||--o{ quiz_attempts : ""
  quizzes ||--o{ quiz_attempts : ""
  enrollments ||--o| certificates : ""
```

| Group | Tables | Key rules |
|---|---|---|
| Identity | `users` | role `admin` or `learner`; `UNIQUE (lower(email))` |
| Content (soft delete, `deleted_at`) | `courses`, `chapters`, `videos`, `quizzes`, `questions`, `options` | Status CHECKs; `UNIQUE (parent, position) WHERE deleted_at IS NULL`; a `ready` video has a key and a duration > 0; one end-of-chapter quiz per chapter; composite FK keeps an in-video quiz in its video's chapter (AR-07) |
| Learning (never deleted) | `enrollments`, `video_progress`, `quiz_attempts`, `certificates` | `UNIQUE (user_id, course_id)`; `UNIQUE (enrollment_id, video_id)`; attempts are insert-only with a jsonb snapshot; `UNIQUE (enrollment_id)` and `UNIQUE (code)` on certificates |

Full columns and indexes: the migrations, or [`06a-data-model.md`](../../brainstorming/06a-data-model.md). Kysely types are generated into `apps/api/src/shared/db/types.ts` (never edit by hand).

## Trust boundaries

| # | Boundary | What is not trusted | Protection | Where |
|---|---|---|---|---|
| T1 | Browser → API | Every request body, param and header | zod validation from the contract; opaque session cookie (httpOnly, `SameSite=Lax`); CASL permission on every route, global guard refuses the rest; policy functions for "enrolled" and "published"; drafts answer 404 (A-02) | `modules/auth`, `shared/validation`, each `policies.ts` |
| T2 | Player position | The reported position and timing | Server clock only; credit ≤ 2× elapsed; seq ordering; quiz cap | `learning/progression.ts` |
| T3 | Learner responses | – (outgoing) | Learner schemas have no `isCorrect`; contract test and deep response scan | `packages/contracts/test/no-answers.spec.ts`, `assessment/quizzes.int.spec.ts` |
| T4 | Browser → MinIO | Uploaded file content and size | Short-lived presigned URLs (15 min); content type fixed at presign; worker checks size and a video stream; private bucket; CORS for the web origin only | `shared/storage/storage.ts`, `media/policies.ts` |
| T5 | Public certificate check | Anyone, no login | Non-guessable 12-char code; shows name, course, date only, never the email | `modules/certificates` |
| T6 | API → Valkey | Valkey may be down | Requests that need it are refused (503), never let through (NFR-CONS-1) | `auth/valkey-down.int.spec.ts` |
| T7 | Login | Password guessing | 5 failures per 15 min → 429 `too_many_login_attempts` | `auth/login-limiter.ts` |

Postgres, Valkey and MinIO sit on the compose network and are trusted by the API and worker.

## Real or simulated

| Thing | Status |
|---|---|
| Postgres, Valkey, BullMQ jobs, ffprobe | **Real**, same software as production would use |
| Object storage | **Real S3 API**, served by MinIO (Chainguard image). Stands in for a cloud bucket |
| Seed videos | **Real** MP4 files (`seed/media/clip-30s.mp4`, `clip-45s.mp4`), uploaded to MinIO by the seed |
| Seed activity over 14 days | **Simulated**: the seed replays progress reports and attempts with fake times (`apps/api/src/seed/journeys.ts`) |
| Accounts | **Seed only**, demo passwords. No sign-up, no password reset, no email |
| HTTPS | **Not set up.** `COOKIE_SECURE=false` by default; set it to `true` behind HTTPS |
| Scale | One container per service. No CDN, no replicas, no stats cache (A-20) |
| Outbox | **Not built** (D-07) |
| Valkey persistence | **None** in compose: a restart logs everyone out and forgets idempotency keys |

## Scaling path

| Need | Today | Next step (not built) |
|---|---|---|
| More users | API is stateless (session in Valkey): run more API containers | Load balancer |
| Video traffic | Served by storage through signed URLs | CDN; HLS is out of scope (§7) |
| Heavy jobs | Worker scales on its own; jobs are idempotent | More workers |
| Progress write peaks | One row update per report, about every 15 s | Batching |
| Stats | SQL on indexed tables at read time | Cache or materialised views |
