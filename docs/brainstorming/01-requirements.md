# 01 · Requirements

Source: `test-academie.pdf`, sections 1–8 and annex 10. Every requirement cites its section (§). Open points are flagged **[gap]** and will be settled in step 3, not here. Anything not written in the brief but deduced from it is flagged **[inferred]** with the reason.

## 1. Roles

The brief defines exactly two roles (§1, §10.5):

| Role | Who | Goal | Access |
|---|---|---|---|
| **admin** | Platform team | Build and publish courses fast, follow learners and stats | `/admin`, routes `/admin/v1/...` |
| **learner** | Platform user | Enrol, watch, answer quizzes, see what's left, get a certificate | learner app, routes `/v1/...` |

Anonymous (not logged in) is **not a role**. It only exists for the public certificate check (§4.8) and as the "anonyme" column of the permission matrix (§10.9).

Accounts come only from the seed: no sign-up (§1).

## 2. Functional requirements · LOCKED (2026-12-08)

Locked by Mehdi after the two-way check in §6. Changes from now on need his explicit OK.

Format: ID · story · acceptance (Given / When / Then, condensed). Priority in §4 below.

### 2.1 Authentication (§1, §10.5)
- **FR-AUTH-1** **[inferred: a session cookie (§10.5) needs a login; no screen is described]** As a user I log in with seeded credentials. *Given* valid credentials *then* an opaque session cookie (httpOnly, Valkey, TTL) is set; *given* wrong ones *then* a problem+json error.
- **FR-AUTH-2** **[inferred: session with a lifetime (§10.5); logout not mentioned]** As a user I log out. *Then* the session is removed from Valkey and the cookie cleared.
- **FR-AUTH-3** The global guard refuses every non-public route without the right permission (§10.5). **[inferred: status codes 401 when not logged in, 403 when wrong role]**

### 2.2 Admin · content (§3)
- **FR-ADM-1** Create, edit, delete a course with title, description, cover image. **[inferred: a new course starts as `draft`]**
- **FR-ADM-2** Change course state `draft → published → archived`. *Given* any video not `ready` *when* publishing *then* refused with a stable error code and state unchanged.
- **FR-ADM-3** Create, edit, delete chapters; reorder them by drag-and-drop. *Then* the new order persists and is what learners see.
- **FR-ADM-4** Create, edit, delete videos in a chapter; reorder them by drag-and-drop.
- **FR-ADM-5** Upload an MP4: API returns a presigned PUT URL; browser uploads straight to MinIO with visible progress; video goes `uploading → processing → ready | failed`. *When* upload completes *then* a job reads the duration with ffprobe. The file never transits through the API.
- **FR-ADM-6** Create, edit, delete a quiz on a chapter, placed either **in-video** (`videoId + atSecond`) or **end-of-chapter**; set pass score (%) and `required`. *Given* `atSecond ≥ video duration` *then* validation error.
- **FR-ADM-7** Place an in-video quiz from a video preview (scrub to the moment, then add the quiz there).
- **FR-ADM-8** Create, edit, delete multiple-choice questions with several options and one or more correct ones. *Given* zero correct options **[gap: allowed?]**.
- **FR-ADM-9** Protected history: editing or deleting a question never changes past attempts; each attempt keeps questions, options, correctness and given answers as they were.
- **FR-ADM-10** Soft delete: deleting a course, chapter, video, quiz or question hides it but keeps learners' progress and attempts.

### 2.3 Admin · statistics (§3)
- **FR-STAT-1** Course list: per course, enrolments, learners active in the last 7 days, completion rate, average quiz score. **[gap: exact definitions of "active" and "completion rate"]**
- **FR-STAT-2** Course detail: completion per chapter; per quiz, pass rate and most-missed question; per video, drop-off as a histogram of max position reached in 10% buckets.
- **FR-STAT-3** Course learners: paginated, sortable list with progress %, last activity, quiz scores.
- **FR-STAT-4** Learner detail: videos watched, quiz attempts with the answers given (from the snapshot).

### 2.4 Learner (§4)
- **FR-LRN-1** Catalogue of **published** courses, paginated by cursor. A learner never sees a draft (§3.1). **[inferred: fetching a draft by id answers not found]** **[gap: archived courses for already-enrolled learners]**
- **FR-LRN-2** Course page: outline (chapters, videos, quizzes) and my progress, so I always know where I am and what to do next (§4.2, §6).
- **FR-LRN-3** Enrol in a course. *When* I enrol twice *then* there is still exactly one enrolment (idempotent, unique constraint).
- **FR-LRN-4** Video player resumes at my last position.
- **FR-LRN-5** Player reports progress about every 15 s, on pause and on end.
- **FR-LRN-6** Player blocks seeking beyond the furthest point already reached.
- **FR-LRN-7** In-video quiz: at `atSecond` the video pauses and the quiz shows; I can't go past that point until I've **submitted** (pass not required); I can retake as often as I want; best score counts.
- **FR-LRN-8** End-of-chapter quiz: offered after the chapter's last video, same rules as FR-LRN-7.
- **FR-LRN-9** Quiz submission is scored by the server. Correct answers are never sent to the browser, before or after. After submitting I see my score, pass/fail and right/wrong per question.
- **FR-LRN-10** Quiz submit with `Idempotency-Key`: a double click creates one attempt (annex §10.4).
- **FR-LRN-11** "My progress": my courses, % for each and what's left to do (next action).
- **FR-LRN-12** Certificate: *when* all videos are completed and all `required` quizzes are passed *then* a job issues one certificate with a verification code (idempotent: never two).
- **FR-PUB-1** Public page, no login: anyone enters a code and sees whether it is valid (and for whom / which course **[gap: what to display]**), no login.

### 2.5 Progression rules · server side (§5)
- **FR-PRG-1** The server never trusts the reported position.
- **FR-PRG-2** Credited time between two reports ≤ real elapsed time × 2. *Example:* 15 s elapsed, client claims +10 min, server credits ≤ 30 s.
- **FR-PRG-3** A video is completed when credited time ≥ 90% of its duration.
- **FR-PRG-4** A course is completed when all videos are completed and all required quizzes passed.
- **FR-PRG-5** A duplicate or out-of-order report never corrupts progress (no double credit, no going backwards).
- **FR-PRG-6** **[inferred: FR-LRN-7 + FR-PRG-1; the brief's own example code `quiz_not_answered` points to it]** The server also refuses progress past an in-video quiz that hasn't been submitted.
- **FR-PRG-7** **[inferred, gap]** Soft-deleted videos and quizzes don't count toward completion.

### 2.6 Seed and ops (§8)
- **FR-OPS-1** `docker compose up` starts Postgres, Valkey, MinIO, API, worker, web, ready to use.
- **FR-OPS-2** Seed: 1 admin, 3 learners; 2 published courses with both quiz types and varied progress; 1 draft course. **[inferred: videos must be real, playable files for the e2e test]**

## 3. Non-functional requirements · LOCKED (2026-12-08)

Locked by Mehdi. Brief/annex NFRs: only one part is inferred, who may get a signed video URL (NFR-SEC-4). Edtech additions (NFR-EDU-*) and the consistency stance (NFR-CONS-1) were approved by Mehdi; they go beyond the brief on purpose and are kept minimal.

| ID | Area | Requirement | Source |
|---|---|---|---|
| NFR-SEC-0 | Security | Opaque session in an httpOnly cookie, stored in Valkey with a lifetime; no JWT | §10.5 |
| NFR-SEC-1 | Security | Two roles, `admin` and `learner`; every route declares a CASL permission; public routes marked explicitly; a global guard refuses all others | §10.5 |
| NFR-SEC-2 | Security | Data rules ("enrolled", "published") as policy functions, tested separately | §10.5 |
| NFR-SEC-3 | Security | Correct answers never in any learner response | §4.6, §9 |
| NFR-SEC-4 | Security | Signed read URLs generated on demand; DB stores keys, not URLs. **[inferred: only for learners allowed to see the video]** | §10.7 |
| NFR-MEDIA-1 | Media | Browser uploads straight to MinIO with a presigned URL; the file never passes through the API; the worker processes it (reads the duration) | §3.3, §10.7 |
| NFR-SEC-5 | Security | No secrets in repo; `.env.example` only | §10.10 |
| NFR-REL-1 | Reliability | Progress reports idempotent and order-safe | §5 |
| NFR-REL-2 | Reliability | Jobs (probe, certificate) idempotent; handler writes then enqueues. Outbox = bonus | §10.6 |
| NFR-REL-3 | Reliability | Idempotency-Key on quiz submit | §10.4 |
| NFR-API-1 | API | Contract first in TypeSpec; generated client, types, zod, TanStack hooks; never hand-edited | §10.4 |
| NFR-API-2 | API | `/v1` learner, `/admin/v1` admin; JSON camelCase | §10.2, §10.4 |
| NFR-API-3 | API | Errors RFC 9457 with stable `code`; one business exception + global filter | §10.4 |
| NFR-API-4 | API | Cursor pagination `{ items, nextCursor }`, no offset, every list limited | §10.4 |
| NFR-API-5 | API | All input validated with generated zod schemas | §10.4 |
| NFR-DATA-1 | Data | Postgres 17; every change through a dbmate SQL migration; Kysely types regenerated (kysely-codegen) and committed after each |  §10.3 |
| NFR-DATA-2 | Data | snake_case names, UUIDv7, text + CHECK (no enums), every FK indexed, `updated_at` triggers, no business logic in SQL | §10.3 |
| NFR-DATA-3 | Data | Soft delete (`deleted_at`) on content tables; attempt snapshots immutable | §3, §10.3 |
| NFR-UX-1 | UX | Polished, modern UI; design weighs as much as code | §6 |
| NFR-UX-2 | UX | Loading, empty and error states on every screen; errors handled by RFC 9457 code | §6, §10.8 |
| NFR-UX-3 | UX | Responsive, usable on mobile | §6 |
| NFR-UX-4 | UX | Logical CSS properties only, never left/right, so Arabic RTL stays possible (no RTL mode or translation to build, §7) | §10.8 |
| NFR-UX-5 | UX | UI text may be French; code, routes, DB in English | §10.2 |
| NFR-FE-1 | Frontend | Server data only via TanStack Query + generated hooks, no hand-written fetch; global store only for UI state | §10.8 |
| NFR-TEST-1 | Tests | Per route: permission matrix (anonymous/learner/admin) + nominal + validation error | §8, §10.9 |
| NFR-TEST-2 | Tests | Unit tests: progression, scoring, certificate eligibility | §8, §10.9 |
| NFR-TEST-3 | Tests | Integration on real Postgres + Valkey (Testcontainers); responses validated against contract zod; factories | §10.9 |
| NFR-TEST-4 | Tests | One Playwright e2e: learner watches, answers quiz, progress saved | §8 |
| NFR-ARCH-1 | Structure | pnpm monorepo: `apps/api` (NestJS HTTP + BullMQ worker, same code, two entry points), `apps/web` (learner + `/admin`), `packages/contracts`, `db/migrations` | §10.1 |
| NFR-ARCH-2 | Stack | NestJS; Postgres 17 + Kysely; dbmate; BullMQ on Valkey; MinIO; TypeSpec + @hey-api/openapi-ts; CASL; React + Vite + TanStack Query + React Router + Tailwind; Vitest + Testcontainers + Playwright | §10.1 |
| NFR-CODE-1 | Code | TS strict, no `any`; minimal code, no speculative option, no single-use abstraction; clear names, small functions; comments only for a why, one line | §10.1, §10.10 |
| NFR-CODE-2 | Code | Module = controller (HTTP only) → service (Kysely) → specs beside code | §10.4 |
| NFR-CODE-3 | Code | No major dependency beyond the stack (no ORM, no heavy UI lib) | §10.1 |
| NFR-GIT-1 | Git | One-line commits `type(scope): summary`, English; types feat, fix, perf, refactor, test, docs, chore, ci, build; scope = area; no body, no trailer | §8.1, §10.11 |
| NFR-DOC-1 | Docs | README (run, test, seed accounts); one-page DESIGN.md (schema, anti-skip, stats) | §8 |
| NFR-DOC-2 | Docs | README section "Edtech considerations" (~15 lines, outline in §8 of this doc) | edtech addition |
| NFR-CONS-1 | Consistency | **CP at the core:** scoring, best score, attempt snapshot, credited progress, enrolment uniqueness and publish gate are written in Postgres transactions with constraints; if Valkey (sessions) is down, requests are refused, never let through. **AP at the edges:** the player queues and retries progress sends (idempotent by sequence); certificate and probe are async jobs; stats may be slightly stale | inferred from §5, §10.5, §10.6 |
| NFR-EDU-1 | Integrity | Attempt stores `startedAt` and `submittedAt` (audit trail) | edtech addition |
| NFR-EDU-2 | Trust | Certificate code is high-entropy and non-sequential | edtech addition |
| NFR-EDU-3 | Privacy | Public certificate page shows only name, course, issue date; never email | edtech addition |
| NFR-EDU-4 | Privacy | Data minimisation: users hold only name, email, role, password hash; no third-party trackers or analytics scripts | edtech addition |
| NFR-EDU-5 | Privacy | Signed video URLs are short-lived | edtech addition |
| NFR-EDU-6 | Accessibility | Keyboard-operable player and quiz; focus enters the quiz overlay and returns after; `aria-live` score feedback; visible focus; AA contrast; labelled controls; `prefers-reduced-motion` respected | edtech addition |
| NFR-EDU-7 | Low bandwidth | Video `preload="metadata"` + poster; lazy cover images; progress sent with `keepalive` on pause/end and retried after a network drop | edtech addition |
| NFR-EDU-8 | Analytics ethics | Stats computed only from progress and attempts; no extra behavioural tracking | edtech addition |
| NFR-EDU-9 | Account security | Login rate limit in Valkey; cookie `SameSite=Lax`, `Secure` via env | edtech addition |
| NFR-EDU-10 | Scale | Progress write is one indexed upsert; every stats query backed by indexes | edtech addition |

## 4. MoSCoW

**Must**: everything the brief asks for, plus the approved edtech additions
- All FR and NFR above (including NFR-EDU-1…10, NFR-CONS-1, NFR-DOC-2).

**Could**
- Transactional outbox (the only item the brief calls a bonus, §10.6)

**Won't** (§7 out of scope)
- HLS transcoding, payment, mobile app, translations, real-time, forum, sign-up, 2FA

## 5. Gaps found (handed to step 3, not decided here)
1. Login screen and credentials format
2. Definition of "active over 7 days"
3. Definition of "completion rate"
4. Archived course: visibility for enrolled learners
5. What the public certificate page shows
6. Questions with zero correct options: allowed?
7. Soft-deleted items vs completion % and certificate eligibility
8. Pass rule per question (exact match vs partial credit)
9. Most-missed question and drop-off exact formulas
10. Deadline and submission channel

## 6. Traceability (locks the functional scope)

### 6.1 Brief → requirements (every line of §1–§8 is covered)

| Brief | Line | Covered by |
|---|---|---|
| §1 | Admin creates and publishes courses | FR-ADM-1, FR-ADM-2 |
| §1 | Admin follows learners and their stats | FR-STAT-1…4 |
| §1 | Learner enrols, watches, answers quizzes, follows progress | FR-LRN-3, 4, 7, 8, 11 |
| §1 | Accounts created by the seed, no sign-up screen | FR-OPS-2, Won't list |
| §2 | Course → ordered chapters → ordered videos | FR-ADM-3, FR-ADM-4 |
| §2 | Quiz belongs to a chapter, in-video (`videoId + atSecond`) or end of chapter | FR-ADM-6 |
| §2 | Pass score (%) and `required` per quiz | FR-ADM-6 |
| §2 | Multiple choice, one or more correct options | FR-ADM-8 |
| §3.1 | Course CRUD, cover image, draft / published / archived | FR-ADM-1, FR-ADM-2 |
| §3.1 | Learner never sees a draft | FR-LRN-1 |
| §3.2 | Chapters and videos CRUD + reorder | FR-ADM-3, FR-ADM-4 |
| §3.3 | Presigned direct upload, ffprobe job, 4 states | FR-ADM-5 |
| §3.3 | No publish while a video isn't ready | FR-ADM-2 |
| §3.4 | Quiz and question CRUD, `atSecond` < duration | FR-ADM-6, FR-ADM-8 |
| §3.5 | Attempts keep questions and answers as they were | FR-ADM-9 |
| §3.6 | Soft delete keeps progress and attempts | FR-ADM-10 |
| §3 stats | Course list stats | FR-STAT-1 |
| §3 stats | Course detail stats | FR-STAT-2 |
| §3 stats | Course learners list, paginated and sortable | FR-STAT-3 |
| §3 stats | Learner detail | FR-STAT-4 |
| §4.1 | Paginated catalogue of published courses | FR-LRN-1 |
| §4.2 | Course page with outline and progress | FR-LRN-2 |
| §4.2 | Enrolling twice = one enrolment | FR-LRN-3 |
| §4.3 | Resume, report ~15 s / pause / end, no seeking past max | FR-LRN-4, 5, 6 |
| §4.4 | In-video quiz: pause, can't pass before submit, pass not needed, retakes, best score | FR-LRN-7, FR-PRG-6 |
| §4.5 | End-of-chapter quiz, same rules | FR-LRN-8 |
| §4.6 | Server scoring, correct answers never sent, feedback per question | FR-LRN-9 |
| §4.7 | My progress: courses, %, what's left | FR-LRN-11 |
| §4.8 | Certificate rule, issued by a job with a code | FR-LRN-12 |
| §4.8 | Public verification page, no login | FR-PUB-1 |
| §5 | Server doesn't trust the position | FR-PRG-1 |
| §5 | Credit ≤ elapsed × 2 | FR-PRG-2 |
| §5 | Video done at ≥ 90% credited | FR-PRG-3 |
| §5 | Course done = all videos + required quizzes | FR-PRG-4 |
| §5 | Duplicate / out-of-order safe | FR-PRG-5 |
| §6 | Admin builds a full course fast, without friction | NFR-UX-1 |
| §6 | Upload progress visible | FR-ADM-5 |
| §6 | Place a quiz from a video preview | FR-ADM-7 |
| §6 | Reorder by drag-and-drop | FR-ADM-3, FR-ADM-4 |
| §6 | Stats readable at a glance | NFR-UX-1, FR-STAT-1…4 |
| §6 | Learner always knows where they are and what's next | FR-LRN-2, FR-LRN-11 |
| §6 | Pleasant player, quiz integrated into the video | FR-LRN-7, NFR-UX-1 |
| §6 | Clear feedback after each answer | FR-LRN-9 |
| §6 | Loading, empty, error states; responsive | NFR-UX-2, NFR-UX-3 |
| §7 | Out of scope list | Won't list |
| §8.1 | Git repo, commit format | NFR-GIT-1 |
| §8.2 | `docker compose up` starts everything | FR-OPS-1 |
| §8.3 | Seed content | FR-OPS-2 |
| §8.4 | Tests | NFR-TEST-1…4 |
| §8.5–8.6 | README, DESIGN.md | NFR-DOC-1 |

### 6.2 Requirements → brief (nothing outside the brief)
Every FR cites a brief section. The only FRs, or parts of FRs, not written word for word in §1–§8 are the ones marked **[inferred]**: FR-AUTH-1, FR-AUTH-2, FR-AUTH-3 (status codes), FR-ADM-1 (initial draft state), FR-LRN-1 (draft answers not found), FR-PRG-6, FR-PRG-7, FR-OPS-2 (real video files). FR-LRN-10 comes from annex §10.4, not §1–§8.

### 6.3 Brief sections 6, 9, 10 → non-functional requirements

| Brief | Line | Covered by |
|---|---|---|
| §6 | Polished, modern design; weighs as much as code | NFR-UX-1 |
| §6 | Loading, empty, error states on every screen | NFR-UX-2 |
| §6 | Responsive, usable on mobile | NFR-UX-3 |
| §9 | Data model: constraints, indexes, soft delete, attempt history | NFR-DATA-1…3 |
| §9 | Progression: anti-skip, duplicates/out of order, resume | NFR-REL-1 (+ FR-PRG, FR-LRN-4/6) |
| §9 | Security: roles, drafts hidden, answers never sent | NFR-SEC-0…4 (+ FR-LRN-1) |
| §9 | API: TypeSpec, generated client, errors, pagination | NFR-API-1…5 |
| §9 | Tests: rules, permission matrix, e2e | NFR-TEST-1…4 |
| §9 | Design and UX | NFR-UX-1…5 |
| §9 | Code: clarity and simplicity | NFR-CODE-1…3 |
| §10.1 | Monorepo layout | NFR-ARCH-1 |
| §10.1 | Stack, TS strict / no any, no other major dependency | NFR-ARCH-2, NFR-CODE-1, NFR-CODE-3 |
| §10.2 | English everywhere, snake_case DB, camelCase JSON, UI may be French | NFR-UX-5, NFR-DATA-2, NFR-API-2 |
| §10.3 | Migrations + committed types | NFR-DATA-1 |
| §10.3 | UUIDv7, text + CHECK, no logic in SQL, FK indexes, updated_at triggers, deleted_at | NFR-DATA-2, NFR-DATA-3 |
| §10.4 | Contract first, generated files untouched | NFR-API-1 |
| §10.4 | /v1 and /admin/v1 | NFR-API-2 |
| §10.4 | Cursor pagination, every list limited | NFR-API-4 |
| §10.4 | RFC 9457 with stable code | NFR-API-3 |
| §10.4 | Idempotency-Key | NFR-REL-3 |
| §10.4 | zod validation of every input | NFR-API-5 |
| §10.4 | Module layout: controller, service, one business exception + filter, specs beside code | NFR-CODE-2, NFR-API-3 |
| §10.5 | Opaque session cookie in Valkey, no JWT | NFR-SEC-0 |
| §10.5 | CASL per route, explicit public routes, global guard, two roles | NFR-SEC-1 |
| §10.5 | Data rules as tested policy functions | NFR-SEC-2 |
| §10.6 | Write then enqueue, worker does the work, idempotent jobs, outbox bonus | NFR-REL-2 |
| §10.7 | Direct upload, never through the API, worker processes | NFR-MEDIA-1 |
| §10.7 | Keys in DB, signed read URL on demand | NFR-SEC-4 |
| §10.8 | TanStack Query + generated hooks, no hand fetch | NFR-FE-1 |
| §10.8 | Errors handled by RFC 9457 code | NFR-UX-2 |
| §10.8 | Logical CSS | NFR-UX-4 |
| §10.8 | Global store only for UI state | NFR-FE-1 |
| §10.9 | Per-route matrix, nominal, validation error | NFR-TEST-1 |
| §10.9 | Unit tests: progression, score, certificate eligibility | NFR-TEST-2 |
| §10.9 | Responses checked against contract zod; factories; Testcontainers | NFR-TEST-3 |
| §10.10 | Minimal code, clear names, one-line why comments | NFR-CODE-1 |
| §10.10 | No secrets, .env.example | NFR-SEC-5 |
| §10.11 | Commit format | NFR-GIT-1 |

## 7. Edtech NFR review · APPROVED (E1–E10 merged into §3 as NFR-EDU-1…10)

Each item is classed **(a)** already covered by the brief, **(b)** cheap and in scope, proposed for Mehdi's approval (nothing added until approved), **(c)** out of scope, documented only.

| Area | (a) Already covered | (b) Cheap, proposed | (c) Out of scope, documented |
|---|---|---|---|
| **Assessment integrity** | Server scoring, answers never sent, attempt snapshot, Idempotency-Key, anti-skip on server | **E1** attempt stores `startedAt` / `submittedAt` (audit trail, 2 columns) | Proctoring, timed quizzes, question banks, option shuffling |
| **Certificate trust** | Job-issued code, public check page | **E2** high-entropy, non-sequential code; **E3** public page shows only name, course, date (no email) | Signed PDF, Open Badges / verifiable credentials, revocation |
| **Learner privacy (GDPR)** | Roles, drafts hidden, no secrets in repo | **E4** data minimisation: only name, email, role stored; no third-party trackers or analytics scripts; **E5** short-lived signed video URLs | Consent flows, data export / erasure, DPA, minors (COPPA / parental consent), retention purge jobs |
| **Accessibility (WCAG 2.1 AA)** | Logical CSS (RTL-ready), responsive | **E6** keyboard-operable player and quiz; focus moves into the quiz overlay and back; `aria-live` for score feedback; visible focus; AA contrast; labelled controls; `prefers-reduced-motion` | Captions / transcripts (needs a subtitle upload flow), audio description, full audit |
| **Low bandwidth & mobile** | Responsive, direct MinIO streaming (no API proxy) | **E7** `preload="metadata"` + poster, lazy cover images; progress sent with `keepalive` on pause/end and retried after a network drop (the server is already order-safe) | Adaptive bitrate / HLS (§7), offline downloads |
| **Analytics ethics** | Stats admin-only; learner sees only own data | **E8** stats computed from progress and attempts only, no extra behavioural tracking | Consent-based analytics, anonymised exports |
| **Account security** | Opaque httpOnly session, global guard | **E9** login rate limit in Valkey; cookie `SameSite=Lax`, `Secure` via env | SSO, 2FA (§7), password reset |
| **Cohort peaks / scale** | Video served by storage, not the API; side effects in jobs | **E10** progress write = one indexed upsert; indexes for every stats query | Read replicas, cached / materialised stats, CDN, autoscaling |

## 8. Proposed place in the deliverable

DESIGN.md is capped at one page by the brief, so put this in **README.md, section "Edtech considerations"** (about 15 lines):

1. **Learning integrity** – no skipping (server-credited time), server-only scoring, preserved attempt history.
2. **Trust** – verifiable certificates, minimal public data.
3. **Privacy by default** – data minimisation, no trackers, short-lived media URLs; what a production GDPR setup would add (consent, export, erasure, minors).
4. **Accessibility** – what was done (keyboard, focus, live feedback, contrast, RTL-ready CSS) and next steps (captions, transcripts, audit).
5. **Low bandwidth & mobile** – what was done; next step HLS adaptive streaming.
6. **Scale for cohort peaks** – what holds today, what comes next (cached stats, CDN, replicas).

## 9. Final review before lock (2026-12-08)

- **Brief fully covered:** every line of §1–§8 maps to an FR or NFR (§6.1); every line of §6, §9, §10 maps to an NFR (§6.3).
- **Nothing out of scope (§7):** checked against HLS, payment, mobile app, translations, real-time, forum, sign-up, 2FA. None is required. NFR-UX-4 is CSS only (no RTL mode), NFR-EDU-7 is retry only (no HLS), NFR-EDU-9 is a rate limit only (no 2FA or password reset), NFR-CONS-1 adds no real-time channel.
- **Additions kept minimal:** each NFR-EDU item is a column, a setting, an attribute or a small helper. No new screen, no new dependency, no new route. Only NFR-EDU-6 touches UI, inside screens that already exist.
- **Inferred items** are all flagged `[inferred]` with their reason.

**Status: FRs and NFRs LOCKED.** Changes now need Mehdi's explicit OK.
