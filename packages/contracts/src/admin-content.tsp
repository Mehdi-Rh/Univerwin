import "@typespec/http";
import "@typespec/openapi";
import "./common.tsp";

using Http;
using OpenAPI;

/** Admin routes: a learner calling them gets 403 (06b). */
namespace Univerwin.Admin;

@minLength(1)
@maxLength(5000)
scalar Description extends string;

@minValue(0)
@maxValue(100)
scalar PassScore extends int32;

/** Admin model: carries the correct answer. Never used by a learner route. */
model Option {
  id: Uuid;
  label: string;
  isCorrect: boolean;
}

/** Admin model: carries the correct answers. Never used by a learner route. */
model Question {
  id: Uuid;
  prompt: string;

  @maxItems(10)
  options: Option[];
}

model Quiz {
  id: Uuid;
  chapterId: Uuid;
  title: string;
  placement: QuizPlacement;
  videoId: Uuid | null;
  atSecond: int32 | null;
  passScore: PassScore;
  required: boolean;

  @maxItems(50)
  questions: Question[];
}

model Video {
  id: Uuid;
  chapterId: Uuid;
  title: string;
  status: VideoStatus;
  durationSeconds: Seconds | null;
  sizeBytes: integer | null;
  failureReason: string | null;
}

model Chapter {
  id: Uuid;
  title: string;

  @maxItems(50)
  videos: Video[];

  @maxItems(20)
  quizzes: Quiz[];
}

/** The full builder tree, in display order. */
model Course {
  id: Uuid;
  title: string;
  description: string;
  status: CourseStatus;
  coverKey: string | null;
  coverUrl: url | null;
  publishedAt: utcDateTime | null;
  createdAt: utcDateTime;
  updatedAt: utcDateTime;

  @maxItems(50)
  chapters: Chapter[];
}

model CreateCourseRequest {
  title: Title;
  description: Description;
}

model UpdateCourseRequest {
  title?: Title;
  description?: Description;

  /** A key from this course's cover upload; the object must exist. */
  @minLength(1)
  @maxLength(500)
  coverKey?: string;
}

model CoverUploadRequest {
  contentType: "image/jpeg" | "image/png" | "image/webp";
}

model CoverUpload {
  ...UploadTarget;
  key: string;
}

model TitleRequest {
  title: Title;
}

model ChapterOrder {
  @minItems(1)
  @maxItems(50)
  chapterIds: Uuid[];
}

model VideoOrder {
  /** Ids from another chapter of the same course are moved here. */
  @minItems(1)
  @maxItems(50)
  videoIds: Uuid[];
}

model QuestionOrder {
  @minItems(1)
  @maxItems(50)
  questionIds: Uuid[];
}

model CreatedVideo {
  video: Video;
  ...UploadTarget;
}

model CreateQuizRequest {
  title: Title;
  placement: QuizPlacement;

  /** Required for `in_video`, absent for `chapter_end`. */
  videoId?: Uuid;

  /** Required for `in_video`: below the video duration. */
  @minValue(0)
  atSecond?: int32;

  passScore: PassScore;
  required: boolean;
}

model UpdateQuizRequest {
  title?: Title;
  placement?: QuizPlacement;
  videoId?: Uuid;

  @minValue(0)
  atSecond?: int32;

  passScore?: PassScore;
  required?: boolean;
}

model OptionInput {
  @minLength(1)
  @maxLength(500)
  label: string;

  isCorrect: boolean;
}

/** At least one option must be correct (checked by the server). */
model QuestionInput {
  @minLength(1)
  @maxLength(1000)
  prompt: string;

  @minItems(2)
  @maxItems(10)
  options: OptionInput[];
}

// ---- Courses

@route("/admin/v1/courses")
@post
@extension("x-problem-codes", #["unauthenticated", "forbidden", "validation_failed", "service_unavailable"])
op createCourse(@body body: CreateCourseRequest): Created<Course> | SessionErrors | Unprocessable;

@route("/admin/v1/courses/{courseId}")
@get
@extension("x-problem-codes", #["unauthenticated", "forbidden", "course_not_found", "validation_failed", "service_unavailable"])
op getCourse(@path courseId: Uuid): Course | SessionErrors | NotFound | Unprocessable;

@route("/admin/v1/courses/{courseId}")
@patch(#{ implicitOptionality: false })
@extension("x-problem-codes", #["unauthenticated", "forbidden", "course_not_found", "validation_failed", "upload_missing", "service_unavailable"])
op updateCourse(
  @path courseId: Uuid,
  @body body: UpdateCourseRequest,
): Course | SessionErrors | NotFound | Unprocessable | Conflict;

/** Soft delete: learners' progress and attempts are kept. */
@route("/admin/v1/courses/{courseId}")
@delete
@extension("x-problem-codes", #["unauthenticated", "forbidden", "course_not_found", "validation_failed", "service_unavailable"])
op deleteCourse(@path courseId: Uuid): NoContentResponse | SessionErrors | NotFound | Unprocessable;

@route("/admin/v1/courses/{courseId}/cover-upload")
@post
@extension("x-problem-codes", #["unauthenticated", "forbidden", "course_not_found", "validation_failed", "service_unavailable"])
op createCoverUpload(
  @path courseId: Uuid,
  @body body: CoverUploadRequest,
): CoverUpload | SessionErrors | NotFound | Unprocessable;

/** From draft or archived; refused with `blockers` while something is not ready. */
@route("/admin/v1/courses/{courseId}/publish")
@post
@extension("x-problem-codes", #["unauthenticated", "forbidden", "course_not_found", "validation_failed", "course_not_publishable", "service_unavailable"])
op publishCourse(@path courseId: Uuid): Course | SessionErrors | NotFound | Unprocessable | Conflict;

/** Published → archived. */
@route("/admin/v1/courses/{courseId}/archive")
@post
@extension("x-problem-codes", #["unauthenticated", "forbidden", "course_not_found", "validation_failed", "course_not_published", "service_unavailable"])
op archiveCourse(@path courseId: Uuid): Course | SessionErrors | NotFound | Unprocessable | Conflict;

// ---- Chapters

/** Appended after the last chapter. */
@route("/admin/v1/courses/{courseId}/chapters")
@post
@extension("x-problem-codes", #["unauthenticated", "forbidden", "course_not_found", "validation_failed", "limit_reached", "service_unavailable"])
op createChapter(
  @path courseId: Uuid,
  @body body: TitleRequest,
): Created<Chapter> | SessionErrors | NotFound | Unprocessable | Conflict;

/** The full list of the course's chapter ids, in the new order. */
@route("/admin/v1/courses/{courseId}/chapter-order")
@put
@extension("x-problem-codes", #["unauthenticated", "forbidden", "course_not_found", "validation_failed", "order_mismatch", "service_unavailable"])
op reorderChapters(
  @path courseId: Uuid,
  @body body: ChapterOrder,
): NoContentResponse | SessionErrors | NotFound | Unprocessable;

@route("/admin/v1/chapters/{chapterId}")
@patch(#{ implicitOptionality: false })
@extension("x-problem-codes", #["unauthenticated", "forbidden", "chapter_not_found", "validation_failed", "service_unavailable"])
op updateChapter(
  @path chapterId: Uuid,
  @body body: TitleRequest,
): Chapter | SessionErrors | NotFound | Unprocessable;

@route("/admin/v1/chapters/{chapterId}")
@delete
@extension("x-problem-codes", #["unauthenticated", "forbidden", "chapter_not_found", "validation_failed", "service_unavailable"])
op deleteChapter(@path chapterId: Uuid): NoContentResponse | SessionErrors | NotFound | Unprocessable;

// ---- Videos

/** Creates the video as `uploading` and returns where to PUT the MP4. */
@route("/admin/v1/chapters/{chapterId}/videos")
@post
@extension("x-problem-codes", #["unauthenticated", "forbidden", "chapter_not_found", "validation_failed", "limit_reached", "service_unavailable"])
op createVideo(
  @path chapterId: Uuid,
  @body body: TitleRequest,
): Created<CreatedVideo> | SessionErrors | NotFound | Unprocessable | Conflict;

@route("/admin/v1/chapters/{chapterId}/video-order")
@put
@extension("x-problem-codes", #["unauthenticated", "forbidden", "chapter_not_found", "validation_failed", "order_mismatch", "limit_reached", "service_unavailable"])
op reorderVideos(
  @path chapterId: Uuid,
  @body body: VideoOrder,
): NoContentResponse | SessionErrors | NotFound | Unprocessable | Conflict;

@route("/admin/v1/videos/{videoId}")
@patch(#{ implicitOptionality: false })
@extension("x-problem-codes", #["unauthenticated", "forbidden", "video_not_found", "validation_failed", "service_unavailable"])
op updateVideo(
  @path videoId: Uuid,
  @body body: TitleRequest,
): Video | SessionErrors | NotFound | Unprocessable;

@route("/admin/v1/videos/{videoId}")
@delete
@extension("x-problem-codes", #["unauthenticated", "forbidden", "video_not_found", "validation_failed", "service_unavailable"])
op deleteVideo(@path videoId: Uuid): NoContentResponse | SessionErrors | NotFound | Unprocessable;

/** Re-upload, only after `failed` or an interrupted upload (`uploading`); never for `processing` or `ready`. */
@route("/admin/v1/videos/{videoId}/upload-url")
@post
@extension("x-problem-codes", #["unauthenticated", "forbidden", "video_not_found", "validation_failed", "video_not_replaceable", "service_unavailable"])
op createVideoUpload(@path videoId: Uuid): UploadTarget | SessionErrors | NotFound | Unprocessable | Conflict;

/** Moves the video to `processing` and enqueues the probe; calling twice is harmless. */
@route("/admin/v1/videos/{videoId}/upload-complete")
@post
@extension("x-problem-codes", #["unauthenticated", "forbidden", "video_not_found", "validation_failed", "upload_missing", "service_unavailable"])
op completeVideoUpload(@path videoId: Uuid): Video | SessionErrors | NotFound | Unprocessable | Conflict;

/** Signed read URL to place quizzes on the video. */
@route("/admin/v1/videos/{videoId}/preview")
@get
@extension("x-problem-codes", #["unauthenticated", "forbidden", "video_not_found", "validation_failed", "video_not_ready", "service_unavailable"])
op getVideoPreview(@path videoId: Uuid): SignedMedia | SessionErrors | NotFound | Unprocessable | Conflict;

// ---- Quizzes and questions

@route("/admin/v1/chapters/{chapterId}/quizzes")
@post
@extension("x-problem-codes", #["unauthenticated", "forbidden", "chapter_not_found", "video_not_found", "validation_failed", "at_second_out_of_range", "video_not_ready", "chapter_end_quiz_exists", "limit_reached", "service_unavailable"])
op createQuiz(
  @path chapterId: Uuid,
  @body body: CreateQuizRequest,
): Created<Quiz> | SessionErrors | NotFound | Unprocessable | Conflict;

@route("/admin/v1/quizzes/{quizId}")
@patch(#{ implicitOptionality: false })
@extension("x-problem-codes", #["unauthenticated", "forbidden", "quiz_not_found", "video_not_found", "validation_failed", "at_second_out_of_range", "video_not_ready", "chapter_end_quiz_exists", "service_unavailable"])
op updateQuiz(
  @path quizId: Uuid,
  @body body: UpdateQuizRequest,
): Quiz | SessionErrors | NotFound | Unprocessable | Conflict;

@route("/admin/v1/quizzes/{quizId}")
@delete
@extension("x-problem-codes", #["unauthenticated", "forbidden", "quiz_not_found", "validation_failed", "service_unavailable"])
op deleteQuiz(@path quizId: Uuid): NoContentResponse | SessionErrors | NotFound | Unprocessable;

@route("/admin/v1/quizzes/{quizId}/questions")
@post
@extension("x-problem-codes", #["unauthenticated", "forbidden", "quiz_not_found", "validation_failed", "limit_reached", "service_unavailable"])
op createQuestion(
  @path quizId: Uuid,
  @body body: QuestionInput,
): Created<Question> | SessionErrors | NotFound | Unprocessable | Conflict;

@route("/admin/v1/quizzes/{quizId}/question-order")
@put
@extension("x-problem-codes", #["unauthenticated", "forbidden", "quiz_not_found", "validation_failed", "order_mismatch", "service_unavailable"])
op reorderQuestions(
  @path quizId: Uuid,
  @body body: QuestionOrder,
): NoContentResponse | SessionErrors | NotFound | Unprocessable;

/** Replaces the prompt and all options; past attempts keep their snapshot. */
@route("/admin/v1/questions/{questionId}")
@patch(#{ implicitOptionality: false })
@extension("x-problem-codes", #["unauthenticated", "forbidden", "question_not_found", "validation_failed", "service_unavailable"])
op updateQuestion(
  @path questionId: Uuid,
  @body body: QuestionInput,
): Question | SessionErrors | NotFound | Unprocessable;

@route("/admin/v1/questions/{questionId}")
@delete
@extension("x-problem-codes", #["unauthenticated", "forbidden", "question_not_found", "validation_failed", "service_unavailable"])
op deleteQuestion(@path questionId: Uuid): NoContentResponse | SessionErrors | NotFound | Unprocessable;
