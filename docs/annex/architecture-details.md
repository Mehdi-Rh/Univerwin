# Architecture: details

Annex of the [architecture one-pager](../one-pagers/architecture.md).

## Components

| Part | Code | Compose service | Notes |
|---|---|---|---|
| Web app | `apps/web` (React, Vite, Tailwind, TanStack Query, React Router) | `web` (nginx, port `WEB_PORT`, default 8080) | `apps/web/nginx.conf` forwards `^/(admin/)?v1/` to `api:3000`; every other path falls back to the React app |
| API | `apps/api/src/main.ts` | `api` (port 3000, not open to the host) | 41 HTTP routes |
| Worker | `apps/api/src/worker.ts` | `worker` (same image as the API) | Job queues `video.probe` and `certificate.issue` |
| Contract | `packages/contracts/src/*.tsp` | build time only | TypeSpec → OpenAPI → typed client, zod schemas (validation rules), TanStack Query hooks |
| Database | `db/migrations/*.sql` (4 files, dbmate) | `postgres` + one-shot `migrate` | Volume `postgres-data` |
| Store | – | `valkey` | No volume |
| Files | `apps/api/src/shared/storage/storage.ts` | `minio` + one-shot `minio-init` | Private bucket `univerwin-media`; ports 9000 (files) and 9001 (console) |
| Seed | `apps/api/src/seed/`, `seed/media/` | one-shot `seed` | Does nothing when its data is already there |

Start order: `postgres`, `valkey` and `minio` become healthy → `migrate` and `minio-init` finish → `seed`, `api`, `worker` start → `web` starts once the API is healthy and the seed has finished.

## Backend modules

Each module follows the same shape: controller (HTTP and permission only) → service (rules and SQL with Kysely, a typed SQL builder) → `policies.ts` (data rules) → tests beside the code.

| Module | Owns | Pure rule file (no database, unit-tested) |
|---|---|---|
| `auth` | Login, logout, sessions, permissions (CASL), the global guard, login rate limit | – |
| `content` | Admin editing of courses, chapters, videos, quizzes, questions; reorder; publish rules | `policies.ts` |
| `media` | Upload and playback links; the video check job | `policies.ts`, `ffprobe.ts` |
| `learning` | Catalogue, course page, enrolment, playback, progress, "Mes formations" | `progression.ts` |
| `assessment` | Quiz delivery without answers, submission, scoring, snapshot | `scoring.ts` |
| `certificates` | Eligibility, the certificate job, the public check | `eligibility.ts`, `certificate-code.ts` |
| `stats` | Admin statistics (read-only SQL) | `policies.ts` |

Shared code (`apps/api/src/shared`): database access, the one error type and its RFC 9457 filter (a standard JSON error format), idempotency, soft-delete filters, cursor pagination, storage, validation, clock.

Modules call each other only through exported services. Two exceptions: `stats` reads all tables directly, because it is a reporting module; and every module uses the same shared filters for deleted content.

## Flows

**Progress report.** `POST /v1/videos/{videoId}/progress` with `position` and `clientSeq` (an increasing number from the browser clock). In one database transaction: create the row if missing (the first report only sets a starting point), lock it, ignore the report if `clientSeq` is not newer, compute the credit, save. If the video just became complete, the certificate check runs.

**Quiz submit.** The request carries an `Idempotency-Key` header. Valkey marks the key as "running" for 60 s, then stores the answer for 24 h, so a second click gets the same result. If Valkey is down, the request is refused. The server scores, saves the attempt with its snapshot, and returns the score and right/wrong per question.

**Certificate.** The check runs after a video completes, after a required quiz is passed, and when "Mes formations" finds a finished course with no certificate. The job id is fixed per enrolment (`cert-<enrolmentId>`), so duplicates merge. The job checks again and inserts under a unique constraint: never two certificates.

**Upload.** The admin asks for an upload link → the video is `uploading` → the browser sends the file to MinIO and shows progress → `upload-complete` → `processing` and a job → the worker checks the file size and runs ffprobe → `ready` with its duration, or `failed` and the file is removed. Jobs retry 3 times, waiting longer each time (from 5 s).

**Playback.** The API signs a read link only for an enrolled learner. It lives max(15 min, 2 × the video length). The database stores file keys, never links.

## Trust boundaries

| Boundary | Not trusted | Protection |
|---|---|---|
| Browser → API | Every body, parameter and header | Validation with the contract's zod schemas; httpOnly session cookie with `SameSite=Lax`; a permission on every route and a global guard that refuses the rest; data rules ("enrolled", "published"); a draft answers 404 |
| Video position | The reported position and timing | Server clock only; credit ≤ 2× elapsed time; order by `clientSeq`; stop at an unanswered quiz |
| Answers to learners | (outgoing data) | Learner responses have no "correct" flag; a test scans them |
| Browser → MinIO | File content and size | Upload links live 15 min; the content type is fixed in the link; the worker checks size and that the file has a video stream; private bucket; only the web origin may call MinIO |
| Public certificate page | Anyone | 12-character random code; shows name, course and date only |
| Valkey down | – | Requests that need it get 503 (service unavailable), never a silent pass |
| Login | Password guessing | 5 failures in 15 min → 429 (too many requests) |

## Real or simulated

| Thing | Status |
|---|---|
| Postgres, Valkey, job queue, ffprobe | Real |
| File storage | Real S3 API, served by MinIO (Chainguard image) |
| Seed videos | Real MP4 files (30 s and 45 s) |
| Seed activity over 14 days | Simulated with fake times |
| Accounts | Seed only, demo passwords; no sign-up, no password reset, no email |
| HTTPS | Not set up; `COOKIE_SECURE=false` by default |

## Scaling

| Need | Today | Next step (not built) |
|---|---|---|
| More users | The API keeps no state (sessions are in Valkey), so more API containers can run | A load balancer |
| Video traffic | Served by MinIO through signed links | A CDN |
| Heavy jobs | More workers can run; jobs are safe to retry | – |
| Many progress writes | One row update per report, about every 15 s | Batching |
| Stats | SQL on indexed tables at read time | A cache or materialised views |
