import "@typespec/http";
import "@typespec/openapi";

using Http;

namespace Univerwin;

@format("uuid")
scalar Uuid extends string;

/** Seconds of video, with millisecond precision (numeric(10,3) in the database). */
@minValue(0)
scalar Seconds extends float64;

@minValue(0)
@maxValue(100)
scalar Percent extends int32;

@minLength(1)
@maxLength(200)
scalar Title extends string;

union Role {
  "admin",
  "learner",
}

union CourseStatus {
  "draft",
  "published",
  "archived",
}

union VideoStatus {
  "uploading",
  "processing",
  "ready",
  "failed",
}

union QuizPlacement {
  "in_video",
  "chapter_end",
}

/** Stable problem codes (06b). The web maps each one to a message. */
union ErrorCode {
  "unauthenticated",
  "forbidden",
  "validation_failed",
  "invalid_credentials",
  "too_many_login_attempts",
  "course_not_found",
  "chapter_not_found",
  "video_not_found",
  "quiz_not_found",
  "question_not_found",
  "learner_not_found",
  "certificate_not_found",
  "not_enrolled",
  "course_not_published",
  "course_not_publishable",
  "quiz_not_answered",
  "quiz_locked",
  "video_not_ready",
  "video_not_replaceable",
  "chapter_end_quiz_exists",
  "at_second_out_of_range",
  "order_mismatch",
  "answers_mismatch",
  "upload_missing",
  "limit_reached",
  "idempotency_key_reused",
  "request_in_progress",
  "service_unavailable",
}

model ValidationIssue {
  /** Dotted path of the invalid field, e.g. `body.answers.0.questionId`. */
  path: string;

  message: string;
}

model PublishBlocker {
  reason: "video_not_ready" | "course_empty" | "chapter_empty";
  chapterId?: Uuid;
  videoId?: Uuid;
}

/** RFC 9457 problem details with a stable `code` and the extensions some codes carry. */
model Problem {
  type: string;
  title: string;
  status: int32;
  detail?: string;
  instance?: string;
  code: ErrorCode;

  /** `validation_failed` */
  @maxItems(100)
  errors?: ValidationIssue[];

  /** `course_not_publishable`: every unready video (50 × 50), every empty chapter (50), empty course. */
  @maxItems(2551)
  blockers?: PublishBlocker[];

  /** `quiz_not_answered`: the quiz to answer first. */
  quizId?: Uuid;

  /** `quiz_not_answered`: credit saved up to the quiz second. */
  creditedSeconds?: Seconds;
}

@error
model ProblemResponse<Status> {
  @statusCode statusCode: Status;
  @header contentType: "application/problem+json";
  @body problem: Problem;
}

alias Unauthenticated = ProblemResponse<401>;
alias Forbidden = ProblemResponse<403>;
alias NotFound = ProblemResponse<404>;
alias Conflict = ProblemResponse<409>;
alias Unprocessable = ProblemResponse<422>;
alias TooManyRequests = ProblemResponse<429>;
alias ServiceUnavailable = ProblemResponse<503>;

/** Errors any logged-in route can return: no session, wrong role, Valkey down. */
alias SessionErrors = Unauthenticated | Forbidden | ServiceUnavailable;

model Created<T> {
  @statusCode statusCode: 201;
  @body body: T;
}

model PageQuery {
  @query
  @minValue(1)
  @maxValue(100)
  limit?: int32 = 20;

  /** Opaque keyset cursor from the previous page's `nextCursor`. */
  @query
  @maxLength(500)
  cursor?: string;
}

model Page<T> {
  @maxItems(100)
  items: T[];

  nextCursor: string | null;
}

/** A presigned PUT straight to storage; the file never goes through the API. */
model UploadTarget {
  uploadUrl: url;
  expiresAt: utcDateTime;
}

/** A short-lived signed read URL. */
model SignedMedia {
  url: url;
  expiresAt: utcDateTime;
}
