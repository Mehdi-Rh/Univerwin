# 06b · API contract (route list for the TypeSpec) · LOCKED (2026-12-08)

**Conventions:** JSON camelCase; learner routes `/v1`, admin `/admin/v1`; every input validated by generated zod; errors `application/problem+json` `{type, title, status, detail, code, …extensions}`; lists `{ items, nextCursor }` with `limit` (default 20, max 100) and an opaque `cursor`; no offset.
**Access:** 🌐 public · 👤 any logged-in user · 🎓 learner · 🛠 admin. A learner calling an admin route gets 403, anonymous gets 401 (except 🌐). Admins don't use learner routes (403), which keeps the matrix simple.

## Auth and public
| Method | Route | Access | Notes |
|---|---|---|---|
| POST | `/v1/auth/login` | 🌐 | sets cookie; `invalid_credentials` 401, `too_many_login_attempts` 429 |
| POST | `/v1/auth/logout` | 👤 | deletes the Valkey session |
| GET | `/v1/me` | 👤 | id, name, email, role |
| GET | `/v1/certificates/{code}` | 🌐 | `{holderName, courseTitle, issuedAt}` only (EDU-3); `certificate_not_found` 404 |

## Learner
| Method | Route | Notes |
|---|---|---|
| GET | `/v1/courses` | catalogue, published only, paginated |
| GET | `/v1/courses/{courseId}` | outline (chapters, videos, quizzes), my progress %, next action, certificate code if any. Draft/deleted → `course_not_found` 404 |
| POST | `/v1/courses/{courseId}/enrollment` | idempotent (200 same body twice). Archived → `course_not_published` 409 |
| GET | `/v1/me/courses` | my courses with %, next action, `remainingVideos`, `remainingRequiredQuizzes`, `lastActivityAt`; paginated (amendment 2026-12-08, mockup chunk 2: "Il vous reste…" line) |
| GET | `/v1/videos/{videoId}/playback` | signed URL valid for max(15 min, 2 × duration) + expiry, `resumeAt`, `creditedSeconds`, quiz markers `{quizId, atSecond, submitted}`; `not_enrolled` 403 |
| POST | `/v1/videos/{videoId}/progress` | `{position (0 … duration), clientSeq}` → `{lastPosition, creditedSeconds, completed}`. Past an unanswered quiz: credit up to `atSecond` is saved, then `quiz_not_answered` 409 with `quizId`, `creditedSeconds` |
| GET | `/v1/quizzes/{quizId}` | questions + options **without correctness**, my best score; end-of-chapter quiz before the last video is done → `quiz_locked` 409 |
| POST | `/v1/quizzes/{quizId}/attempts` | header **`Idempotency-Key` (UUID) required**, scoped to user + route; `{startedAt, answers:[{questionId, optionIds}]}` → `{attemptId, score, passed, bestScore, questions:[{questionId, correct}]}`; answers must cover exactly the quiz's live questions with options of those questions, else `answers_mismatch` 422; `idempotency_key_reused` 409 if same key, different body; `request_in_progress` 409 |

## Admin · content
| Method | Route | Notes |
|---|---|---|
| GET | `/admin/v1/courses` | list + per-course stats (enrolled, active 7 d, completion rate, avg score); filter `status`; paginated. Response also has `summary` {learners, active7d, avgCompletion, avgScore} for the admin home (P-15, amendment approved 2026-12-08) |
| POST | `/admin/v1/courses` | `{title, description}` → draft |
| GET | `/admin/v1/courses/{courseId}` | full tree incl. video status and **options with `isCorrect`** (admin model) |
| PATCH | `/admin/v1/courses/{courseId}` | title, description, `coverKey` (must be this course's key and exist) |
| DELETE | `/admin/v1/courses/{courseId}` | soft delete |
| POST | `/admin/v1/courses/{courseId}/cover-upload` | presigned PUT `{uploadUrl, key, expiresAt}` |
| POST | `/admin/v1/courses/{courseId}/publish` | from draft or archived (A-04); `course_not_publishable` 409 with `blockers[]` (unready videos, empty course) |
| POST | `/admin/v1/courses/{courseId}/archive` | published → archived |
| POST | `/admin/v1/courses/{courseId}/chapters` | create (appended) |
| PUT | `/admin/v1/courses/{courseId}/chapter-order` | `{chapterIds}` full list; `order_mismatch` 422 if not the exact set |
| PATCH / DELETE | `/admin/v1/chapters/{chapterId}` | edit / soft delete |
| POST | `/admin/v1/chapters/{chapterId}/videos` | `{title}` → video `uploading` + `{uploadUrl, expiresAt}` |
| PUT | `/admin/v1/chapters/{chapterId}/video-order` | `{videoIds}`; ids from another chapter of the same course are moved here |
| PATCH / DELETE | `/admin/v1/videos/{videoId}` | edit title / soft delete |
| POST | `/admin/v1/videos/{videoId}/upload-url` | re-upload after `failed` only; else `video_not_replaceable` 409 |
| POST | `/admin/v1/videos/{videoId}/upload-complete` | → `processing`, enqueue probe (job id `probe:<videoId>`, so a double call is harmless); object missing → `upload_missing` 409 |
| GET | `/admin/v1/videos/{videoId}/preview` | signed read URL (for placing quizzes) |
| POST | `/admin/v1/chapters/{chapterId}/quizzes` | `{title, placement, videoId?, atSecond?, passScore, required}`; `video_not_ready` 409, `at_second_out_of_range` 422, `chapter_end_quiz_exists` 409 |
| PATCH / DELETE | `/admin/v1/quizzes/{quizId}` | same checks on edit |
| POST | `/admin/v1/quizzes/{quizId}/questions` | `{prompt, options:[{label, isCorrect}]}` (≥ 2 options, ≥ 1 correct) |
| PUT | `/admin/v1/quizzes/{quizId}/question-order` | `{questionIds}` |
| PATCH / DELETE | `/admin/v1/questions/{questionId}` | PATCH replaces prompt and options; past attempts untouched (snapshots) |

## Admin · statistics
| Method | Route | Notes |
|---|---|---|
| GET | `/admin/v1/courses/{courseId}/stats` | per chapter completion; per quiz pass rate + most-missed question; per video drop-off `[10 buckets]` |
| GET | `/admin/v1/courses/{courseId}/learners` | paginated; `sort=progress\|lastActivity\|name`, `order=asc\|desc`; progress %, last activity, best score per quiz |
| GET | `/admin/v1/courses/{courseId}/learners/{userId}` | videos (credited %, completed), attempts with given answers (from snapshots), most recent 100 |

**Bounded lists that aren't paginated** (R-API-04 "every list has a limit"): a course tree is capped at 50 chapters, 50 videos per chapter, 20 quizzes per chapter, 50 questions per quiz, 10 options per question, enforced on create (`limit_reached` 409). Stats arrays follow those caps.

## Error codes (stable)
`unauthenticated` 401 · `forbidden` 403 · `validation_failed` 422 (with `errors[]` from zod) · `invalid_credentials` 401 · `too_many_login_attempts` 429 · `course_not_found` / `chapter_not_found` / `video_not_found` / `quiz_not_found` / `question_not_found` / `learner_not_found` / `certificate_not_found` 404 · `not_enrolled` 403 · `course_not_published` 409 · `course_not_publishable` 409 · `quiz_not_answered` 409 · `quiz_locked` 409 · `video_not_ready` 409 · `video_not_replaceable` 409 · `chapter_end_quiz_exists` 409 · `at_second_out_of_range` 422 · `order_mismatch` 422 · `answers_mismatch` 422 · `upload_missing` 409 · `limit_reached` 409 · `idempotency_key_reused` 409 · `request_in_progress` 409 · `service_unavailable` 503 (Valkey down, CP stance)

## Contract shape (TypeSpec)
- Namespaces `Auth`, `Public`, `Learner`, `Admin`; one shared `Problem` model and `Page<T>`.
- **Separate models** `LearnerQuestion` (no correctness) and `AdminQuestion` (with `isCorrect`), so the generated learner types physically can't carry answers. A contract test checks every learner response schema has no `isCorrect`.
- Access is declared on each Nest handler (CASL permission or `@Public()`); the route test lists all handlers and fails if one has neither, or has no matrix entry (R-AU-02, R-TS-01).

**Totals:** 41 routes (4 auth/public, 8 learner, 29 admin) → 41 matrix tests, 41 nominal, 41 validation-error tests. Routes with no body get their validation test from a malformed path id or query (e.g. non-UUID id, `limit=0`) → `validation_failed` 422.

## Deep review (2026-12-08) · fixes applied above
1. **Video stops mid-playback when the signed URL expires.** Browsers keep fetching byte ranges while playing, so a 10-minute URL breaks a 20-minute video. URL now lives max(15 min, 2 × duration), and the player asks for a fresh one and resumes if a range request fails.
2. **Quiz answers weren't validated against the quiz.** An attempt could skip questions or send option ids from elsewhere. Now it must match the live question set exactly (`answers_mismatch`).
3. **Progress position wasn't bounded.** Now `0 … duration`; anything else is `validation_failed`.
4. **Double "upload complete"** would enqueue two probes. Deterministic job id makes it harmless; a missing object is reported (`upload_missing`).
5. **Re-publishing an archived course** (A-04) had no route; `publish` now accepts draft or archived.
6. **Idempotency-Key** format and scope were unspecified: UUID, scoped per user and route.

**Rules made explicit**
- **Check order:** existence and visibility first (404, so drafts and other people's data never leak), then role/enrolment (403), then body validation (422), then business state (409).
- An archived course is visible only to learners already enrolled; others get `course_not_found` (D-04).
- Every response that shows media returns a freshly signed URL (cover, video); storage keys are only exposed to admins.
- `DELETE` returns 204; deleting something already deleted is 404.
- `quiz_not_answered` is a 409 that still saves the credit up to the quiz second, and says so in its extensions (`creditedSeconds`). Chosen because the brief names this code; the player reacts by opening the quiz.

**Checked, no issue:** every locked FR maps to at least one route; every list is paginated or capped; answers never appear in a learner model; all 41 routes fit the permission matrix (🌐 / 👤 / 🎓 / 🛠).
