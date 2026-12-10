# Requirements (for AI)

Purpose: what the Académie module must do (not how), with stable IDs, priorities and open gaps. Last update: 2026-12-10.

- **Source of truth:** [`docs/brainstorming/01-requirements.md`](../../brainstorming/01-requirements.md), LOCKED by Mehdi on 2026-12-08. This file is a clean copy for agents. If the two differ, the brainstorming file wins and this file must be fixed.
- **Brief:** `test-academie.pdf` (Univerwin, "Test technique : module Académie"). The PDF is not in the repo. Section numbers (§) below point to it. The decoded brief is in [`00-evaluation.md`](../../brainstorming/00-evaluation.md).
- **IDs are frozen.** Code comments and tests cite them (for example `FR-ADM-10`, `FR-LRN-12`). Never renumber. A new requirement gets the next free number in its group.
- **Change rule:** scope is LOCKED. Adding or changing a requirement needs Mehdi's explicit OK.
- **Tags:** `[inferred]` = deduced from the brief, not written in it. `[gap]` = the brief is silent; see [Gaps](#gaps).
- **Tasks:** the task numbers come from the tracker in [`tasks/README.md`](../../brainstorming/tasks/README.md). All tasks 01–35 are `done`. Task 36 (final audit) is manual. Task 37 (outbox) is cut.

## Priorities

| Priority | What |
|---|---|
| **Must** | Every FR and NFR below, including the approved edtech additions (NFR-EDU-1…10), NFR-CONS-1 and NFR-DOC-2 |
| **Should** | None. Mehdi chose Must or cut, with nothing in between |
| **Could** | COULD-1 Transactional outbox (the only item the brief calls a bonus, §10.6). **Not built** (task 37 cut 2026-12-09, see [D-07](decisions.md#d-07-outbox-bonus)) |
| **Won't** (§7) | HLS transcoding, payment, mobile app, translations, real-time, forum, sign-up, 2FA |

## Roles

| Role | Who | Routes |
|---|---|---|
| `admin` | Platform team: builds and publishes courses, follows stats | `/admin`, `/admin/v1/...` |
| `learner` | Platform user: enrols, watches, answers quizzes, gets a certificate | learner app, `/v1/...` |

Anonymous is **not a role**. It exists only for the public certificate check (FR-PUB-1) and as a column of the permission matrix. Accounts come only from the seed (no sign-up).

## Functional requirements

All FR are **Must**.

### Authentication (§1, §10.5)

| ID | Requirement | Tasks |
|---|---|---|
| FR-AUTH-1 | `[inferred]` Log in with seeded credentials. Valid: an opaque session cookie (httpOnly, stored in Valkey with a TTL). Wrong: a problem+json error | 07, 20 |
| FR-AUTH-2 | `[inferred]` Log out: the session is removed from Valkey and the cookie is cleared | 07 |
| FR-AUTH-3 | The global guard refuses every non-public route without the right permission. `[inferred]` 401 when not logged in, 403 for the wrong role | 07 |

### Admin · content (§3)

| ID | Requirement | Tasks |
|---|---|---|
| FR-ADM-1 | Create, edit, delete a course (title, description, cover image). `[inferred]` A new course starts as `draft` | 10, 27, 28 |
| FR-ADM-2 | Course state `draft → published → archived`. Publishing with any video not `ready` is refused with a stable code; the state does not change | 10, 28 |
| FR-ADM-3 | Create, edit, delete chapters; reorder by drag-and-drop; learners see the new order | 11, 28 |
| FR-ADM-4 | Create, edit, delete videos in a chapter; reorder by drag-and-drop | 11, 28 |
| FR-ADM-5 | Upload an MP4 with a presigned PUT; browser → MinIO directly with visible progress; status `uploading → processing → ready \| failed`; a job reads the duration with ffprobe. The file never goes through the API | 12, 29 |
| FR-ADM-6 | Create, edit, delete a quiz on a chapter, **in-video** (`videoId + atSecond`) or **end-of-chapter**; pass score (%) and `required`. `atSecond ≥ duration` is a validation error | 13, 30 |
| FR-ADM-7 | Place an in-video quiz from a video preview (scrub, then add the quiz there) | 30 |
| FR-ADM-8 | Create, edit, delete multiple-choice questions with one or more correct options. Zero correct options: see gap G6 | 13, 30 |
| FR-ADM-9 | Protected history: editing or deleting a question never changes past attempts (each attempt keeps a snapshot) | 13, 17 |
| FR-ADM-10 | Soft delete of course, chapter, video, quiz, question: hidden, but learners' progress and attempts are kept | 10, 11, 13 |

### Admin · statistics (§3)

| ID | Requirement | Tasks |
|---|---|---|
| FR-STAT-1 | Course list: per course, enrolments, learners active in the last 7 days, completion rate, average quiz score | 18, 27 |
| FR-STAT-2 | Course detail: completion per chapter; per quiz, pass rate and most-missed question; per video, drop-off histogram of max position in 10 % buckets | 18, 31 |
| FR-STAT-3 | Course learners: paginated, sortable list with progress %, last activity, quiz scores | 18, 32 |
| FR-STAT-4 | Learner detail: videos watched, quiz attempts with the answers given (from the snapshot) | 18, 32 |

### Learner (§4)

| ID | Requirement | Tasks |
|---|---|---|
| FR-LRN-1 | Catalogue of **published** courses, cursor-paginated. A learner never sees a draft. `[inferred]` A draft fetched by id answers not found | 15, 21 |
| FR-LRN-2 | Course page: outline (chapters, videos, quizzes) and my progress, so I know where I am and what is next | 15, 23 |
| FR-LRN-3 | Enrol. Enrolling twice still gives exactly one enrolment | 15 |
| FR-LRN-4 | The player resumes at my last position | 16, 24 |
| FR-LRN-5 | The player reports progress about every 15 s, on pause and on end | 24 |
| FR-LRN-6 | The player blocks seeking past the furthest point already reached | 24 |
| FR-LRN-7 | In-video quiz: at `atSecond` the video pauses and the quiz shows; I cannot go past it until I have **submitted** (passing not needed); unlimited retakes; best score counts | 17, 25 |
| FR-LRN-8 | End-of-chapter quiz: offered after the chapter's last video; same rules as FR-LRN-7 | 17, 25 |
| FR-LRN-9 | The server scores. Correct answers never reach the browser, before or after. After submit: score, pass/fail, right/wrong per question | 17, 25 |
| FR-LRN-10 | Quiz submit with `Idempotency-Key`: a double click creates one attempt (annex §10.4) | 17, 25 |
| FR-LRN-11 | "My progress": my courses, % for each and the next action | 15, 22 |
| FR-LRN-12 | Certificate: when all videos are completed and all `required` quizzes passed, a job issues **one** certificate with a verification code | 14 |
| FR-PUB-1 | Public page, no login: enter a code and see if it is valid (who and which course, see gap G5) | 14, 26 |

### Progression rules, server side (§5)

| ID | Requirement | Tasks |
|---|---|---|
| FR-PRG-1 | The server never trusts the reported position | 08, 16 |
| FR-PRG-2 | Credited time between two reports ≤ real elapsed time × 2. Example: 15 s elapsed, client claims +10 min, server credits ≤ 30 s | 08, 16 |
| FR-PRG-3 | A video is completed when credited time ≥ 90 % of its duration | 08, 16 |
| FR-PRG-4 | A course is completed when all videos are completed and all required quizzes are passed | 09, 14 |
| FR-PRG-5 | A duplicate or out-of-order report never corrupts progress (no double credit, no going back) | 08, 16 |
| FR-PRG-6 | `[inferred]` The server refuses progress past an in-video quiz that is not submitted (code `quiz_not_answered`) | 08, 16 |
| FR-PRG-7 | `[inferred]` Soft-deleted videos and quizzes do not count toward completion | 11, 15 |

### Seed and operations (§8)

| ID | Requirement | Tasks |
|---|---|---|
| FR-OPS-1 | `docker compose up` starts Postgres, Valkey, MinIO, API, worker and web, ready to use | 02 |
| FR-OPS-2 | Seed: 1 admin, 3 learners; 2 published courses with both quiz types and varied progress; 1 draft course. `[inferred]` Videos are real, playable files (needed by the e2e) | 33 |

## Non-functional requirements

All NFR are **Must**. The § column is the brief section. "edtech" = an addition approved by Mehdi on 2026-12-08, beyond the brief on purpose and kept small.

### Security and media

| ID | Requirement | § |
|---|---|---|
| NFR-SEC-0 | Opaque session in an httpOnly cookie, stored in Valkey with a lifetime. No JWT | 10.5 |
| NFR-SEC-1 | Two roles; every route declares a CASL permission; public routes marked explicitly; a global guard refuses all others | 10.5 |
| NFR-SEC-2 | Data rules ("enrolled", "published") are policy functions, tested separately | 10.5 |
| NFR-SEC-3 | Correct answers are never in any learner response | 4.6, 9 |
| NFR-SEC-4 | Signed read URLs made on demand; the DB stores keys, not URLs. `[inferred]` Only for learners allowed to see the video | 10.7 |
| NFR-SEC-5 | No secrets in the repo; `.env.example` only | 10.10 |
| NFR-MEDIA-1 | Browser uploads straight to MinIO with a presigned URL; the file never passes through the API; the worker reads the duration | 3.3, 10.7 |

### Reliability and consistency

| ID | Requirement | § |
|---|---|---|
| NFR-REL-1 | Progress reports are idempotent and order-safe | 5 |
| NFR-REL-2 | Jobs (probe, certificate) are idempotent; the handler writes, then enqueues. Outbox = bonus (COULD-1) | 10.6 |
| NFR-REL-3 | `Idempotency-Key` on quiz submit | 10.4 |
| NFR-CONS-1 | **CP at the core** (scoring, best score, snapshot, credited progress, enrolment uniqueness, publish gate in Postgres transactions with constraints; Valkey down → requests refused, never let through). **AP at the edges** (player queues and retries progress; certificate and probe are async jobs; stats may be slightly stale) | inferred |

### API and data

| ID | Requirement | § |
|---|---|---|
| NFR-API-1 | Contract first in TypeSpec; generated client, types, zod, TanStack hooks; never edited by hand | 10.4 |
| NFR-API-2 | `/v1` learner, `/admin/v1` admin; JSON camelCase | 10.2, 10.4 |
| NFR-API-3 | Errors in RFC 9457 problem+json with a stable `code`; one business exception + one global filter | 10.4 |
| NFR-API-4 | Cursor pagination `{ items, nextCursor }`, no offset, every list has a limit | 10.4 |
| NFR-API-5 | Every input validated with the generated zod schemas | 10.4 |
| NFR-DATA-1 | Postgres 17; every change is a dbmate SQL migration; Kysely types regenerated and committed | 10.3 |
| NFR-DATA-2 | snake_case, UUIDv7, `text` + `CHECK` (no enums), every FK indexed, `updated_at` triggers, no business logic in SQL | 10.3 |
| NFR-DATA-3 | Soft delete (`deleted_at`) on content tables; attempt snapshots never change | 3, 10.3 |

### UX and frontend

| ID | Requirement | § |
|---|---|---|
| NFR-UX-1 | Polished, modern UI. Design weighs as much as the code | 6 |
| NFR-UX-2 | Loading, empty and error states on every screen; errors handled by RFC 9457 code | 6, 10.8 |
| NFR-UX-3 | Responsive, usable on mobile | 6 |
| NFR-UX-4 | Logical CSS only (never left/right), so Arabic RTL stays possible. No RTL mode to build | 10.8 |
| NFR-UX-5 | UI text may be French; code, routes, DB in English | 10.2 |
| NFR-FE-1 | Server data only through TanStack Query + generated hooks; no hand-written fetch; global store only for UI state | 10.8 |

### Tests, structure, code, git, docs

| ID | Requirement | § |
|---|---|---|
| NFR-TEST-1 | Per route: permission matrix (anonymous / learner / admin) + happy path + validation error | 8, 10.9 |
| NFR-TEST-2 | Unit tests: progression, scoring, certificate eligibility | 8, 10.9 |
| NFR-TEST-3 | Integration on real Postgres + Valkey (Testcontainers); responses checked against contract zod; factories | 10.9 |
| NFR-TEST-4 | One Playwright e2e: a learner watches, answers a quiz, progress is saved | 8 |
| NFR-ARCH-1 | pnpm monorepo: `apps/api` (NestJS HTTP + BullMQ worker, two entry points), `apps/web`, `packages/contracts`, `db/migrations` | 10.1 |
| NFR-ARCH-2 | Fixed stack: NestJS; Postgres 17 + Kysely; dbmate; BullMQ on Valkey; MinIO; TypeSpec + @hey-api/openapi-ts; CASL; React + Vite + TanStack Query + React Router + Tailwind; Vitest + Testcontainers + Playwright | 10.1 |
| NFR-CODE-1 | TS strict, no `any`; minimal code; no speculative option or single-use abstraction; one-line "why" comments only | 10.1, 10.10 |
| NFR-CODE-2 | Module = controller (HTTP + permission) → service (Kysely) → specs beside the code | 10.4 |
| NFR-CODE-3 | No major dependency beyond the stack (no ORM, no heavy UI library) | 10.1 |
| NFR-GIT-1 | One-line commits `type(scope): summary` in English; no body, no trailer | 8.1, 10.11 |
| NFR-DOC-1 | README (run, test, seed accounts); one-page `DESIGN.md` (schema, anti-skip, stats) | 8 |
| NFR-DOC-2 | README section "Edtech considerations" | edtech |

### Edtech additions

| ID | Area | Requirement |
|---|---|---|
| NFR-EDU-1 | Integrity | An attempt stores `startedAt` and `submittedAt` |
| NFR-EDU-2 | Trust | Certificate code is high-entropy and non-sequential |
| NFR-EDU-3 | Privacy | Public certificate page shows only name, course, issue date; never the email |
| NFR-EDU-4 | Privacy | Users hold only name, email, role, password hash; no third-party trackers |
| NFR-EDU-5 | Privacy | Signed video URLs are short-lived |
| NFR-EDU-6 | Accessibility | Keyboard-operable player and quiz; focus moves into the quiz overlay and back; `aria-live` feedback; visible focus; AA contrast; labelled controls; `prefers-reduced-motion` |
| NFR-EDU-7 | Low bandwidth | `preload="metadata"` + poster; lazy cover images; progress sent with `keepalive` and retried after a network drop |
| NFR-EDU-8 | Analytics ethics | Stats come only from progress and attempts; no extra tracking |
| NFR-EDU-9 | Account security | Login rate limit in Valkey; cookie `SameSite=Lax`, `Secure` via env |
| NFR-EDU-10 | Scale | A progress write is one indexed row update; every stats query has an index |

## Gaps

Things the brief does not say. Each gap was closed by a decision in [decisions.md](decisions.md).

| ID | Gap | Closed by |
|---|---|---|
| G1 | Login screen and credentials format | A-01, A-02, A-03 |
| G2 | Definition of "active over 7 days" | D-01 |
| G3 | Definition of "completion rate" | D-02 (+ D-03 for the average score) |
| G4 | Archived course: can enrolled learners still see it? | D-04 |
| G5 | What the public certificate page shows | A-26, NFR-EDU-3 |
| G6 | Questions with zero correct options | A-08 (refused: ≥ 2 options, ≥ 1 correct) |
| G7 | Soft-deleted items vs progress % and certificate | A-13, A-14 |
| G8 | Pass rule per question (exact match or partial credit) | D-06 |
| G9 | Formulas for most-missed question and drop-off | A-17, A-18 |
| G10 | Deadline and submission channel | Settled by Mehdi: GitHub repo, deadline 2026-12-09 18:00 (Algiers) |

## Known differences between requirements and the build

Found in the build loop's [decisions log](../../brainstorming/loop/DECISIONS-LOG.md). They are choices inside the locked contract, not missing features.

| Requirement | What is built | Why |
|---|---|---|
| FR-STAT-2 (course stats screen) | The 4 KPI tiles are derived from the stats route (enrolled, chapters done, quiz pass rate, videos started). No "active 7 d" or certificate count on that screen | The locked stats route has no such fields; a contract change was out of scope (loop entry 31) |
| FR-STAT-3 (learners list) | The certificate column shows "Éligible" at 100 % progress, not "Délivré" | The list route has no certificate field (loop entry 32) |
| FR-ADM-1 (new course) | The dialog asks only the title; the description is set to the title | The contract needs a description; the locked mockup shows a title-only dialog (loop entry 26/27) |
| NFR-TEST-4 | The learner e2e exists, plus an extra H.264 playback spike test (`apps/web/e2e/h264.spec.ts`) still in CI | The loop may not delete a test file; Mehdi decides (loop entry 34) |
