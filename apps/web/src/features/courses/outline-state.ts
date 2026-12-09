import type {
  LearnerCourseOutline,
  LearnerOutlineChapter,
  LearnerOutlineQuiz,
  LearnerOutlineVideo,
} from '@univerwin/contracts/types';
import { formatDuration } from './course-format';
import { formatClock } from './next-action';

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

export type OutlineStats = {
  chapters: number;
  videos: number;
  quizzes: number;
  requiredQuizzes: number;
  durationSeconds: number;
};

export function outlineStats(chapters: LearnerOutlineChapter[]): OutlineStats {
  const videos = chapters.flatMap((chapter) => chapter.videos);
  const quizzes = chapters.flatMap((chapter) => chapter.quizzes);
  return {
    chapters: chapters.length,
    videos: videos.length,
    quizzes: quizzes.length,
    requiredQuizzes: quizzes.filter((quiz) => quiz.required).length,
    durationSeconds: videos.reduce((sum, video) => sum + video.durationSeconds, 0),
  };
}

/** "3 chapitres · 7 vidéos · 5 quiz (3 requis) · 52 min" */
export function statsText(stats: OutlineStats): string {
  const quizzes =
    stats.quizzes > 0 ? [`${stats.quizzes} quiz (${stats.requiredQuizzes} requis)`] : [];
  return [
    plural(stats.chapters, 'chapitre', 'chapitres'),
    plural(stats.videos, 'vidéo', 'vidéos'),
    ...quizzes,
    formatDuration(stats.durationSeconds),
  ].join(' · ');
}

export type HeroState = 'new' | 'inProgress' | 'completed';

export const heroState = ({
  enrolled,
  completed,
}: Pick<LearnerCourseOutline, 'enrolled' | 'completed'>): HeroState =>
  !enrolled ? 'new' : completed ? 'completed' : 'inProgress';

/** L2: where "S'inscrire et commencer" lands, the first video of the first chapter that has one. */
export const firstVideoId = (chapters: LearnerOutlineChapter[]): string | null =>
  chapters.flatMap((chapter) => chapter.videos)[0]?.id ?? null;

export type VideoState = 'done' | 'current' | 'started' | 'new';

export function videoState(video: LearnerOutlineVideo, currentVideoId: string | null): VideoState {
  if (video.completed) return 'done';
  if (video.id === currentVideoId) return 'current';
  return video.creditedSeconds > 0 ? 'started' : 'new';
}

/** Share of the video already credited, rounded down. */
export const seenPercent = ({ creditedSeconds, durationSeconds }: LearnerOutlineVideo): number =>
  durationSeconds > 0 ? Math.min(100, Math.floor((creditedSeconds / durationSeconds) * 100)) : 0;

export type QuizState = 'passed' | 'locked' | 'retry' | 'todo';

export function quizState(quiz: LearnerOutlineQuiz): QuizState {
  if (quiz.passed) return 'passed';
  if (quiz.locked) return 'locked';
  return quiz.bestScore === null ? 'todo' : 'retry';
}

export type OutlineItem =
  | { kind: 'video'; video: LearnerOutlineVideo }
  | { kind: 'quiz'; quiz: LearnerOutlineQuiz; video: LearnerOutlineVideo | null };

/** Each video followed by its in-video quizzes (by second); the end-of-chapter quiz last. */
export function chapterItems(chapter: LearnerOutlineChapter): OutlineItem[] {
  const inVideo = (video: LearnerOutlineVideo) =>
    chapter.quizzes
      .filter((quiz) => quiz.placement === 'in_video' && quiz.videoId === video.id)
      .sort((a, b) => (a.atSecond ?? 0) - (b.atSecond ?? 0))
      .map((quiz): OutlineItem => ({ kind: 'quiz', quiz, video }));
  return [
    ...chapter.videos.flatMap((video): OutlineItem[] => [
      { kind: 'video', video },
      ...inVideo(video),
    ]),
    ...chapter.quizzes
      .filter((quiz) => quiz.placement === 'chapter_end')
      .map((quiz): OutlineItem => ({ kind: 'quiz', quiz, video: null })),
  ];
}

export const quizLabel = (quiz: LearnerOutlineQuiz): string =>
  quiz.placement === 'chapter_end'
    ? 'Quiz de fin de chapitre'
    : `Quiz dans la vidéo · à ${formatClock(quiz.atSecond ?? 0)}`;

/** L4: why the end quiz is locked, naming the first unfinished video. */
export function lockReason(chapter: LearnerOutlineChapter): string {
  const next = chapter.videos.find((video) => !video.completed);
  return next
    ? `Terminez « ${next.title} » pour débloquer ce quiz.`
    : 'Terminez les vidéos du chapitre pour débloquer ce quiz.';
}

/** Second line of a quiz row. */
export function quizNote(
  quiz: LearnerOutlineQuiz,
  video: LearnerOutlineVideo | null,
  chapter: LearnerOutlineChapter,
): string | null {
  switch (quizState(quiz)) {
    case 'passed':
      return quiz.placement === 'chapter_end'
        ? `Réussi · meilleur score ${quiz.bestScore ?? 0} %`
        : 'Réussi';
    case 'locked':
      return lockReason(chapter);
    case 'retry':
      return `Meilleur score ${quiz.bestScore ?? 0} % · ${quiz.passScore} % pour réussir`;
    case 'todo':
      return video && !quiz.required ? `Pendant « ${video.title} »` : 'Pas encore répondu';
  }
}

/** Right-hand text of a quiz row: "100 % · requis" / "facultatif · 100 %". */
export function quizBadge(quiz: LearnerOutlineQuiz): string {
  const score = quiz.bestScore === null ? null : `${quiz.bestScore} %`;
  return (quiz.required ? [score, 'requis'] : ['facultatif', score])
    .filter((part) => part !== null)
    .join(' · ');
}

/** "2 / 3 vidéos · terminé" */
export function chapterSummary(chapter: LearnerOutlineChapter): string {
  const done = chapter.videos.filter((video) => video.completed).length;
  const finished =
    done === chapter.videos.length &&
    chapter.quizzes.every((quiz) => !quiz.required || quiz.passed);
  return `${done} / ${plural(chapter.videos.length, 'vidéo', 'vidéos')}${finished ? ' · terminé' : ''}`;
}
