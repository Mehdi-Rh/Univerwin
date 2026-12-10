# 05 · High-level architecture · LOCKED (2026-12-08)

**Style: modular monolith.** One NestJS codebase, two processes (API and worker), one Postgres, one Valkey, one MinIO. This is the shape the annex imposes, and it is also the standard answer for this size: simple to run, and each piece scales on its own.

## Picture

```mermaid
flowchart LR
  B[Browser<br/>React SPA] -- "/v1, /admin/v1<br/>cookie session" --> API[API process<br/>NestJS]
  B -- "PUT file (presigned)" --> S[(MinIO)]
  B -- "GET video (signed URL)" --> S
  API --> PG[(Postgres 17)]
  API --> V[(Valkey)]
  API -- "enqueue" --> V
  W[Worker process<br/>same NestJS code] -- "consume jobs" --> V
  W --> PG
  W -- "ffprobe" --> S
```

- **Browser ↔ MinIO directly** for upload and playback. Heavy traffic never touches the API.
- **Valkey** holds sessions, the BullMQ queues, idempotency keys and the login rate limit. Nothing in Valkey is a source of truth for learning data.
- **Postgres** is the only source of truth (CP core, NFR-CONS-1).

## Backend modules (`apps/api/src/modules`)

| Module | Owns | Notes |
|---|---|---|
| `auth` | login, logout, session, CASL abilities, global guard, `@Public()` | |
| `content` | courses, chapters, videos, quizzes, questions (admin CRUD, reorder, publish gate) | |
| `media` | presigned upload / read URLs, `video.probe` job | worker runs ffprobe |
| `learning` | catalogue, course page, enrolment, progress reports, "my progress" | holds the **progression engine** |
| `assessment` | quiz delivery (no answers), submission, scoring, snapshot, best score | holds the **scoring engine** |
| `certificates` | eligibility, `certificate.issue` job, public check | |
| `stats` | the four admin screens (read-only SQL) | |
| `shared` | db (Kysely), error filter (RFC 9457), cursor pagination, idempotency, zod pipe | |

Each module: `controller` (HTTP + permission) → `service` (Kysely) → `policies.ts` (data rules, R-AU-04) → `*.spec.ts`.
The two critical rule sets are **pure functions** with no I/O: `learning/progression.ts` and `assessment/scoring.ts` (+ `certificates/eligibility.ts`). That makes them unit-testable in milliseconds and easy to read for the reviewer.

Modules talk to each other only through exported services (e.g. `learning` calls `certificates.checkAndEnqueue`). No event bus. Two deliberate exceptions: `stats` reads every module's tables directly (read-only SQL, it's a reporting module), and `shared` exposes small "live content" query helpers so every module filters `deleted_at` (and the parent's) the same way, instead of each query remembering it.

**Two entry points:** `main.ts` boots the HTTP app; `worker.ts` boots a Nest app with only the processors (`video.probe`, `certificate.issue`). Same image, different command in compose. This is the pattern NestJS docs and common guides use for queues in a separate process.

## Deployment shape (compose)
- `web` = nginx serving the built SPA **and proxying `/v1` and `/admin/v1` to `api`** → one origin for the browser: no API CORS, simple cookie (`SameSite=Lax`, httpOnly). CSRF: Lax cookie + the API only accepts `application/json` bodies, which a foreign form can't send.
- MinIO is the only other origin the browser talks to; its CORS allows the web origin for PUT/GET.
- `api` and `worker` = same image, different command.

## Frontend (`apps/web/src`)
- `routes/` learner and `routes/admin/` (React Router, lazy-loaded admin bundle).
- `api/` = generated client + hooks only (from `packages/contracts`). Plus the one upload hook (P-02).
- `ui/` small hand-made primitives on Tailwind (button, dialog, drawer, toast, skeleton, empty state).
- `features/player/` the custom player + quiz overlay; `features/builder/` the course builder.
- Global store only for UI state (e.g. drawer open), if needed at all.

## Key flows, technically

**Progress report** (play start, every ~15 s, pause, end): `POST /v1/videos/:id/progress {position, clientSeq}` → one transaction on one row: `INSERT … ON CONFLICT DO NOTHING` (first report = baseline), then `SELECT … FOR UPDATE`, ignore if `clientSeq ≤ last_seq`, compute credit with `progression.ts` (2× elapsed, quiz cap), update. The row lock makes concurrent reports safe. `clientSeq` = the client's millisecond clock, so a second tab or a reload never goes "backwards" (it orders reports only; credit uses server time). If the video just completed → certificate check (below).

**Certificate:** eligibility is checked after **both** events that can complete a course: a video completing and a required quiz being passed. After commit, enqueue `certificate.issue` with a deterministic job id (`cert:<enrolmentId>`) so duplicates collapse; the job re-checks eligibility and inserts with a unique (user, course) constraint. If an enqueue is ever lost (no outbox), "My progress" re-enqueues when it sees an eligible course without a certificate.

**Upload:** `POST /admin/v1/videos/:id/upload-url` → presigned PUT (status `uploading`) → browser PUT to MinIO → `POST …/upload-complete` → status `processing`, enqueue `video.probe` → worker: ffprobe on a short-lived signed URL built for the **internal** host (`minio:9000`), not the browser one → `ready` + duration, or `failed`.

**Upload safety:** a presigned PUT can't cap file size, so after `upload-complete` the worker checks the object size (HEAD) and that ffprobe finds a video stream; otherwise status `failed` and the object is removed. Bucket is private; every URL is signed and short-lived.

**Quiz submit:** `POST /v1/quizzes/:id/attempts` with `Idempotency-Key` (Valkey `SET NX` while running, then the stored response for 24 h; Valkey down → refuse) → score on the server → insert attempt with snapshot → return score + right/wrong per question (no correct options) → certificate check if a required quiz is now passed.

## Why this is simple *and* scalable

| Need | How it scales | What we deliberately don't build |
|---|---|---|
| More users | API is stateless (session in Valkey) → run N API containers | Microservices, service mesh |
| Video traffic | Served by storage via signed URLs → add a CDN later | Streaming through the API, HLS (§7) |
| Heavy jobs | Worker scales separately; jobs idempotent so retries are safe | Event sourcing, sagas |
| Progress write peaks (cohorts) | One row upsert per report, indexed, 15 s interval | Write queue / batching |
| Stats | SQL on indexed tables at read time | Cache, materialised views, analytics DB (next step if data grows) |
| Code growth | Clear module boundaries + lint rules (no Kysely in controllers) | DDD layers, repositories, CQRS on top of Kysely |

## Research notes (what we borrowed, what we didn't)
- **Modular monolith in NestJS** with feature modules and explicit public services is the common recommendation for teams of this size; microservices only when parts need separate scaling or ownership.
- **Worker as a second entry point** of the same Nest codebase (`NestFactory` on a `WorkerModule`, queue registered without processors in the API) is a known, documented pattern.
- **Video progress**: some LMSs store a per-second "watched" bitmap and trust the client's bits. We don't: the brief asks the server to trust nothing, so we credit time from server clocks (2× elapsed), which is simpler and harder to fake.
- **MinIO presigned uploads**: two classic pitfalls, CORS for browser PUT, and the URL being signed for the host the **browser** uses. We sign with a client configured with the public endpoint (`http://localhost:9000`) while the API talks to `minio:9000` internally.

## Dependencies this implies (beyond the stack list, all small)
- S3 client + presigner (`@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`) or the `minio` package: needed to talk to MinIO; no other way.
- A tiny UUIDv7 generator (`uuidv7` / `uuid` v10+), since Postgres 17 has none built in.
- `@dnd-kit` (A-34). `ffprobe` binary in the worker image.
- Passwords: Node's built-in `scrypt` (no dependency).

## Deep review (2026-12-08) · issues found and fixed above
1. **Certificate missed a trigger:** only video completion triggered it; passing the last required quiz can also complete a course. Now both do. *(FR-LRN-12)*
2. **Lost job risk without outbox:** deterministic job ids + job re-checks + re-enqueue from "My progress". *(D-07, NFR-REL-2)*
3. **Progress first report:** a row lock needs a row; now insert-if-missing then lock. Removed the wrong "one upsert" claim. *(A-29)*
4. **Second tab / reload broke ordering:** a per-tab counter restarts at 0 and would be ignored; client ms clock fixes it, and credit still uses server time only. *(FR-PRG-5)*
5. **ffprobe URL host:** worker must sign for `minio:9000`, browser URLs for the public host. *(MEDIA-1)*
6. **Cross-origin cookies / CSRF:** web proxies the API → same origin; JSON-only bodies close CSRF. *(SEC-0, EDU-9)*
7. **Soft delete is easy to forget in a query:** shared live-content helpers. *(R-DB-07, A-13)*
8. **Idempotency-Key concurrency:** `SET NX` guards a double click arriving at the same time. *(R-API-07)*

**Risk to verify first (walking skeleton):** Playwright's bundled Chromium may not decode H.264 MP4 (licensing). Plan: e2e runs with `channel: 'chrome'`; if that fails in CI, seed clips are encoded with a codec Chromium decodes. Check this in the first hour, not the last.

**Checked, no issue:** every locked FR has a home module; every annex rule has a place (two entry points, contract-first, CASL guard, presigned media, jobs, logical CSS, tests); no component outside the imposed stack except the small libraries listed above.
