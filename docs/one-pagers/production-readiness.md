# Production readiness

**In short:** the core is built like production code: strict data rules, safe retries, roles on every route, no secrets in the repo. The setup around it is a demo: no HTTPS, no monitoring, no backups, one container per service. This page lists what is ready, what is missing, and the first steps to go live.

## Ready today

- **Correct data under stress.** Progress, scores and certificates are written in database transactions with constraints. Two reports for the same video at the same time are handled one after the other (row lock).
- **Safe retries.** Jobs can run twice with the same result (idempotent), retry 3 times with a growing wait, and have fixed ids so duplicates merge. A quiz double click creates one attempt.
- **Fails closed.** If Valkey (sessions) is down, requests are refused with 503, never let through.
- **Access control.** Every route has a permission; a global guard refuses the rest. Every input is validated against the contract.
- **Safe errors.** Errors use one JSON format (RFC 9457) with a stable code and no internal details.
- **Files.** Private bucket; upload and playback links are signed and short-lived; the worker checks every uploaded file.
- **Secrets.** Only `.env.example` is in the repo; real values come from the environment.
- **Clean start and stop.** One command starts everything; migrations and the seed run first; the API and worker close cleanly on SIGTERM (the stop signal).

Details: [What is ready](../annex/production-readiness-details.md#what-is-ready).

## Missing before going live

| Gap | Risk | First step |
|---|---|---|
| No HTTPS | Cookies and data travel in clear text | TLS (encrypted connection) at the proxy; set `COOKIE_SECURE=true` |
| No security headers | Weaker protection against clickjacking and script injection | Add CSP and HSTS headers in nginx |
| No monitoring | Problems are seen only by users | Structured logs, metrics, error alerts |
| Health check only tests that the API answers | A broken database link is not detected | A health route that checks Postgres and Valkey; a health check for the worker |
| No backups | Data loss if a disk fails | Postgres and bucket backups, tested restores |
| Valkey has no saved data | A restart logs everyone out | A volume or a managed Valkey |
| Demo passwords in defaults | Weak if copied to a server | Real secrets in a secret store |
| File store image not pinned | A new image could break the start | Pin a version or use a cloud bucket |
| CI never ran on GitHub | Changes are not checked on push | Fix the account billing lock |

Details: [Gaps](../annex/production-readiness-details.md#gaps).

## Scale

The API keeps no state, so more API containers can run. Videos are served by the file store, not the API. Every statistics query has an index. Next steps when traffic grows: a CDN for videos, more workers, a cache for statistics. Details: [Scale](../annex/production-readiness-details.md#scale).

## Out of scope (the brief excludes it)

Sign-up, password reset, 2FA, email, HLS streaming, translations, real-time updates. For a real school, add GDPR flows (data export and erasure, consent), captions and transcripts. Details: [Not in scope](../annex/production-readiness-details.md#not-in-scope).

## First steps to go live

1. Run CI on GitHub once the account is fixed, and do the fresh-clone check.
2. HTTPS, security headers, real secrets.
3. Health checks that test dependencies, structured logs and alerts.
4. Backups with a tested restore.
5. Managed Postgres, Valkey and object storage.
