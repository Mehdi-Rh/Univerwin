import type { LearnerCatalogueCourse } from '@univerwin/contracts/types';

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** 3120 → "52 min", 4800 → "1 h 20", 3900 → "1 h 05", 7200 → "2 h". */
export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.round(seconds / 60));
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  if (hours === 0) return `${seconds > 0 ? Math.max(1, minutes) : 0} min`;
  return minutes === 0 ? `${hours} h` : `${hours} h ${String(minutes).padStart(2, '0')}`;
}

type Counts = Pick<LearnerCatalogueCourse, 'chapterCount' | 'videoCount' | 'totalDurationSeconds'>;

/** "3 chapitres · 7 vidéos · 52 min" */
export const courseMeta = ({ chapterCount, videoCount, totalDurationSeconds }: Counts): string =>
  [
    plural(chapterCount, 'chapitre', 'chapitres'),
    plural(videoCount, 'vidéo', 'vidéos'),
    formatDuration(totalDurationSeconds),
  ].join(' · ');

export type CardState = {
  badge: 'Inscrit' | 'Terminée' | null;
  progress: number | null;
  action: 'Continuer' | 'Revoir' | 'Voir la formation';
};

/** What a catalogue card shows for this learner: badge, progress bar and the action label. */
export function cardState({
  enrolled,
  progressPercent,
}: Pick<LearnerCatalogueCourse, 'enrolled' | 'progressPercent'>): CardState {
  if (!enrolled) return { badge: null, progress: null, action: 'Voir la formation' };
  const progress = progressPercent ?? 0;
  return progress >= 100
    ? { badge: 'Terminée', progress: 100, action: 'Revoir' }
    : { badge: 'Inscrit', progress, action: 'Continuer' };
}

const GRADIENT_ENDS = ['#3730a3', '#0f172a', '#0e7490', '#047857', '#9f1239', '#92400e'];

/** L1: a stable gradient per course (same id, same colours) for covers without an image. */
export function coverGradient(courseId: string): string {
  let hash = 0;
  for (const char of courseId) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return `linear-gradient(135deg, #4f46e5, ${GRADIENT_ENDS[hash % GRADIENT_ENDS.length]})`;
}
