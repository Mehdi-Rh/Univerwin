# 02 · Docker compose and images

**Status:** done · **Lane:** A · foundation (by hand) · **Size:** M

## Goal
`docker compose up` on a fresh clone starts Postgres 17, Valkey, MinIO (bucket + CORS), migrations, API, worker and web, ready to use (§8.2).

## Scope
- `compose.yaml` following the outline in `02-deliverables.md`: postgres (healthcheck), valkey, minio, `minio-init` (bucket, private policy, CORS for PUT/GET from the web origin), `migrate` (dbmate), `seed` (placeholder command until task 33), api, worker, web.
- One API Dockerfile, two commands (`main.js` / `worker.js`); the image includes `ffprobe`.
- Web image: nginx serving the SPA and proxying `/v1` and `/admin/v1` to `api` (one origin, 05-architecture).
- Two MinIO endpoints in env: internal `minio:9000` for the API/worker, public `localhost:9000` for presigned browser URLs.
- All config via env, documented in `.env.example`.

## Out of scope
- Seed content (task 33)
- CI (task 03)
- Any production hardening beyond the brief

## Mockup
None: no screen in this task.

## ⚠️ Strict rules: must be fully respected
These rules are not suggestions. Breaking one is a defect even if the feature works, and the task is **not done**.
Read each ID in [`docs/brainstorming/CONVENTIONS.md`](../CONVENTIONS.md) before writing code (don't copy the text here, follow it there). If a rule seems to block the task, stop, write it under **Needs Mehdi** in `docs/brainstorming/LEARNINGS.md`, and never bend the rule.

- **Every task:** R-ST-04, R-ST-05, R-NM-01, R-CD-01, R-CD-02, R-CD-03, R-GT-01, R-GT-02, R-GT-03, R-GT-04, R-GT-05
- **This task:** R-ST-01, R-ST-02, R-MD-01, R-CD-03, R-ED-09 (Secure cookie flag comes from env)

## Implements
- **Requirements:** FR-OPS-1, NFR-ARCH-1, NFR-MEDIA-1, NFR-SEC-5
- **Decisions:** 05-architecture "Deployment shape" and "Research notes" (presign host, CORS)

## Touches
- **Files:** `compose.yaml`, `apps/api/Dockerfile`, `apps/web/Dockerfile`, `apps/web/nginx.conf`, `.env.example`
- **Routes:** none
- **Tables:** none

## Read first
- `docs/brainstorming/LEARNINGS.md` (all of it)
- `docs/brainstorming/CONVENTIONS.md` (the IDs above)
- `docs/brainstorming/07-test-strategy.md` (how to test, what is `@critical`)
- `docs/brainstorming/02-deliverables.md` (compose outline)
- `docs/brainstorming/05-architecture.md` (deployment shape, presign host)

## Dependencies
- **Needs done:** 01
- **Parallel:** Can run beside 04 and 05 once 01 is done.

## Acceptance tests
- [ ] Fresh clone + `cp .env.example .env` + `docker compose up`: all long-running services healthy, one-shot services exit 0.
- [ ] From the host, a browser-style `PUT` to a presigned URL (signed for `localhost:9000`) with an `Origin` header succeeds (CORS).
- [ ] `docker compose exec worker ffprobe -version` works.
- [ ] `http://localhost:<web>/v1/...` reaches the API through nginx (same origin).

## CI-critical tests (tag `@critical`)
None: this task's tests run locally and in the full pre-submit run only ([`docs/brainstorming/07-test-strategy.md`](../07-test-strategy.md) §3). Don't tag them `@critical`.

## Definition of done
- [ ] Tests written for every behaviour this task adds, per [`docs/brainstorming/07-test-strategy.md`](../07-test-strategy.md) §2 (unit for rules, integration for routes, run-twice for jobs, screenshots for screens)
- [ ] `pnpm verify` green locally: lint, typecheck, convention checks, generated files clean, **full** unit + integration suite (before task 03, run what exists so far)
- [ ] Every acceptance test above exists (`*.spec.ts` unit, `*.int.spec.ts` integration, beside the code) and passes; critical ones tagged `@critical`
- [ ] Contract or migration touched → `pnpm gen` run; generated files committed with their source, never edited by hand
- [ ] Commits: exactly one line `type(scope): summary`, English, no body, no trailer (no Co-Authored-By); small commits, no squash
- [ ] Diff re-read once against every Strict rule ID above
- [ ] `docs/brainstorming/LEARNINGS.md` updated (finding, or `NN · no finding`)
- [ ] Status set to `done` here and in `docs/brainstorming/tasks/README.md`

## Suggested commits
- `build(infra): add docker compose stack`
- `build(api): add api and worker image with ffprobe`
- `build(web): add nginx image with api proxy`

## Learnings rule
- **Before:** read `docs/brainstorming/LEARNINGS.md` from top to bottom.
- **After:** append one entry per finding: `### 02 · <date> · <title>`, what happened, the fix, which later tasks it affects.
- **A finding changes a later spec?** Edit that spec and add `> Changed by task 02: …` at its top.
- **It touches a LOCKED doc** (requirements, conventions, data model, API contract, UI design, assumptions)? Don't edit it. Add it under **Needs Mehdi** at the top of `docs/brainstorming/LEARNINGS.md`, then continue with the safest reading.

## Notes
- Risk #4 in 00-evaluation: one failure here sinks everything. Re-test on a fresh clone in task 36.
