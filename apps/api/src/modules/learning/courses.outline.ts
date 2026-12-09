import type { zLearnerCourseOutline } from '@univerwin/contracts/zod';
import type { z } from 'zod';
import { isEligible } from '../certificates/eligibility.js';
import { courseProgress, type ProgressItem } from './progression.js';

type CourseOutline = z.infer<typeof zLearnerCourseOutline>;
export type OutlineChapter = CourseOutline['chapters'][number];
type OutlineVideo = OutlineChapter['videos'][number];
type OutlineQuiz = OutlineChapter['quizzes'][number];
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

export const EMPTY_CONTENT: CourseContent = { chapters: [] };

export function courseVideos(content: CourseContent): OutlineVideo[] {
  return content.chapters.flatMap((chapter) => chapter.videos);
}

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

/** Chapters with their videos, then quizzes by video order and second, the chapter-end quiz last (as the builder shows them). */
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

/** A-14, A-27, P-09, L3: %, what's left and the first unfinished item in learning order. */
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

type Step = { kind: 'video'; video: OutlineVideo } | { kind: 'quiz'; quiz: OutlineQuiz };

// Each video followed by its in-video quizzes, then the chapter-end quiz.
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
