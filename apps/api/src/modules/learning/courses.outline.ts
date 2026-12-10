import type { zLearnerCourseOutline } from '@univerwin/contracts/zod';
import type { z } from 'zod';
import { isEligible } from '../certificates/eligibility.js';
import { courseProgress, type ProgressItem } from './progression.js';

// File: turns the course content from the database into the course page data:
// chapters in learning order, which quizzes are locked, the progress % and the next step.
// Pure: no database here. courses.queries.ts loads the data first.

type CourseOutline = z.infer<typeof zLearnerCourseOutline>;
/** One chapter of the course page, with its videos and quizzes. */
export type OutlineChapter = CourseOutline['chapters'][number];
type OutlineVideo = OutlineChapter['videos'][number];
type OutlineQuiz = OutlineChapter['quizzes'][number];
/** The next step for the learner: a video to watch, a quiz to pass, or null when nothing is left. */
export type NextAction = CourseOutline['nextAction'];

// Live content of one course with this learner's results, as loaded by courses.queries.ts.
export interface CourseContent {
  chapters: {
    id: string;
    title: string;
    // Ready videos only, in order.
    videos: OutlineVideo[];
    quizzes: Omit<OutlineQuiz, 'locked'>[];
  }[];
}

/** Content of a course with no chapters. Used when a course has nothing to load. */
export const EMPTY_CONTENT: CourseContent = { chapters: [] };

/** Returns all the videos of the course in one list, chapter after chapter. Ready videos only. */
export function courseVideos(content: CourseContent): OutlineVideo[] {
  return content.chapters.flatMap((chapter) => chapter.videos);
}

/**
 * The progress part of the course page:
 * - progressPercent: 0 to 100 (see `courseProgress`).
 * - nextAction: the first thing not done yet, in learning order.
 * - remainingVideos / remainingRequiredQuizzes: how many are left.
 * - completed: true when the course is finished (the certificate can be made).
 */
export interface CourseSummary {
  progressPercent: number;
  nextAction: NextAction;
  remainingVideos: number;
  remainingRequiredQuizzes: number;
  completed: boolean;
}

// The contract's "zeros and empty" for a learner who is not enrolled.
const NOT_ENROLLED: CourseSummary = {
  progressPercent: 0,
  nextAction: null,
  remainingVideos: 0,
  remainingRequiredQuizzes: 0,
  completed: false,
};

/**
 * Chapters with their videos, then quizzes by video order and second, the chapter-end quiz last (as the builder shows them).
 * Also marks the end-of-chapter quiz as `locked` while a video of the chapter is not completed.
 * Drops an in-video quiz whose video is not in the list (for example, the video is not ready yet).
 * Does not compute the progress %: `summarize` does that.
 */
export function buildChapters(content: CourseContent): OutlineChapter[] {
  return content.chapters.map(({ id, title, videos, quizzes }) => {
    const videoIndex = (quiz: { videoId: string | null }) =>
      quiz.videoId === null ? videos.length : videos.findIndex((v) => v.id === quiz.videoId);
    const unfinished = videos.some((video) => !video.completed);
    return {
      id,
      title,
      videos,
      quizzes: quizzes
        .filter((quiz) => videoIndex(quiz) !== -1)
        .sort((a, b) => videoIndex(a) - videoIndex(b) || (a.atSecond ?? 0) - (b.atSecond ?? 0))
        // L4: the end-of-chapter quiz opens once every video of its chapter is done (D-05).
        .map((quiz) => ({ ...quiz, locked: quiz.placement === 'chapter_end' && unfinished })),
    };
  });
}

/**
 * A-14, A-27, P-09, L3: %, what's left and the first unfinished item in learning order.
 * The next step is the first video not completed, or the first required quiz not passed.
 * Optional quizzes count for nothing: they never become the next step.
 * A learner who is not enrolled gets zeros and no next step.
 */
export function summarize(chapters: OutlineChapter[], enrolled: boolean): CourseSummary {
  if (!enrolled) return NOT_ENROLLED;
  const items: ProgressItem[] = [];
  let nextAction: NextAction = null;
  for (const chapter of chapters) {
    for (const step of learningOrder(chapter)) {
      if (step.kind === 'video') {
        const { video } = step;
        items.push({ kind: 'video', deleted: false, ready: true, completed: video.completed });
        nextAction ??= video.completed
          ? null
          : {
              kind: 'video',
              chapterId: chapter.id,
              videoId: video.id,
              title: video.title,
              resumeAt: video.lastPosition,
            };
      } else {
        const { quiz } = step;
        items.push({ kind: 'quiz', deleted: false, required: quiz.required, passed: quiz.passed });
        nextAction ??=
          quiz.required && !quiz.passed
            ? { kind: 'quiz', chapterId: chapter.id, quizId: quiz.id, title: quiz.title }
            : null;
      }
    }
  }
  return {
    progressPercent: courseProgress(items),
    nextAction,
    remainingVideos: items.filter((i) => i.kind === 'video' && !i.completed).length,
    remainingRequiredQuizzes: items.filter((i) => i.kind === 'quiz' && i.required && !i.passed)
      .length,
    completed: isEligible(items),
  };
}

/** One step of a chapter in learning order: a video or a quiz. */
type Step = { kind: 'video'; video: OutlineVideo } | { kind: 'quiz'; quiz: OutlineQuiz };

// Each video followed by its in-video quizzes, then the chapter-end quiz.
/** Puts a chapter's videos and quizzes in the order a learner meets them. */
function learningOrder(chapter: OutlineChapter): Step[] {
  const steps: Step[] = chapter.videos.flatMap((video) => [
    { kind: 'video' as const, video },
    ...chapter.quizzes
      .filter((quiz) => quiz.videoId === video.id)
      .map((quiz) => ({ kind: 'quiz' as const, quiz })),
  ]);
  const endQuiz = chapter.quizzes.find((quiz) => quiz.placement === 'chapter_end');
  return endQuiz ? [...steps, { kind: 'quiz', quiz: endQuiz }] : steps;
}
