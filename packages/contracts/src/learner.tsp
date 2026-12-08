import "@typespec/http";
import "@typespec/openapi";
import "./common.tsp";

using Http;
using OpenAPI;

/** Learner routes: an admin calling them gets 403 (06b). */
namespace Univerwin.Learner;

model ContinueVideo {
  kind: "video";
  chapterId: Uuid;
  videoId: Uuid;
  title: string;
  resumeAt: Seconds;
}

model TakeQuiz {
  kind: "quiz";
  chapterId: Uuid;
  quizId: Uuid;
  title: string;
}

/** The one thing to do next (P-09); null once everything is done. */
alias NextAction = ContinueVideo | TakeQuiz;

model CatalogueCourse {
  id: Uuid;
  title: string;
  description: string;
  coverUrl: url | null;
  publishedAt: utcDateTime;
  chapterCount: int32;
  videoCount: int32;
  totalDurationSeconds: Seconds;
  enrolled: boolean;

  /** Null when not enrolled. */
  progressPercent: Percent | null;
}

model OutlineVideo {
  id: Uuid;
  title: string;
  durationSeconds: Seconds;
  lastPosition: Seconds;
  creditedSeconds: Seconds;
  completed: boolean;
}

model OutlineQuiz {
  id: Uuid;
  title: string;
  placement: QuizPlacement;
  videoId: Uuid | null;
  atSecond: int32 | null;
  required: boolean;
  passScore: Percent;

  /** Null until the first attempt. */
  bestScore: Percent | null;

  passed: boolean;

  /** End-of-chapter quiz whose chapter still has an unfinished video. */
  locked: boolean;
}

model OutlineChapter {
  id: Uuid;
  title: string;

  @maxItems(50)
  videos: OutlineVideo[];

  @maxItems(20)
  quizzes: OutlineQuiz[];
}

/** Progress fields are zeros and empty when the learner is not enrolled. */
model CourseOutline {
  id: Uuid;
  title: string;
  description: string;
  coverUrl: url | null;
  status: "published" | "archived";
  enrolled: boolean;
  progressPercent: Percent;
  nextAction: NextAction | null;
  remainingVideos: int32;
  remainingRequiredQuizzes: int32;
  completed: boolean;

  /** Null while the certificate is not issued yet (or the course not completed). */
  certificateCode: string | null;

  @maxItems(50)
  chapters: OutlineChapter[];
}

model Enrollment {
  courseId: Uuid;
  enrolledAt: utcDateTime;
}

model MyCourse {
  id: Uuid;
  title: string;
  coverUrl: url | null;
  status: "published" | "archived";
  chapterCount: int32;
  totalDurationSeconds: Seconds;
  progressPercent: Percent;
  nextAction: NextAction | null;
  remainingVideos: int32;
  remainingRequiredQuizzes: int32;
  lastActivityAt: utcDateTime;
  completed: boolean;
  certificateCode: string | null;
}

model QuizMarker {
  quizId: Uuid;
  atSecond: int32;
  submitted: boolean;
}

model Playback {
  videoId: Uuid;

  /** Signed read URL, valid max(15 min, 2 × duration). */
  url: url;

  expiresAt: utcDateTime;
  durationSeconds: Seconds;
  resumeAt: Seconds;
  creditedSeconds: Seconds;
  completed: boolean;

  @maxItems(20)
  quizMarkers: QuizMarker[];
}

model ProgressReport {
  /** Between 0 and the video duration (checked by the server). */
  position: Seconds;

  /** The client's millisecond clock: orders reports, never used for credit. */
  @minValue(0)
  clientSeq: integer;
}

model ProgressState {
  lastPosition: Seconds;
  creditedSeconds: Seconds;
  completed: boolean;
}

/** No correctness here: learners never receive answers (R-AU-05). */
model Option {
  id: Uuid;
  label: string;
}

/** No correctness here: learners never receive answers (R-AU-05). */
model Question {
  id: Uuid;
  prompt: string;

  @minItems(2)
  @maxItems(10)
  options: Option[];
}

model Quiz {
  id: Uuid;
  title: string;
  placement: QuizPlacement;
  videoId: Uuid | null;
  atSecond: int32 | null;
  required: boolean;
  passScore: Percent;
  bestScore: Percent | null;
  passed: boolean;

  @maxItems(50)
  questions: Question[];
}

model Answer {
  questionId: Uuid;

  @minItems(1)
  @maxItems(10)
  optionIds: Uuid[];
}

model AttemptRequest {
  /** When the quiz was opened; clamped by the server, audit only (EDU-1). */
  startedAt: utcDateTime;

  @minItems(1)
  @maxItems(50)
  answers: Answer[];
}

model QuestionResult {
  questionId: Uuid;
  correct: boolean;
}

/** Score and right/wrong per question; never the correct options. */
model AttemptResult {
  attemptId: Uuid;
  score: Percent;
  passed: boolean;
  bestScore: Percent;

  @maxItems(50)
  questions: QuestionResult[];
}

/** Published courses, newest first. */
@route("/v1/courses")
@get
@extension("x-problem-codes", #["unauthenticated", "forbidden", "validation_failed", "service_unavailable"])
op listCatalogue(...PageQuery): Page<CatalogueCourse> | SessionErrors | Unprocessable;

@route("/v1/courses/{courseId}")
@get
@extension("x-problem-codes", #["unauthenticated", "forbidden", "course_not_found", "validation_failed", "service_unavailable"])
op getCourse(@path courseId: Uuid): CourseOutline | SessionErrors | NotFound | Unprocessable;

/** Idempotent: enrolling twice returns the same body. */
@route("/v1/courses/{courseId}/enrollment")
@post
@extension("x-problem-codes", #["unauthenticated", "forbidden", "course_not_found", "validation_failed", "course_not_published", "service_unavailable"])
op enroll(@path courseId: Uuid): Enrollment | SessionErrors | NotFound | Unprocessable | Conflict;

/** My courses, most recent activity first. */
@route("/v1/me/courses")
@get
@extension("x-problem-codes", #["unauthenticated", "forbidden", "validation_failed", "service_unavailable"])
op listMyCourses(...PageQuery): Page<MyCourse> | SessionErrors | Unprocessable;

@route("/v1/videos/{videoId}/playback")
@get
@extension("x-problem-codes", #["unauthenticated", "forbidden", "video_not_found", "not_enrolled", "validation_failed", "service_unavailable"])
op getPlayback(@path videoId: Uuid): Playback | SessionErrors | NotFound | Unprocessable;

/** Past an unanswered quiz, credit up to its second is saved, then `quiz_not_answered`. */
@route("/v1/videos/{videoId}/progress")
@post
@extension("x-problem-codes", #["unauthenticated", "forbidden", "video_not_found", "not_enrolled", "validation_failed", "quiz_not_answered", "service_unavailable"])
op reportProgress(
  @path videoId: Uuid,
  @body body: ProgressReport,
): ProgressState | SessionErrors | NotFound | Unprocessable | Conflict;

@route("/v1/quizzes/{quizId}")
@get
@extension("x-problem-codes", #["unauthenticated", "forbidden", "quiz_not_found", "not_enrolled", "validation_failed", "quiz_locked", "service_unavailable"])
op getQuiz(@path quizId: Uuid): Quiz | SessionErrors | NotFound | Unprocessable | Conflict;

/** Answers must cover exactly the quiz's live questions. A double click creates one attempt. */
@route("/v1/quizzes/{quizId}/attempts")
@post
@extension("x-problem-codes", #["unauthenticated", "forbidden", "quiz_not_found", "not_enrolled", "validation_failed", "answers_mismatch", "quiz_locked", "idempotency_key_reused", "request_in_progress", "service_unavailable"])
op submitAttempt(
  @path quizId: Uuid,

  /** Scoped to the user and the route. */
  @header("Idempotency-Key") idempotencyKey: Uuid,

  @body body: AttemptRequest,
): Created<AttemptResult> | SessionErrors | NotFound | Unprocessable | Conflict;
