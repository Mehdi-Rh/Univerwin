# Architecture

**In short:** one NestJS codebase runs as two processes, an API and a worker (a background process that runs jobs). They share one Postgres database, one Valkey store and one MinIO file store. The browser talks to one web address. Large video files go straight between the browser and MinIO, never through the API.

## The big picture

```mermaid
flowchart LR
  B["Browser<br/>React app"]
  N["web<br/>nginx"]
  A["api<br/>NestJS"]
  W["worker<br/>NestJS"]
  P[("Postgres 17")]
  V[("Valkey 8")]
  S[("MinIO")]
  B -- "pages and /v1 API calls" --> N
  N -- "forwards API calls" --> A
  B -- "upload and play video files" --> S
  A --> P
  A -- "sessions, job queue" --> V
  W -- "takes jobs" --> V
  W --> P
  W -- "reads video length" --> S
  classDef app fill:#dbeafe,stroke:#1e3a8a,color:#111111
  classDef store fill:#fef3c7,stroke:#92400e,color:#111111
  classDef client fill:#dcfce7,stroke:#166534,color:#111111
  class N,A,W app
  class P,V,S store
  class B client
```

The style is a **modular monolith** (one program, split into clear modules). The brief imposes it, and it is the simplest shape that still lets each part grow on its own. Details: [Components](../annex/architecture-details.md#components).

## What each part does

- **web (nginx):** serves the React app and forwards `/v1` and `/admin/v1` calls to the API. So the browser sees one origin (one web address): no CORS (cross-origin rules) setup and a simple cookie.
- **api:** checks who you are and what you may do, applies the business rules, and writes to Postgres.
- **worker:** runs two jobs: it reads the length of an uploaded video with ffprobe (a video tool), and it issues certificates. A job can run twice and still give the same result (it is idempotent).
- **Postgres:** the only source of truth for courses, progress, quiz attempts and certificates.
- **Valkey** (a Redis-compatible store): sessions, the job queue, idempotency keys (keys that stop a double click from being counted twice) and the login rate limit. Nothing in Valkey is needed to rebuild learning data.
- **MinIO** (S3-compatible file storage): video and cover files in a private bucket.

Details: [Modules](../annex/architecture-details.md#backend-modules).

## The main flows

1. **Watching a video.** The player sends its position about every 15 s. The server decides how much time to credit, at most 2× real time. See [DESIGN.md](../../DESIGN.md#anti-skip-rules).
2. **Answering a quiz.** The server scores the answers and keeps a snapshot (a frozen copy) of the quiz as the learner saw it. Correct answers never leave the server.
3. **Getting a certificate.** When a course is complete, the API puts a job in the queue. The worker checks again and issues one certificate.
4. **Uploading a video.** The API gives the browser a presigned URL (a short-lived upload link). The browser sends the file to MinIO. The worker then checks the file and reads its length.

Details: [Flows](../annex/architecture-details.md#flows).

## Where we trust and where we don't

Every request from the browser is checked: input validation from the contract, a session cookie, a permission on every route, and data rules such as "is this learner enrolled?". The reported video position is never trusted. Uploaded files are checked by the worker. Details: [Trust boundaries](../annex/architecture-details.md#trust-boundaries).

## Real or simulated

Postgres, Valkey, the job queue and ffprobe are the real software. MinIO stands in for a cloud bucket. The seed videos are real MP4 files; the 14 days of seed activity are simulated. There is no HTTPS, no email and no sign-up. Details: [Real or simulated](../annex/architecture-details.md#real-or-simulated).

## Limits

- One container per service; no CDN (content delivery network) and no cache for stats yet.
- No transactional outbox: a job is queued just after the database commit. Jobs are safe to retry, and a missing certificate is queued again. See [decisions](decisions-and-assumptions.md).
- Valkey has no saved data in compose: a restart logs everyone out.

How it can grow: [Scaling](../annex/architecture-details.md#scaling).
