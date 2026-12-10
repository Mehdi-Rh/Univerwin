# Decisions (for AI)

Purpose: every decision that shapes the build, with status, reason, rejected alternative and consequence. Last update: 2026-12-10.

- **Sources:** [`ASSUMPTIONS.md`](../../brainstorming/ASSUMPTIONS.md) (D-, A-, P- IDs, LOCKED 2026-12-08), the build loop's [`DECISIONS-LOG.md`](../../brainstorming/loop/DECISIONS-LOG.md) (LD- IDs here), and the architecture and data model notes ([`05-architecture.md`](../../brainstorming/05-architecture.md), [`06a-data-model.md`](../../brainstorming/06a-data-model.md)).
- **IDs are frozen.** Code comments cite D-, A- and P- IDs (for example `A-14`, `D-01`, `P-11`). Never renumber. LD- IDs are new in this file and only point to loop log entries.
- **Statuses:** `LOCKED <date>` = decided with Mehdi, change only with his OK. `ACCEPTED <date>` = taken by the build loop on its own, inside the locked scope, logged for review. `OPEN` = still waiting for Mehdi.
- **Rule:** a gap becomes a decision only after Mehdi and the agent clarify it together. Coding rules (R- IDs) are not decisions; they live in [`CONVENTIONS.md`](../../brainstorming/CONVENTIONS.md).
- "Not recorded" means the source names no alternative. Do not invent one.
- The reviewer-facing summary is [`decisions-and-assumptions.md`](../../one-pagers/decisions-and-assumptions.md) in the one-pagers. It must be written from this file.

## Open decisions

| ID | Question | Options | Default if nobody decides |
|---|---|---|---|
| LD-14 | Remove the H.264 spike test (`apps/web/e2e/h264.spec.ts`) and its CI step? | Remove (the learner e2e already plays H.264) / keep | Keep. Nothing breaks |
| LD-15 | Should `STORY.md` say more about the agent-driven build? | Add a short section / leave it | Covered by the new AI usage one-pager |

## Gap decisions (D-)

All LOCKED 2026-12-08 by Mehdi. They close gaps G2–G4 and G8 in [requirements.md](requirements.md#gaps).

### D-01 Active learners over 7 days
- **Decision:** enrolled learners of the course with at least one progress report or quiz attempt on it in the last 7 days (rolling window).
- **Why:** these are the only learning signals recorded. Logins or page views need extra tracking (NFR-EDU-8 forbids it) and measure presence, not learning.
- **Alternatives rejected:** logins or page views; calendar week.
- **Consequence:** answered from `enrollments.last_activity_at` (indexed). That column is updated on every progress report and attempt.

### D-02 Completion rate
- **Decision:** enrolments with the course completed (FR-PRG-4) / all enrolments of the course.
- **Why:** reuses the brief's own definition of "completed". Dividing by all enrolments is the honest funnel number.
- **Alternatives rejected:** dividing by "started" enrolments (hides learners who never began).
- **Consequence:** a course with many idle enrolments shows a low rate. That is intended.

### D-03 Average quiz score
- **Decision:** mean, over all (learner, quiz) pairs of the course, of the learner's **best** score.
- **Why:** the brief says the best score counts (§4.4). Averaging every attempt would punish retakes.
- **Alternatives rejected:** mean of all attempts; mean per learner over attempts.
- **Consequence:** one learner with 20 retakes counts once per quiz.

### D-04 Archived course
- **Decision:** removed from the catalogue, no new enrolment; enrolled learners keep full access, can finish and get the certificate. Admin can publish it again.
- **Why:** archiving retires content without breaking promises to learners mid-course (spirit of §3.6). Draft stays the only state hidden from learners (§3.1).
- **Alternatives rejected:** cutting enrolled learners off.
- **Consequence:** learner routes check "published, or archived and enrolled". Tested in the critical set (archived visibility).

### D-05 Video order
- **Decision:** free navigation between videos and chapters; anti-skip only inside each video; the end-of-chapter quiz opens once the chapter's last video is completed.
- **Why:** the brief defines anti-skip only inside a video (§4.3, §5) and never asks for sequential locking. Completion still needs every video, so free order cannot be used to cheat.
- **Alternatives rejected:** sequential locking of videos and chapters (an unrequested feature).
- **Consequence:** the course page links every video; the chapter quiz row is locked until its last video is done.

### D-06 Multi-answer scoring
- **Decision:** all-or-nothing per question. Score = correct questions / questions × 100. Passed if score ≥ pass %.
- **Why:** the answer to a question is the set of correct options (§2). Partial credit needs a weighting the brief does not give, and makes "right or wrong per question" (§4.6) unclear.
- **Alternatives rejected:** partial credit per option.
- **Consequence:** feedback per question is always binary. Implemented in `apps/api/src/modules/assessment/scoring.ts`.

### D-07 Outbox bonus
- **Decision:** not built. Jobs are enqueued after the commit; jobs are idempotent; a missing certificate is enqueued again when the learner opens "Mes formations".
- **Why:** the brief calls the outbox a bonus; it was first in the cut order. Idempotent jobs already make retries safe.
- **Alternatives rejected:** transactional outbox (task 37, cut 2026-12-09 to reduce scope).
- **Consequence:** if the process dies between commit and enqueue, a job can be lost. The certificate job is recovered by the re-enqueue from "Mes formations". A lost probe job leaves the video `processing`; calling `upload-complete` again is safe and enqueues it again (`media.service.ts`), but nothing calls it automatically. The builder does not retry it either (checked 2026-12-10: `apps/web/src/features/builder/use-uploads.ts` calls it once, after the upload). The video stays "En traitement" with no "Renvoyer le fichier" button, and the server refuses a new file for a `processing` video (A-10), so the admin deletes the video and adds it again. Status LOCKED 2026-12-08, cut confirmed 2026-12-09.

## Fast decisions (A-)

All LOCKED 2026-12-08 by Mehdi. Short form: decision → why. Alternatives and consequences are given only where the source records them.

### Auth (§1, §10.5)

| ID | Decision | Why | Alternative rejected | Consequence |
|---|---|---|---|---|
| A-01 | Login page (email + password) and a logout button. Passwords hashed with Node's built-in `scrypt` | A session needs a login; seeded accounts only | An extra hashing library | No new dependency |
| A-02 | Not logged in → 401 `unauthenticated`; wrong role → 403 `forbidden`; draft or deleted resource for a learner → 404 | Do not reveal that drafts exist (§3.1) | Not recorded | The matrix test encodes these codes per access level |
| A-03 | Session TTL 7 days, sliding | The brief asks for a lifetime, not a value | Not recorded | `SESSION_TTL_SECONDS` in `modules/auth/cookie.ts`; every use pushes expiry 7 days ahead |

### Model and admin content (§2, §3)

| ID | Decision | Why | Alternative rejected | Consequence |
|---|---|---|---|---|
| A-04 | Lifecycle `draft → published → archived`, and `archived → published`. Never back to draft | Learners may already be enrolled | Return to draft | Rule in `modules/content/policies.ts` |
| A-05 | A published course stays editable. A new video is hidden and out of progress until `ready` | The publish gate protects learners without freezing content | Freezing published courses | Progress % can drop when a new video becomes ready |
| A-06 | Order = integer `position` per parent, rewritten in one transaction on reorder | Simplest correct way at this size | Not recorded | Two-pass rewrite (negative, then final) under a partial unique index |
| A-07 | Several in-video quizzes per video (distinct seconds); at most one end-of-chapter quiz per chapter | §2 allows both kinds per chapter | Not recorded | Two partial unique indexes on `quizzes` |
| A-08 | A question needs ≥ 2 options and ≥ 1 correct | Otherwise it cannot be answered | Allowing zero correct options | Checked in the service, not in SQL |
| A-09 | Learners always see checkboxes, with no hint of how many answers are right | The count would leak part of the answer | Not recorded | Same UI for all questions |
| A-10 | MP4 only, max 500 MB; cover JPEG/PNG/WebP, max 5 MB; a `failed` video, or an interrupted upload (`uploading`, added 2026-12-10 to match the builder's "Renvoyer le fichier"), can be re-uploaded; a `ready` or `processing` video's file cannot be replaced | Replacing a file would break credited progress and quiz seconds | Replacing the file of a ready video | Admin deletes and recreates the video instead |
| A-11 | Changing pass score or `required` applies from now on; past attempts keep their result; issued certificates are never revoked | Protected history (§3.5) | Re-scoring past attempts | `enrollments.completed_at` is set once and never cleared |
| A-12 | Attempt snapshot (jsonb): questions, options, correct flags, given answers, score, pass/fail, `startedAt`, `submittedAt` | §3.5, NFR-EDU-1 | Not recorded | Stats and learner detail read snapshots; learner reads drop `isCorrect` |
| A-13 | Deleting a parent hides its children (filter on the parent's `deleted_at`, no cascade writes). Deleted items leave progress % and eligibility; their progress and attempts stay. No restore screen | §3.6 keeps history; restore not asked | Cascade writes; restore screen | Shared "live content" helpers in `apps/api/src/shared/live/` |

### Statistics (§3)

| ID | Decision | Why | Alternative rejected | Consequence |
|---|---|---|---|---|
| A-14 | Course progress % = (completed videos + passed required quizzes) / (videos + required quizzes), live and ready items only. Same formula for learner and admin | Not recorded | Not recorded | Computed live, so new content lowers the % |
| A-15 | Chapter completion = share of enrolled learners who completed every video and passed every required quiz of the chapter | Not recorded | Not recorded | – |
| A-16 | Quiz pass rate = learners who passed at least once / learners who attempted | Not recorded | Not recorded | – |
| A-17 | Most-missed question = lowest share of correct answers over all attempts (from snapshots); ties by question order | Shows what learners really saw | Not recorded | – |
| A-18 | Drop-off = histogram of each learner's furthest credited position / duration, 10 % buckets, among learners who started the video | FR-STAT-2 | Not recorded | – |
| A-19 | Last activity = latest progress report or attempt. Learner list sortable by progress, last activity, name (default last activity, newest first); keyset cursor on (sort key, id) | No offset pagination (NFR-API-4) | Offset pagination | – |
| A-20 | Stats are SQL queries at read time, no cache | Small data; NFR-CONS-1 allows staleness but none is needed yet | Cache, materialised views | Next step if data grows |

### Learner (§4)

| ID | Decision | Why | Alternative rejected | Consequence |
|---|---|---|---|---|
| A-21 | Catalogue sorted by publish date, newest first. Outline visible before enrolling; playing or taking a quiz needs enrolment | Not recorded | Not recorded | Catalogue index `(published_at DESC, id)` |
| A-22 | No unenrol | Not asked | – | – |
| A-23 | Resume = last reported position, not the furthest | Not recorded | Furthest position | – |
| A-24 | After an in-video quiz is submitted once, the learner can play past it; retakes from the outline and on replay. Best = highest score; passed = any attempt passed | FR-LRN-7 | Not recorded | – |
| A-25 | After submit: score, pass/fail, right/wrong per question. The correct options are never shown | §4.6; keeps retakes meaningful | Showing the correct options | – |
| A-26 | One certificate per (learner, course); printable HTML page, no PDF. Code: 12 random base32 characters shown as `XXXX-XXXX-XXXX`. Public page: name, course, issue date | NFR-EDU-2, NFR-EDU-3 | PDF certificate | `CHECK (code ~ '^[A-Z2-7]{12}$')`, `UNIQUE (enrollment_id)` |
| A-27 | "My progress": per course, % and the next action | §4.7 | Not recorded | See P-09, P-14 |

### Progression engine (§5)

| ID | Decision | Why | Alternative rejected | Consequence |
|---|---|---|---|---|
| A-28 | A report carries `videoId`, `position`, `clientSeq`. Per (enrolment, video) the server keeps `last_position`, `credited_seconds` (also the seek limit), `last_seq`, `last_report_at` | Enough state for every §5 rule | A separate "furthest position" column (removed: always equal to credit) | One row per (enrolment, video) |
| A-29 | The first report only sets the baseline and credits nothing | Gives the server a start time | Not recorded | The player sends a report when playback starts |
| A-30 | Credit = min(max(0, position − credited_seconds), 2 × server-measured elapsed since `last_report_at`) | §5, 2× allowance | Trusting the client position or a per-second bitmap | A 5-min pause then a 10-min jump can credit up to 10 min (bounded, accepted as per spec) |
| A-31 | A report with `clientSeq ≤ last_seq` is ignored (200 with the current state) | Duplicates and out-of-order sends (§5) | Per-tab counter (breaks on reload) | `clientSeq` = client millisecond clock |
| A-32 | A report past an unsubmitted in-video quiz is capped at `atSecond` and answered `quiz_not_answered` | FR-PRG-6 | Not recorded | The player opens the quiz overlay on this 409 |
| A-33 | Video completed when `credited_seconds ≥ 0.9 × duration`; completion is permanent | FR-PRG-3 | Not recorded | – |

### Design (§6)

| ID | Decision | Why | Alternative rejected | Consequence |
|---|---|---|---|---|
| A-34 | UI in French. Drag-and-drop with `@dnd-kit`. Stats bars in plain CSS, no chart library | No heavy UI library (§10.1); keyboard access (NFR-EDU-6) | A chart library | – |

## Product decisions (P-)

All LOCKED 2026-12-08 by Mehdi.

| ID | Decision | Why | Consequence |
|---|---|---|---|
| P-01 | One course builder page (tree: chapters → videos → quizzes, drag handles); edits open in a side drawer with Save | §6 "build a full course fast" | No separate CRUD screens |
| P-02 | Upload progress via `XMLHttpRequest` events, in one hook file (`apps/web/src/api/useUpload.ts`) | `fetch` gives no upload progress; the upload goes to MinIO, not the API, so the "generated hooks only" rule still holds | ESLint bans `XMLHttpRequest` in `routes/**` and `features/**` |
| P-03 | A `processing` video is refetched every 2 s, then stops | No real-time channel (§7) | – |
| P-04 | "Publier" shows the blockers before the click | Better than an error after the click | Blockers computed in the browser with the API's rule |
| P-05 | Delete asks for confirmation in our own dialog, saying progress is kept | §3.6; no native `confirm()` | – |
| P-06 | In-video quiz placement: scrub the preview, click "Ajouter un quiz ici"; `atSecond` prefilled and editable | FR-ADM-7 | – |
| P-07 | Custom player controls; seek bar shows the reachable zone and quiz markers; speeds 1×, 1.25×, 1.5×, 2× only | The server credits at most 2×; faster would look like lost progress | – |
| P-08 | Quiz overlay on the video (desktop), full-screen sheet (mobile); feedback then "Continuer la vidéo" or "Réessayer" | §6 quiz inside the video | – |
| P-09 | One "next action" everywhere ("Continuer : video à 3:24" or "Faire le quiz : title") | §6 "know where you are and what is next" | Logic in `features/courses/next-action.ts` |
| P-10 | When a course is completed: "Certificat en préparation", refetched until issued, then a link | The certificate is issued by an async job | – |
| P-11 | One table maps RFC 9457 codes to French messages and actions; every screen has loading, empty and error states | NFR-UX-2 | `apps/web/src/api/problem-messages.ts` |
| P-12 | After login, admins go to `/admin`, learners to `/` | Not recorded | – |
| P-13 | Once a video is validated (≥ 90 %), free seeking for revision | Anti-skip only matters until validation | Credit does not change |
| P-14 | Learner home = "Mes formations" (resume card + in progress / finished) | It is the brief's "Ma progression" (§4.7) | No separate dashboard |
| P-15 | Admin home = course list with 4 global KPIs | Approved by Mehdi 2026-12-08 | Needs a `summary` object on `GET /admin/v1/courses` |

## Architecture and data decisions

LOCKED 2026-12-08 with the architecture and data model. Details: [architecture.md](architecture.md).

| ID | Decision | Why | Alternative rejected | Consequence |
|---|---|---|---|---|
| AR-01 | Modular monolith: one NestJS codebase, two processes (API, worker) | Imposed by the annex; simple to run | Microservices | Same image, two commands in compose |
| AR-02 | The web container (nginx) proxies `/v1` and `/admin/v1` to the API: one origin | No API CORS; simple `SameSite=Lax` cookie; JSON-only bodies close CSRF | Cross-origin API with CORS | MinIO is the only other origin |
| AR-03 | Certificate check after both events that can complete a course (video completed, required quiz passed), plus a re-enqueue from "Mes formations" | Deep review found the quiz trigger missing | Video trigger only | `checkAndEnqueue` called from progress, attempts and enrolments services |
| AR-04 | Deterministic job ids (`cert-<enrolmentId>`, `probe-<videoId>`), 3 attempts, exponential backoff 5 s | Duplicates collapse; retries are safe | Not recorded | BullMQ refuses `:` in ids, so `-` is used |
| AR-05 | The worker signs ffprobe URLs for the internal MinIO host; the browser gets URLs for the public host | A URL is signed for one host | One shared host | Two S3 clients in `shared/storage/storage.ts` |
| AR-06 | After upload, the worker checks object size and that ffprobe finds a video stream; otherwise `failed` and the object is removed | A presigned PUT cannot cap file size | Not recorded | – |
| AR-07 | Composite FK `(video_id, chapter_id) → videos(id, chapter_id)` with `ON UPDATE CASCADE` | An in-video quiz cannot point to another chapter's video | App-only check | Quiz follows its video if the video moves |
| AR-08 | Durations and positions in `numeric(10,3)` seconds | No float drift in the 90 % rule | Float | – |

## Build-loop decisions (LD-)

Taken by the build loop (Claude Code, one session per task) on its own, inside the locked scope. Status ACCEPTED 2026-12-09. Whether Mehdi reviewed each entry: TODO: confirm. Full text, "Assumed" and "Undo" steps are in [`DECISIONS-LOG.md`](../../brainstorming/loop/DECISIONS-LOG.md) under the task number shown.

| ID | Task | Decision (short) | Why (short) |
|---|---|---|---|
| LD-01 | loop | The loop's locked-docs check ignores the screenshots folder | Screen tasks must save screenshots; task 19 failed only because of this |
| LD-02 | 19 | Task 19 restored by hand (6 commits cherry-picked) after a false failure | The code was finished; only the screenshots check had failed |
| LD-03 | 20, 21 | "Session expirée" banner only with a safe `?next=`; after a 429 the login form stays disabled until reload | The API sends no retry delay; a countdown would be invented |
| LD-04 | 20, 21 | Catalogue says "N formations affichées" (no total); course covers without image get a gradient from the course id | The API has no total count |
| LD-05 | 22, 23 | Next-action deep links `/courses/:id/videos/:videoId?t=…` and `/courses/:id/quizzes/:quizId`; "Terminée le" uses `lastActivityAt` | The contract has no completion date |
| LD-06 | 22, 23 | Not-enrolled learners see the outline read-only; quiz rows labelled by placement | FR-LRN-2 wants the outline |
| LD-07 | 24 | Player details: no captions button, poster = cover, reachable limit = max(credit, resume, played), speeds per P-07 | Not on the boards or in the contract |
| LD-08 | 24 | Offline queue: reports one at a time with `keepalive`; network error or 5xx holds the queue, retry every 5 s and on `online`; 4xx drops the report | NFR-EDU-7 |
| LD-09 | 24 | `verify-task.sh` can hide a red static check (a failure inside an `&&` list does not stop `set -e`) | Fixed 2026-12-10 (commit `9a16efd`), tested by `scripts/verify-task.spec.ts` |
| LD-10 | 25 | Quiz feedback uses an icon, not a score ring; `@axe-core/playwright` added as a dev dependency | The locked mockup shows no ring; the spec asks for axe |
| LD-11 | 26, 27 | Certificate page is one public view; the new-course dialog sends the title as the description | Least code; locked mockup shows a title-only dialog |
| LD-12 | 28, 29, 30 | Builder, upload and quiz drawer details (one upload at a time, cover saved on upload end, quiz needs ≥ 1 question, quiz moment from 0:01) | Least code that matches the boards and the frozen contract |
| LD-13 | 31, 32 | Stats KPIs and learner list labels derived from the existing routes (see [requirements](requirements.md#known-differences-between-requirements-and-the-build)) | No contract change in a web task |
| LD-14 | 34 | H.264 spike test kept; one e2e journey on its own compose project (`univerwin-e2e`, ports 18280, 19280, 19281); 3 axe issues fixed in app code | The loop fails a task that deletes a test file. **OPEN** for Mehdi |
| LD-15 | 35 | Deliverable docs completed from drafts; STORY says little about the agent-driven build | **OPEN** for Mehdi |
