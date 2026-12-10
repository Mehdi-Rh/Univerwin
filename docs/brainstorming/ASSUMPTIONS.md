# Assumptions & decisions log

Gaps found in the brief, section by section. Two kinds:
- **A-xx fast decision**: decided now, reason given. Reversible later if the stakeholder says otherwise.
- **D-xx deeper decision**: points first meant for the recruiter, decided after analysis instead (no message sent).

None of these changes the locked scope; they define how locked requirements behave.

## Former stakeholder questions, now decided (2026-12-08)

Nothing is sent to the recruiter. Submission is settled by Mehdi: **private GitHub repo, recruiter invited, deadline Wed 2026-12-09 18:00 (Algiers)**. The six open points were analysed and decided; each is written so a reviewer can see the trade-off.

- **D-01 Active learners over 7 days** = enrolled learners of that course with at least one progress report or quiz attempt on it in the last 7 days.
  *Why:* these are the only learning signals we record. Logins or page views would need extra tracking, which NFR-EDU-8 rules out, and they measure presence, not learning. Rolling 7 days, not calendar week, so the number is stable whatever the day.
- **D-02 Completion rate** = enrolments with the course completed (FR-PRG-4) / all enrolments of the course.
  *Why:* the brief defines "formation terminée" precisely, so we reuse it. Dividing by enrolments (not by "started") is the honest funnel number and the one an edtech team reports; started-only would hide learners who never began.
- **D-03 Average quiz score** = mean, over all (learner, quiz) pairs of the course, of the learner's **best** score.
  *Why:* §4.4 says "le meilleur score compte". Averaging every attempt would punish retakes, which the brief encourages. Per pair, so one learner with 20 retakes doesn't weigh 20 times.
- **D-04 Archived course**: gone from the catalogue, no new enrolment; enrolled learners keep full access, can finish and get the certificate. Admin can re-publish.
  *Why:* archiving is the normal way to retire content without breaking promises to people mid-course. Cutting them off would contradict §3.6's spirit (deleting content must not erase learner progress). Draft remains the only state invisible to learners, as §3.1 says.
- **D-05 Video order**: free navigation between videos and chapters; anti-skip applies inside each video; the end-of-chapter quiz opens once the chapter's last video is completed (§4.5 "après la dernière vidéo").
  *Why:* the brief defines anti-skip only inside a video (§4.3, §5) and never asks for sequential locking. Completion still needs every video, so free order can't be used to cheat. Adding locks would be an unrequested feature.
- **D-06 Multi-answer scoring**: all-or-nothing per question; score = correct questions / questions × 100; passed if score ≥ pass %.
  *Why:* §2 says a question has "une ou plusieurs bonnes réponses", i.e. the answer is the set. Partial credit needs a weighting rule the brief doesn't give, and makes "juste ou fausse" per question (§4.6) ambiguous. All-or-nothing keeps the feedback binary, as the brief describes it.
- **D-07 Outbox bonus**: not planned in the critical path. Built only if all Must items are done and green; otherwise DESIGN.md explains the trade-off in one line (job enqueued after commit; idempotent jobs + a re-enqueue on read make a lost job recoverable).
  *Why:* the brief calls it a bonus; it's the first cut in our cut order. Idempotent jobs already make retries safe.

## Fast decisions

### Auth (§1, §10.5)
- **A-01** Login page with email + password; logout button. Passwords hashed with Node's built-in `scrypt` (no extra dependency). *Reason:* a session needs a login; seeded accounts only.
- **A-02** Not logged in → 401 `unauthenticated`; wrong role → 403 `forbidden`. Draft or deleted resource for a learner → 404. *Reason:* don't reveal that drafts exist (§3.1).
- **A-03** Session TTL 7 days, sliding. *Reason:* "durée de vie" required, value free.

### Model and admin content (§2, §3)
- **A-04** Course lifecycle: `draft → published → archived`, and `archived → published`. No return to draft once published. *Reason:* learners may already be enrolled.
- **A-05** A published course stays editable. A new video is hidden from learners and excluded from progress until `ready`. *Reason:* publish gate (§3.3) protects learners without freezing content.
- **A-06** Order kept as an integer `position` per parent, rewritten in one transaction on reorder. *Reason:* simplest correct approach at this size.
- **A-07** Several in-video quizzes per video allowed, at distinct seconds; at most one end-of-chapter quiz per chapter. *Reason:* §2 allows both kinds per chapter.
- **A-08** A question needs ≥ 2 options and ≥ 1 correct. *Reason:* otherwise it can't be answered.
- **A-09** Learners always see checkboxes, with no hint of how many answers are correct. *Reason:* the count would leak part of the answer (§4.6).
- **A-10** Upload: MP4 only, max 500 MB, content type checked on presign. Cover image: JPEG/PNG/WebP, max 5 MB, same presigned flow. `failed` video can be re-uploaded; a `ready` video's file can't be replaced (delete and recreate). *Reason:* replacing a file would break credited progress and quiz seconds.
- **A-11** Changing a quiz's pass score or `required` applies to eligibility from now on; past attempts keep their recorded pass/fail; issued certificates are never revoked. *Reason:* §3.5 protected history.
- **A-12** Attempt snapshot (jsonb) holds questions, options, correct flags, given answers, score, pass/fail, `startedAt`, `submittedAt`. *Reason:* §3.5, NFR-EDU-1.
- **A-13** Soft delete: deleting a parent hides its children (filtered by the parent's `deleted_at`, no cascade writes). Deleted items drop out of progress % and certificate eligibility; their progress and attempts stay. No restore screen. *Reason:* §3.6 keeps history; restore not asked.

### Statistics (§3)
- **A-14** Course progress % = (completed videos + passed required quizzes) / (videos + required quizzes), counting only live, ready items. Same formula for the learner and the admin.
- **A-15** Chapter completion = share of enrolled learners who completed every video and passed every required quiz of that chapter.
- **A-16** Quiz pass rate = learners who passed at least once / learners who attempted it.
- **A-17** Most-missed question = lowest share of correct answers across all attempts (from snapshots); ties broken by question order.
- **A-18** Drop-off per video = histogram of each learner's furthest credited position / duration, in 10 % buckets, among learners who started the video.
- **A-19** Last activity = latest progress report or quiz attempt. Learner list sortable by progress, last activity, name (default: last activity, newest first); keyset cursor on (sort key, id).
- **A-20** Stats computed by SQL queries at read time, no cache. *Reason:* small data; NFR-CONS-1 allows staleness but none needed yet.

### Learner (§4)
- **A-21** Catalogue sorted by publish date, newest first. A course's outline is visible before enrolling; playing a video or taking a quiz requires enrolment.
- **A-22** No unenrol. *Reason:* not asked.
- **A-23** Resume = last reported position (not the furthest one).
- **A-24** Once an in-video quiz is submitted once, the learner can play past it; retakes are available from the outline and when replaying. Best score = highest score; "passed" = any attempt passed.
- **A-25** After submitting: score, pass/fail, right/wrong per question. The correct options are never shown. *Reason:* §4.6, keeps retakes meaningful.
- **A-26** Certificate: one per (learner, course); HTML page (printable through the browser), no PDF. Code: 12 random base32 characters shown as `XXXX-XXXX-XXXX`. Public page shows name, course, issue date (NFR-EDU-3).
- **A-27** "My progress": per course, %, and the next action (next unfinished video or quiz).

### Progression engine (§5)
- **A-28** Each report carries `videoId`, `position`, `clientSeq`. Per (enrolment, video) the server keeps `last_position`, `credited_seconds` (also the seek limit), `last_seq`, `last_report_at`.
- **A-29** The player sends a report when playback starts; the first report only sets the baseline (credits nothing). *Reason:* gives the server a start time, so the first 15 s count on short videos.
- **A-30** Credit = min(max(0, position − credited_seconds), 2 × server-measured elapsed time since `last_report_at`), added to `credited_seconds`. *Reason:* §5, 2× speed allowance.
- **A-31** A report with `clientSeq ≤ last_seq` is ignored (200, current state returned). *Reason:* duplicates and out-of-order sends (§5).
- **A-32** A report past an unsubmitted in-video quiz's `atSecond` is capped at `atSecond` and answered with `quiz_not_answered`. *Reason:* FR-PRG-6.
- **A-33** Video completed when `credited_seconds ≥ 0.9 × duration`; completion is permanent.

### Design (§6)
- **A-34** UI in French. Drag-and-drop with `@dnd-kit` (small, keyboard-accessible). Stats bars in plain CSS, no chart library. *Reason:* "no heavy UI library" (§10.1), accessibility (NFR-EDU-6).

### Product (step 4)
- **P-01** One **course builder** page (chapters → videos → quizzes, tree with drag handles) instead of separate CRUD screens. Edits open in a side drawer with Save. *Why:* §6 "créer une formation complète rapidement et sans friction".
- **P-02** Upload progress via `XMLHttpRequest` upload events, wrapped in a TanStack `useMutation` in its own hook file (never in a screen); presigned URL from a generated hook. *Why:* `fetch` gives no upload progress, and the upload goes to MinIO, not our API, so R-FE-01 (generated hooks for API data) still holds. To mention in DECISIONS.md.
- **P-03** While a video is `processing`, its status is refetched every 2 s (TanStack `refetchInterval`), then stops. *Why:* no real-time channel (§7).
- **P-04** "Publier" shows the blockers (videos not ready, empty chapter) instead of an error after the click.
- **P-05** Delete asks for confirmation in our own dialog, saying learners' progress is kept. *Why:* §3.6, and no native `confirm()`.
- **P-06** In-video quiz placement: the admin scrubs the video preview and clicks "Ajouter un quiz ici"; `atSecond` prefilled, still editable.
- **P-07** Player: custom controls; the seek bar shows the reachable zone (up to the furthest point) and quiz markers; seeking beyond snaps back with a short message. Speeds 1×, 1.25×, 1.5×, 2× only. *Why:* the server credits at most 2× (§5), so faster speeds would look like lost progress.
- **P-08** Quiz overlay sits on the video on desktop and becomes a full-screen sheet on mobile. Feedback shows score, pass/fail, right/wrong per question, then "Continuer la vidéo" or "Réessayer".
- **P-09** One "next action" everywhere (course page, My progress): "Continuer : *video* à 3:24" or "Faire le quiz : *title*". *Why:* §6 "savoir à tout moment où il en est et quoi faire ensuite".
- **P-10** When the course is completed: "Certificat en préparation" refetched until the job issues it, then a link to the certificate.
- **P-11** One table maps RFC 9457 codes to French messages and actions (e.g. `quiz_not_answered` → reopen the quiz). Every screen has a loading skeleton, an empty state with a call to action, and an error state with retry.
- **P-12** After login, admins go to `/admin`, learners to `/`. Learner header: Catalogue, Mes formations. Admin: sidebar.
- **P-13** Once a video is validated (≥ 90 % credited), the player allows free seeking in it for revision. Anti-skip only matters until validation; credit is unchanged.
- **P-14** Learner home = "Mes formations" (resume card + in progress / finished). It is the brief's "Ma progression" (§4.7); no separate dashboard.
- **P-15** Admin home = course list with 4 global KPIs on top (total learners, active 7 d, average completion, average score). Approved by Mehdi 2026-12-08; needs a `summary` object on `GET /admin/v1/courses`.
