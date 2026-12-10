# 12 · Media: presigned uploads, preview and probe job

**Status:** done · **Lane:** C · admin API · **Size:** M

## Goal
Video and cover files go straight from the browser to MinIO with presigned URLs, never through the API; the worker reads the duration with ffprobe and sets `ready` or `failed` (§3.3, §10.7).

## Scope
- S3 client with two endpoints (internal / public) and presign helpers; signed read URLs short-lived (R-ED-05).
- `POST /admin/v1/chapters/{chapterId}/videos` `{title}` → video `uploading` + `{uploadUrl, expiresAt}` (MP4, ≤ 500 MB content type checked, A-10).
- `POST /admin/v1/videos/{videoId}/upload-url` (only after `failed`, else `video_not_replaceable`), `POST …/upload-complete` (object missing → `upload_missing`; → `processing`, enqueue `video.probe` with job id `probe:<videoId>`), `GET …/preview` (signed read URL), `POST /admin/v1/courses/{courseId}/cover-upload`.
- Worker processor `video.probe`: HEAD size, ffprobe on an internal signed URL, video stream required → `ready` + `duration_seconds` + `size_bytes`, else `failed` + `failure_reason` and the object removed. Idempotent.

## Out of scope
- Upload UI (task 29)
- Learner playback URL (task 16)

## Mockup
None: no screen in this task.

## ⚠️ Strict rules: must be fully respected
These rules are not suggestions. Breaking one is a defect even if the feature works, and the task is **not done**.
Read each ID in [`docs/brainstorming/CONVENTIONS.md`](../CONVENTIONS.md) before writing code (don't copy the text here, follow it there). If a rule seems to block the task, stop, write it under **Needs Mehdi** in `docs/brainstorming/LEARNINGS.md`, and never bend the rule.

- **Every task:** R-ST-04, R-ST-05, R-NM-01, R-CD-01, R-CD-02, R-CD-03, R-GT-01, R-GT-02, R-GT-03, R-GT-04, R-GT-05
- **This task:** R-MD-01, R-MD-02, R-MD-03, R-JB-01, R-JB-02, R-ST-02, R-ED-05, R-API-05, R-API-09, R-AU-02, R-TS-01, R-TS-03, R-TS-04

## Implements
- **Requirements:** FR-ADM-5, FR-ADM-1 (cover), NFR-MEDIA-1, NFR-SEC-4, NFR-EDU-5, NFR-REL-2
- **Decisions:** A-10, 05-architecture "Upload" and "Upload safety", 06b deep review #4

## Touches
- **Routes:** POST `/admin/v1/chapters/{chapterId}/videos`; POST `/admin/v1/videos/{videoId}/upload-url`; POST `…/upload-complete`; GET `…/preview`; POST `/admin/v1/courses/{courseId}/cover-upload` (all 🛠)
- **Errors:** `chapter_not_found`, `video_not_found`, `video_not_replaceable`, `upload_missing`, `limit_reached`, `validation_failed`
- **Tables:** videos (rw), courses (read)
- **Files:** `apps/api/src/modules/media/**`, `apps/api/src/worker.ts` (register processor)

## Read first
- `docs/brainstorming/LEARNINGS.md` (all of it)
- `docs/brainstorming/CONVENTIONS.md` (the IDs above)
- `docs/brainstorming/07-test-strategy.md` (how to test, what is `@critical`)
- `docs/brainstorming/05-architecture.md` (upload flows, presign host)
- `docs/brainstorming/06b-api-contract.md` media rows

## Dependencies
- **Needs done:** 05, 06, 07; 02 for a MinIO with CORS
- **Parallel:** Beside 10, 11, 13–17.

## Acceptance tests
- [ ] Matrix: anonymous → 401 `unauthenticated` · learner → 403 `forbidden` · admin → 2xx (each of the 5 routes)
- [ ] Nominal: create video → presigned PUT works (Testcontainers MinIO or compose MinIO), upload-complete → `processing`, run the job → `ready` with a duration close to the real clip.
- [ ] Validation: upload-url with content type `image/png` for a video → 422; title too long → 422.
- [ ] Business: upload-complete twice → one job (same job id).
- [ ] Business: upload-complete with no object → 409 `upload_missing`.
- [ ] Business: a non-video file → `failed` with reason, object removed.
- [ ] Business: upload-url on a `ready` video → 409 `video_not_replaceable`.
- [ ] Business: job run twice on the same video → same final row (R-JB-02).
- [ ] Business: presigned URL host is the public endpoint; probe uses the internal one.
- [ ] Every 2xx response body parses with its contract zod schema (R-TS-04).

## CI-critical tests (tag `@critical`)
These acceptance tests run in permanent CI on every push. Tag them exactly as written in [`docs/brainstorming/07-test-strategy.md`](../07-test-strategy.md) §6:
- matrix rows

## Definition of done
- [ ] Tests written for every behaviour this task adds, per [`docs/brainstorming/07-test-strategy.md`](../07-test-strategy.md) §2 (unit for rules, integration for routes, run-twice for jobs, screenshots for screens)
- [ ] `pnpm verify` green locally: lint, typecheck, convention checks, generated files clean, **full** unit + integration suite
- [ ] Every acceptance test above exists (`*.spec.ts` unit, `*.int.spec.ts` integration, beside the code) and passes; critical ones tagged `@critical`
- [ ] Contract or migration touched → `pnpm gen` run; generated files committed with their source, never edited by hand
- [ ] Commits: exactly one line `type(scope): summary`, English, no body, no trailer (no Co-Authored-By); small commits, no squash
- [ ] Diff re-read once against every Strict rule ID above
- [ ] `docs/brainstorming/LEARNINGS.md` updated (finding, or `NN · no finding`)
- [ ] Status set to `done` here and in `docs/brainstorming/tasks/README.md`

## Suggested commits
- `feat(media): add presigned upload urls`
- `feat(media): add video probe job`
- `feat(media): add cover upload and preview url`
- `test(media): cover upload flow and probe job`

## Learnings rule
- **Before:** read `docs/brainstorming/LEARNINGS.md` from top to bottom.
- **After:** append one entry per finding: `### 12 · <date> · <title>`, what happened, the fix, which later tasks it affects.
- **A finding changes a later spec?** Edit that spec and add `> Changed by task 12: …` at its top.
- **It touches a LOCKED doc** (requirements, conventions, data model, API contract, UI design, assumptions)? Don't edit it. Add it under **Needs Mehdi** at the top of `docs/brainstorming/LEARNINGS.md`, then continue with the safest reading.
