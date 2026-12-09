import type { LearnerMyCourse } from '@univerwin/contracts/types';
import { formatClock, type NextAction } from './next-action';

export type HomeSections = {
  resume: LearnerMyCourse | null;
  inProgress: LearnerMyCourse[];
  completed: LearnerMyCourse[];
};

/** P-14: the API already sorts by last activity; the first course in progress is the one to resume. */
export function splitMyCourses(courses: LearnerMyCourse[]): HomeSections {
  const open = courses.filter((course) => !course.completed);
  return {
    resume: open[0] ?? null,
    inProgress: open.slice(1),
    completed: courses.filter((course) => course.completed),
  };
}

/** The card button: "Continuer", "Reprendre" or "Faire le quiz". */
export function actionLabel(action: NextAction | null): string {
  if (action === null) return 'Continuer';
  return action.kind === 'quiz' ? 'Faire le quiz' : 'Continuer';
}

/** "Prochaine étape : Vidéo « … »" body text. */
export function nextStepText(action: NextAction): string {
  return action.kind === 'quiz' ? `Quiz « ${action.title} » (requis)` : `Vidéo « ${action.title} »`;
}

/** Resume card line: "La boucle while · à 4:02". */
export function resumeText(action: NextAction | null): string | null {
  if (action === null) return null;
  if (action.kind === 'quiz') return `Quiz « ${action.title} »`;
  return action.resumeAt > 0 ? `${action.title} · à ${formatClock(action.resumeAt)}` : action.title;
}

export type CertificateState = 'ready' | 'preparing';

/** P-10: completed with a code = link; completed without = the job is still running. */
export const certificateState = (course: LearnerMyCourse): CertificateState =>
  course.certificateCode === null ? 'preparing' : 'ready';

/** Keep refetching while any finished course waits for its certificate. */
export const hasCertificatePending = (courses: LearnerMyCourse[]): boolean =>
  courses.some((course) => course.completed && course.certificateCode === null);

/** "2 déc. 2026" (fr, Algeria is in UTC+1 but the date is shown in UTC to stay stable). */
export const formatDay = (iso: string): string =>
  new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(iso));
