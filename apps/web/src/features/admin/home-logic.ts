import type {
  AdminCourseListItem,
  AdminCoursesSummary,
  CourseStatus,
} from '@univerwin/contracts/types';

export const COURSE_TABS: { status: CourseStatus | null; label: string }[] = [
  { status: null, label: 'Toutes' },
  { status: 'draft', label: 'Brouillons' },
  { status: 'published', label: 'Publiées' },
  { status: 'archived', label: 'Archivées' },
];

/** `?status=` from the URL; anything unknown means "Toutes". */
export const statusFromParam = (param: string | null): CourseStatus | null =>
  COURSE_TABS.find((tab) => tab.status !== null && tab.status === param)?.status ?? null;

export const tabPath = (status: CourseStatus | null): string =>
  status === null ? '/admin' : `/admin?status=${status}`;

const DASH = '–';

export const percentText = (value: number | null): string => (value === null ? DASH : `${value} %`);

/** A13: small numbers show the count next to the rate ("2 / 3"). */
export const ratioText = (part: number, total: number): string =>
  total === 0 ? DASH : `${part} / ${total}`;

/** "2 / 3" and "67 %" for the "Actifs sur 7 jours" tile. */
export function activeTile(summary: AdminCoursesSummary): { value: string; hint: string } {
  if (summary.learners === 0) return { value: DASH, hint: 'aucun apprenant inscrit' };
  const share = Math.round((summary.active7d * 100) / summary.learners);
  return {
    value: ratioText(summary.active7d, summary.learners),
    hint: `${share} % · une activité vidéo ou quiz`,
  };
}

/** D-02: the bar shows completed / enrolled; its label keeps the count (A13). */
export const completionLabel = (course: AdminCourseListItem): string =>
  `${ratioText(course.completed, course.enrolled)} terminées`;

/** No filter and no course at all = first launch (indicators hidden, one call to action). */
export const isFirstLaunch = (status: CourseStatus | null, courseCount: number): boolean =>
  status === null && courseCount === 0;

export const emptyTabText: Record<CourseStatus, string> = {
  draft: 'Aucun brouillon.',
  published: 'Aucune formation publiée.',
  archived: 'Aucune formation archivée.',
};
