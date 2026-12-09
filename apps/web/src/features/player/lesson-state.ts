import type {
  LearnerOutlineChapter,
  LearnerOutlineQuiz,
  LearnerOutlineVideo,
} from '@univerwin/contracts/types';
import { formatClock } from '../courses/next-action';
import { seenPercent } from '../courses/outline-state';

export type LessonPlace = {
  chapter: LearnerOutlineChapter;
  chapterNumber: number;
  video: LearnerOutlineVideo;
};

/** The video of the page inside the course outline, or null when it is not part of it. */
export function findLesson(chapters: LearnerOutlineChapter[], videoId: string): LessonPlace | null {
  for (const [index, chapter] of chapters.entries()) {
    const video = chapter.videos.find((item) => item.id === videoId);
    if (video) return { chapter, chapterNumber: index + 1, video };
  }
  return null;
}

export type NextItem = { title: string; to: string; required: boolean };

/** L7 end card: the next video, or the chapter's end quiz after its last video. In-video quizzes are not "next". */
export function nextItem(
  courseId: string,
  chapters: LearnerOutlineChapter[],
  videoId: string,
): NextItem | null {
  const items = chapters.flatMap((chapter) => [
    ...chapter.videos.map((video) => ({
      id: video.id,
      title: video.title,
      to: `/courses/${courseId}/videos/${video.id}`,
      required: false,
    })),
    ...chapter.quizzes
      .filter((quiz) => quiz.placement === 'chapter_end')
      .map((quiz) => ({
        id: quiz.id,
        title: `Quiz de fin de chapitre « ${chapter.title} »`,
        to: `/courses/${courseId}/quizzes/${quiz.id}`,
        required: quiz.required,
      })),
  ]);
  const index = items.findIndex((item) => item.id === videoId);
  const next = index >= 0 ? items[index + 1] : undefined;
  return next ? { title: next.title, to: next.to, required: next.required } : null;
}

/** Side outline (board 5): "Quiz à 4:10" / "Quiz de fin de chapitre". */
export const lessonQuizTitle = (quiz: LearnerOutlineQuiz): string =>
  quiz.placement === 'in_video'
    ? `Quiz à ${formatClock(quiz.atSecond ?? 0)}`
    : 'Quiz de fin de chapitre';

/** Second line of the video being watched: "62 % vu · validée à 90 %" or "Validée". */
export const currentVideoNote = (video: LearnerOutlineVideo): string =>
  video.completed ? 'Validée' : `${seenPercent(video)} % vu · validée à 90 %`;

/** `?t=` in seconds, or null when missing or not a number. */
export function requestedSecond(value: string | null): number | null {
  if (value === null || value.trim() === '') return null;
  const seconds = Number(value);
  return Number.isFinite(seconds) ? seconds : null;
}
