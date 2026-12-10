# Production readiness: details

Annex of the [production readiness one-pager](../one-pagers/production-readiness.md). Checked against the code on 2026-12-10.

## What is ready

| Area | What is in place | Where |
|---|---|---|
| Data integrity | Transactions, CHECK and UNIQUE constraints, foreign keys with indexes; row lock on progress (`SELECT … FOR UPDATE`) | `db/migrations/`, `apps/api/src/modules/learning/progress.service.ts` |
| Jobs | Fixed job ids (`cert-<enrolmentId>`, `probe-<videoId>`), 3 attempts, exponential wait from 5 s, idempotent processing | `apps/api/src/modules/*/*.queue.ts` |
| Double submit | `Idempotency-Key`: marked running 60 s, answer kept 24 h | `apps/api/src/shared/idempotency/idempotency.ts` |
| Fail closed | Any Valkey error → 503 `service_unavailable` | `apps/api/src/shared/valkey/valkey.provider.ts` |
| Sessions | Opaque id in an httpOnly cookie, `SameSite=Lax`, `Secure` from `COOKIE_SECURE`; 7-day sliding lifetime in Valkey | `apps/api/src/modules/auth/cookie.ts`, `session.store.ts` |
| Login rate limit | 5 failures per (email, IP) in 15 min → 429 | `apps/api/src/modules/auth/login-limiter.ts` |
| Access control | CASL permission on every route; global guard; data rules in `policies.ts`; drafts answer 404 | `apps/api/src/modules/auth/` |
| Input | Every body, query and parameter validated with the generated zod schemas | `apps/api/src/shared/validation/` |
| Errors | RFC 9457 `problem+json` with a stable `code`; unexpected errors answer `internal_error` without internals | `apps/api/src/shared/errors/` |
| Files | Private bucket; upload links 15 min; read links max(15 min, 2 × video length); content type fixed in the upload link; size and video stream checked by the worker; MinIO CORS allows only the web origin | `apps/api/src/shared/storage/storage.ts`, `compose.yaml` |
| Secrets | `.env.example` only; `.env` is ignored by git | `.gitignore` |
| Start | Health checks on Postgres, Valkey, MinIO, API, web; migrations and seed as one-shot services; web waits for the seed | `compose.yaml` |
| Stop | API and worker close on SIGTERM and SIGINT, so shutdown hooks run | `apps/api/src/shared/close-on-signals.ts` |
| Privacy | Users hold only name, email, role and password hash; no trackers; public certificate page without email | Data model, certificates module |

## Gaps

| Gap | Today | Risk | Fix |
|---|---|---|---|
| Transport security | HTTP only; `COOKIE_SECURE=false` by default | Cookies and data in clear text | TLS at a proxy or load balancer; `COOKIE_SECURE=true` |
| Security headers | No CSP, HSTS or frame headers (no helmet in the API, none in `nginx.conf`) | Clickjacking, weaker script-injection defence | Add headers in `apps/web/nginx.conf` |
| Logs | Nest default text logger | Hard to search and alert on | JSON logs with a request id |
| Metrics and alerts | None | Problems found by users | Metrics for errors, latency and queue length; alerts |
| Health checks | API: the compose check only tests that the API answers on `/`; worker: none | A broken database or queue link is not detected | A health route that checks Postgres and Valkey; a worker check |
| Backups | None | Data loss | Scheduled Postgres and bucket backups with a tested restore |
| Valkey persistence | No volume in `compose.yaml` | A restart logs everyone out and forgets idempotency keys | A volume or a managed service |
| Secrets | Demo defaults in `compose.yaml` and `.env.example` | Weak if reused | A secret store; no defaults in production |
| Image pinning | `cgr.dev/chainguard/minio:latest` (only `latest` is free) | An update could break the start | Pin a digest, or use a cloud bucket |
| Outbox | Not built (decision D-07) | A job lost between commit and queue | Certificates are queued again from "Mes formations". A lost video check is not retried by the builder: the admin deletes the video and adds it again |
| CI | Never ran on GitHub (account billing lock) | Pushes are not checked | Fix the account; run the workflow |
| Fresh-clone check | Not done yet | The start on a new machine is not proven after the last changes | Clone, `docker compose up`, follow the README |

## Scale

| Need | Today | Next step |
|---|---|---|
| More users | The API is stateless (sessions in Valkey) | Several API containers behind a load balancer |
| Video traffic | MinIO serves files through signed links; the API never streams video | A CDN |
| Jobs | Worker is separate and jobs are safe to retry | More workers |
| Progress writes | One row update per report, about every 15 s per learner | Batching if needed |
| Statistics | Indexed SQL at read time | A cache or materialised views |

## Not in scope

Excluded by the brief: HLS streaming, payment, mobile app, translations, real-time updates, forum, sign-up, 2FA.

Not built, and needed for a real school: GDPR flows (consent, data export, erasure, retention), rules for minors, captions and transcripts, a full accessibility audit, password reset, email.
