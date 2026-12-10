# Design: details

Annex of [DESIGN.md](../../DESIGN.md). The source of truth is the SQL in `db/migrations/` (4 files) and the rule files named below.

## Tables

Every table has `id uuid` (UUIDv7, made by the app) and `created_at` / `updated_at` with one shared trigger, except `quiz_attempts`, which is insert-only and has no `updated_at`. Text columns have a length CHECK.

| Table | Columns | Main constraints |
|---|---|---|
| `users` | email, name, role, password_hash | role is `admin` or `learner`; email unique (case-insensitive) |
| `courses` | title, description, cover_key, status, published_at, deleted_at | status is `draft`, `published` or `archived`; a non-draft course has a `published_at`; catalogue index on `(published_at DESC, id)` for live published courses |
| `chapters` | course_id, title, position, deleted_at | position unique per course among live rows |
| `videos` | chapter_id, title, position, status, storage_key, duration_seconds, size_bytes, failure_reason, deleted_at | status is `uploading`, `processing`, `ready` or `failed`; a `ready` video has a key and a duration > 0; position unique per chapter among live rows |
| `quizzes` | chapter_id, title, placement, video_id, at_second, pass_score, required, deleted_at | placement is `in_video` (needs video and second) or `chapter_end` (has neither); pass score 0–100; one live end quiz per chapter; one live quiz per (video, second); composite foreign key keeps the video in the same chapter and follows it if it moves |
| `questions` | quiz_id, prompt, position, deleted_at | position unique per quiz among live rows |
| `options` | question_id, label, is_correct, position, deleted_at | position unique per question among live rows; "at least 2 options and 1 right answer" is checked in the service |
| `enrollments` | user_id, course_id, completed_at, last_activity_at | **one per (user, course)**; index `(course_id, last_activity_at DESC)` for "active 7 days" and the learners list |
| `video_progress` | enrollment_id, video_id, last_position, credited_seconds, last_seq, last_report_at, completed_at | **one per (enrolment, video)**; positions ≥ 0; index on `video_id` for drop-off |
| `quiz_attempts` | enrollment_id, quiz_id, score, passed, snapshot (jsonb), started_at, submitted_at | score 0–100; `submitted_at ≥ started_at`; index `(enrollment_id, quiz_id, score DESC)` for the best score |
| `certificates` | enrollment_id, code, issued_at | **one per enrolment**; code unique and 12 characters from `A–Z` and `2–7` (base32) |

**Soft delete.** Content tables (courses, chapters, videos, quizzes, questions, options) have `deleted_at`. Learning tables are never deleted. Every reader uses shared filters that hide an item when it or a parent is deleted (`apps/api/src/shared/live/`). Foreign keys keep the default `ON DELETE RESTRICT` as a safety net: nothing is ever hard-deleted.

**Reorder.** Positions are rewritten in one transaction in two passes (first to negative numbers, then to the final ones), so the unique index never sees a duplicate.

**Numbers.** Durations and positions are `numeric(10,3)` seconds: no rounding drift in the 90 % rule.

**Snapshot** (one per attempt, written once):

```json
{
  "quizTitle": "…", "passScore": 70, "required": true,
  "questions": [
    { "questionId": "…", "prompt": "…",
      "options": [ { "optionId": "…", "label": "…", "isCorrect": true } ],
      "selectedOptionIds": ["…"], "correct": false }
  ]
}
```

The snapshot holds the right answers for admin views and stats. Learner responses never include them.

## Anti-skip rules

Rule file: `apps/api/src/modules/learning/progression.ts` (pure function `applyReport`). Route: `POST /v1/videos/{videoId}/progress`.

**Per (enrolment, video) the server keeps:** `last_position` (resume point), `credited_seconds` (credited time and also the seek limit), `last_seq`, `last_report_at`, `completed_at`.

**One report, step by step:**
1. Lock the row (`SELECT … FOR UPDATE`). No row yet → this report is the baseline: save the position and time, credit nothing.
2. `clientSeq ≤ last_seq` → ignore; answer 200 with the current state.
3. An in-video quiz before the position is not submitted → cap the position at the quiz second and answer 409 `quiz_not_answered`.
4. Credit = min(max(0, position − credited_seconds), 2 × server seconds since `last_report_at`).
5. `credited_seconds ≥ 0.9 × duration` → the video is completed, for good.
6. Update `enrollments.last_activity_at`. If the video just completed, run the certificate check.

**Example.** Credited 30 s. 15 s later the browser claims position 630 s. Credit grows by min(600, 30) = 30 s, to 60 s.

**Accepted by the brief's rule:** after a 5-minute pause, a 10-minute jump can credit up to 10 minutes (2 × 5 min). The player still cannot seek past the credited point, so this matters only for someone calling the API by hand, and it is bounded.

## Statistics

Rule files: `apps/api/src/modules/stats/` (SQL) and `apps/api/src/modules/learning/progression.ts` (`courseProgress`, shared with the learner page).

| Statistic | Exact rule |
|---|---|
| Course progress % | (completed videos + passed required quizzes) / (videos + required quizzes), counting only live videos that are `ready`; **rounded down** |
| Completed | Live progress is 100 % (the same rule as the learner page and the certificate), not `enrollments.completed_at` |
| Active (7 days) | `enrollments.last_activity_at` within the last 7 days |
| Completion rate | Completed enrolments / all enrolments of the course |
| Average quiz score | Mean over (learner, quiz) pairs of the best score |
| Chapter completion | Share of enrolled learners who completed every video and passed every required quiz of the chapter |
| Quiz pass rate | Learners with at least one passed attempt / learners with an attempt; includes optional quizzes |
| Most-missed question | Lowest share of right answers over all attempts, from the snapshots; ties go to the first question |
| Drop-off | For each learner who started the video: furthest credited point / duration, put in one of ten 10 % buckets; 100 % goes in the last bucket |
| Admin home: average completion | Mean progress % of every enrolment of every live course |

Shares are whole percents, rounded to the nearest (2/3 → 67 %). Progress % is rounded down. A share is empty when nobody counts yet. Attempts on deleted quizzes still appear in the learner detail, with the title from the snapshot.
