import "@typespec/http";
import "@typespec/openapi";
import "./common.tsp";
import "./admin-content.tsp";

using Http;
using OpenAPI;

// Stats come only from progress and attempts (EDU-8). Rates are null when nobody counts yet.
namespace Univerwin.Admin;

model CourseListItem {
  id: Uuid;
  title: string;
  status: CourseStatus;
  coverUrl: url | null;
  updatedAt: utcDateTime;
  enrolled: int32;

  /** Enrolled learners with a progress report or attempt in the last 7 days (D-01). */
  active7d: int32;

  completed: int32;

  /** Completed enrolments / all enrolments (D-02). */
  completionRate: Percent | null;

  /** Mean of each (learner, quiz) best score (D-03). */
  avgScore: Percent | null;
}

/** Totals over every course, for the admin home (P-15). */
model CoursesSummary {
  learners: int32;
  active7d: int32;
  avgCompletion: Percent | null;
  avgScore: Percent | null;
}

model CourseList {
  ...Page<CourseListItem>;
  summary: CoursesSummary;
}

model ChapterStats {
  chapterId: Uuid;
  title: string;

  /** Learners who completed every video and passed every required quiz of the chapter (A-15). */
  completed: int32;

  completionRate: Percent | null;
}

model MostMissedQuestion {
  questionId: Uuid;
  prompt: string;
  correctRate: Percent;
}

model QuizStats {
  quizId: Uuid;
  chapterId: Uuid;
  title: string;
  attempted: int32;
  passed: int32;

  /** Learners who passed at least once / learners who attempted (A-16). */
  passRate: Percent | null;

  /** Lowest share of correct answers, from the snapshots (A-17). */
  mostMissed: MostMissedQuestion | null;
}

model VideoStats {
  videoId: Uuid;
  chapterId: Uuid;
  title: string;
  started: int32;

  /** Learners per 10 % bucket of furthest credited position / duration (A-18). */
  @minItems(10)
  @maxItems(10)
  dropOff: int32[];
}

model CourseStats {
  courseId: Uuid;
  enrolled: int32;

  @maxItems(50)
  chapters: ChapterStats[];

  /** 50 chapters × 20 quizzes. */
  @maxItems(1000)
  quizzes: QuizStats[];

  /** 50 chapters × 50 videos. */
  @maxItems(2500)
  videos: VideoStats[];
}

model QuizBestScore {
  quizId: Uuid;
  bestScore: Percent;
  passed: boolean;
}

model CourseLearner {
  userId: Uuid;
  name: string;
  email: string;
  progressPercent: Percent;
  lastActivityAt: utcDateTime;
  quizzesPassed: int32;
  quizzesTotal: int32;
  avgBestScore: Percent | null;

  /** Only quizzes the learner attempted. */
  @maxItems(1000)
  bestScores: QuizBestScore[];
}

model LearnerVideo {
  videoId: Uuid;
  chapterId: Uuid;
  title: string;
  durationSeconds: Seconds;
  creditedSeconds: Seconds;
  creditedPercent: Percent;
  completed: boolean;
}

/** An option as the learner saw it when answering (from the snapshot). */
model AnsweredOption {
  optionId: Uuid;
  label: string;
  isCorrect: boolean;
  selected: boolean;
}

model AnsweredQuestion {
  questionId: Uuid;
  prompt: string;
  correct: boolean;

  @maxItems(10)
  options: AnsweredOption[];
}

model LearnerAttempt {
  attemptId: Uuid;
  quizId: Uuid;
  quizTitle: string;
  score: Percent;
  passed: boolean;
  startedAt: utcDateTime;
  submittedAt: utcDateTime;

  @maxItems(50)
  questions: AnsweredQuestion[];
}

model LearnerDetail {
  userId: Uuid;
  name: string;
  email: string;
  enrolledAt: utcDateTime;
  progressPercent: Percent;
  lastActivityAt: utcDateTime;
  completed: boolean;
  certificateCode: string | null;

  @maxItems(2500)
  videos: LearnerVideo[];

  /** Most recent first. */
  @maxItems(100)
  attempts: LearnerAttempt[];
}

@route("/admin/v1/courses")
@get
@extension("x-problem-codes", #["unauthenticated", "forbidden", "validation_failed", "service_unavailable"])
op listCourses(...PageQuery, @query status?: CourseStatus): CourseList | SessionErrors | Unprocessable;

@route("/admin/v1/courses/{courseId}/stats")
@get
@extension("x-problem-codes", #["unauthenticated", "forbidden", "course_not_found", "validation_failed", "service_unavailable"])
op getCourseStats(@path courseId: Uuid): CourseStats | SessionErrors | NotFound | Unprocessable;

@route("/admin/v1/courses/{courseId}/learners")
@get
@extension("x-problem-codes", #["unauthenticated", "forbidden", "course_not_found", "validation_failed", "service_unavailable"])
op listCourseLearners(
  @path courseId: Uuid,
  ...PageQuery,
  @query sort?: "progress" | "lastActivity" | "name" = "lastActivity",
  @query order?: "asc" | "desc" = "desc",
): Page<CourseLearner> | SessionErrors | NotFound | Unprocessable;

@route("/admin/v1/courses/{courseId}/learners/{userId}")
@get
@extension("x-problem-codes", #["unauthenticated", "forbidden", "course_not_found", "learner_not_found", "validation_failed", "service_unavailable"])
op getCourseLearner(
  @path courseId: Uuid,
  @path userId: Uuid,
): LearnerDetail | SessionErrors | NotFound | Unprocessable;
