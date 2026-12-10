import type {
  AdminCourse,
  AdminCourseLearner,
  AdminLearnerAttempt,
  AdminLearnerDetail,
  AdminLearnerVideo,
} from '@univerwin/contracts/types';
import type { Sort } from '../../ui/DataTable';

export type SortKey = 'name' | 'progress' | 'lastActivity';

export const isSortKey = (key: string): key is SortKey =>
  key === 'name' || key === 'progress' || key === 'lastActivity';

/** Board 13: the list opens by progress, biggest first. */
export const DEFAULT_SORT: Sort<SortKey> = { key: 'progress', dir: 'desc' };
export const PAGE_SIZE = 20;

/** The API params for a sort; the keys already match the contract. */
export const learnersQuery = (sort: Sort<SortKey>) => ({
  sort: sort.key,
  order: sort.dir,
  limit: PAGE_SIZE,
});

const DASH = '–';

export const quizzesText = ({ quizzesPassed, quizzesTotal }: AdminCourseLearner): string =>
  quizzesTotal === 0 ? DASH : `${quizzesPassed} / ${quizzesTotal} quiz réussis`;

export const scoreText = (score: number | null): string => (score === null ? DASH : `${score} %`);

/** The list has no certificate field: a finished course is the only way to get one (A-14). */
export const isEligible = (learner: Pick<AdminCourseLearner, 'progressPercent'>): boolean =>
  learner.progressPercent >= 100;

export const countText = (shown: number, hasMore: boolean): string =>
  hasMore
    ? `${shown} apprenants affichés · ${PAGE_SIZE} par page`
    : `${shown} ${shown === 1 ? 'apprenant' : 'apprenants'}`;

const DAY = 86_400_000;
const clock = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });
const dayMonth = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' });
const fullDate = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

/** "aujourd'hui, 14:02", "hier", "il y a 9 jours", then the date after a month. */
export function relativeDay(iso: string, now: Date): string {
  const date = new Date(iso);
  const days = Math.round((startOfDay(now).getTime() - startOfDay(date).getTime()) / DAY);
  if (days <= 0) return `aujourd'hui, ${clock.format(date)}`;
  if (days === 1) return 'hier';
  if (days < 31) return `il y a ${days} jours`;
  return fullDate.format(date);
}

export const formatDate = (iso: string): string => fullDate.format(new Date(iso));

/** "25 nov., 10:14" */
export const formatDateTime = (iso: string): string =>
  `${dayMonth.format(new Date(iso))}, ${clock.format(new Date(iso))}`;

/** EDU-1: "1 min 40", "0 min 35". */
export function takenText(startedAt: string, submittedAt: string): string {
  const seconds = Math.max(0, Math.round((Date.parse(submittedAt) - Date.parse(startedAt)) / 1000));
  return `durée ${Math.floor(seconds / 60)} min ${String(seconds % 60).padStart(2, '0')}`;
}

export const initialsOf = (name: string): string =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join('');

export type VideoState = 'Validée' | 'en cours' | 'pas commencée';

export const videoState = (video: Pick<AdminLearnerVideo, 'completed' | 'creditedPercent'>) =>
  video.completed ? 'Validée' : video.creditedPercent > 0 ? 'en cours' : 'pas commencée';

/** "2 · La boucle for": the chapter number comes from the course tree when it is loaded. */
export function videoLabel(video: AdminLearnerVideo, course: AdminCourse | undefined): string {
  const index = course?.chapters.findIndex((chapter) => chapter.id === video.chapterId) ?? -1;
  return index < 0 ? video.title : `${index + 1} · ${video.title}`;
}

export type NumberedAttempt = AdminLearnerAttempt & { number: number; best: boolean };
export type AttemptGroup = {
  quizId: string;
  title: string;
  bestScore: number;
  attempts: NumberedAttempt[];
};

/** Attempts come most recent first. Groups keep that order; numbers count from the oldest. */
export function groupAttempts(attempts: AdminLearnerAttempt[]): AttemptGroup[] {
  const groups = new Map<string, AdminLearnerAttempt[]>();
  for (const attempt of attempts) {
    groups.set(attempt.quizId, [...(groups.get(attempt.quizId) ?? []), attempt]);
  }
  return [...groups.values()].map((list) => {
    const bestScore = Math.max(...list.map((attempt) => attempt.score));
    const bestId = [...list].reverse().find((attempt) => attempt.score === bestScore)?.attemptId;
    return {
      quizId: list[0]?.quizId ?? '',
      title: list[0]?.quizTitle ?? '',
      bestScore,
      attempts: list.map((attempt, index) => ({
        ...attempt,
        number: list.length - index,
        best: attempt.attemptId === bestId,
      })),
    };
  });
}

/** "requis · seuil 70 % · meilleur 100 %"; the rule part needs the course tree. */
export function groupSubtitle(group: AttemptGroup, course: AdminCourse | undefined): string {
  const quiz = course?.chapters
    .flatMap((chapter) => chapter.quizzes)
    .find((candidate) => candidate.id === group.quizId);
  const rule = quiz ? [quiz.required ? `requis · seuil ${quiz.passScore} %` : 'facultatif'] : [];
  return [...rule, `meilleur ${group.bestScore} %`].join(' · ');
}

export function quizSummary(detail: AdminLearnerDetail, course: AdminCourse | undefined): string {
  const passed = new Set(
    detail.attempts.filter((attempt) => attempt.passed).map((attempt) => attempt.quizId),
  ).size;
  const total = course?.chapters.reduce((sum, chapter) => sum + chapter.quizzes.length, 0);
  return total === undefined ? `${passed} réussis` : `${passed} / ${total} réussis`;
}

export const answerText = (question: AdminLearnerAttempt['questions'][number]): string => {
  const chosen = question.options.filter((option) => option.selected).map((option) => option.label);
  return chosen.length === 0 ? 'Sans réponse' : `Réponse : ${chosen.join(', ')}`;
};

export const learnersTabs = (courseId: string) => {
  const base = `/admin/courses/${courseId}`;
  return [
    { to: base, label: 'Contenu', active: false },
    { to: `${base}/stats`, label: 'Statistiques', active: false },
    { to: `${base}/learners`, label: 'Apprenants', active: true },
  ];
};
