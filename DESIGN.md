# Design

One page: the tables, the anti-skip rules, and how each statistic is computed.

## Tables

```mermaid
erDiagram
  users ||--o{ enrollments : "enrols in"
  courses ||--o{ enrollments : ""
  courses ||--o{ chapters : ""
  chapters ||--o{ videos : ""
  chapters ||--o{ quizzes : ""
  videos |o--o{ quizzes : "in-video quiz at atSecond"
  quizzes ||--o{ questions : ""
  questions ||--o{ options : ""
  enrollments ||--o{ video_progress : "one row per video"
  enrollments ||--o{ quiz_attempts : "every attempt kept"
  enrollments ||--o| certificates : "at most one"
```

Constraints a reviewer may look for:
- **UUIDv7** primary keys everywhere; every foreign key has an index; status columns are `text` + `CHECK`, never Postgres enums.
- **Soft delete** (`deleted_at`) on courses, chapters, videos, quizzes, questions and options. Deleting hides the children; it never deletes progress or attempts. Deleted items simply stop counting in progress and eligibility.
- **Positions** are unique per parent among live rows only (partial unique indexes `WHERE deleted_at IS NULL`), so reorder and delete never clash.
- **Quizzes:** at most one end-of-chapter quiz per chapter, and in-video quizzes at distinct seconds of a video (partial unique indexes). An in-video quiz's video must belong to the same chapter (composite foreign key `(video_id, chapter_id)`).
- **Attempt history:** each `quiz_attempts` row stores a `snapshot` (jsonb) of the questions, options, correct flags and the learner's answers. Editing or deleting a question later never changes a past attempt.
- **One enrolment** per (learner, course), **one certificate** per enrolment, certificate codes unique and checked as 12 base32 characters.

All columns and constraints: [Tables in detail](docs/annex/design-details.md#tables).

## Anti-skip rules

The browser only reports its position; the server decides what counts ([`progression.ts`](apps/api/src/modules/learning/progression.ts)).
- Each report carries `position` and `clientSeq`. The first report only sets a baseline.
- **Credit = min(position − already credited, 2 × server-measured time since the last report)**, never negative. So seeking ahead, or a fake request with a big jump, gains at most 2× real time.
- A report with `clientSeq ≤` the last one is a duplicate or arrived late: it is ignored, and the current state is returned.
- A report past an unanswered in-video quiz is cut at the quiz's second and answered with `quiz_not_answered`.
- A video is **completed** once the credit reaches **90 %** of its duration; completion is permanent. After that, the learner may seek freely to revise.
- Concurrent reports for the same video are serialised by a row lock (`SELECT … FOR UPDATE`).
- **CP at the core, AP at the edges:** progress, attempts and certificates are strict (one transaction, one row lock); if the session store is down, requests are refused. Statistics and catalogues may be slightly stale.
- **No outbox:** a job is queued after the commit; jobs are safe to run twice, and a certificate that is missing is queued again on read.

Step by step, with an example: [Anti-skip in detail](docs/annex/design-details.md#anti-skip-rules).

## Statistics

Computed by SQL at read time ([`stats/`](apps/api/src/modules/stats)), only from `video_progress` and `quiz_attempts`, counting only live, ready content. Shares are whole percents, rounded to the nearest, and empty when nobody counts yet.
- **Course progress %** = (completed videos + passed required quizzes) / (videos + required quizzes), rounded down. The same formula for the learner and the admin.
- **Enrolled** = enrolments of the course.
- **Active (7 days)** = enrolled learners with a progress report or a quiz attempt on the course in the last 7 days.
- **Completion rate** = enrolments at 100 % / all enrolments.
- **Average quiz score** = mean of each learner's **best** score per quiz.
- **Chapter completion** = share of enrolled learners who completed every video and passed every required quiz of the chapter.
- **Quiz pass rate** = learners who passed at least once / learners who attempted it.
- **Most-missed question** = lowest share of correct answers over all attempts (from the snapshots); ties go to the first question.
- **Drop-off per video** = each learner's furthest credited point / duration, in 10 % buckets, among learners who started the video.

Rounding and edge cases: [Statistics in detail](docs/annex/design-details.md#statistics).
