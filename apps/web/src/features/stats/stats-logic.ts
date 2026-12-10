import type { AdminCourseStats, AdminQuizStats } from '@univerwin/contracts/types';

const DASH = '–';

const learners = (count: number) => `${count} apprenant${count > 1 ? 's' : ''}`;

export const percentText = (value: number | null): string => (value === null ? DASH : `${value} %`);

/** A13: counts next to the rate ("2 / 3"). */
export const ratioText = (part: number, total: number): string =>
  total === 0 ? DASH : `${part} / ${total}`;

const share = (part: number, total: number): number | null =>
  total === 0 ? null : Math.round((part * 100) / total);

/** No learner enrolled: every block shows "Pas encore de données". */
export const hasData = (stats: AdminCourseStats): boolean => stats.enrolled > 0;

export const chapterLabel = (index: number, title: string): string => `${index + 1} · ${title}`;

export const chapterTitle = (index: number, title: string, completed: number, enrolled: number) =>
  `${chapterLabel(index, title)} : ${completed} sur ${enrolled} apprenants (${percentText(share(completed, enrolled))})`;

export type Kpi = { label: string; value: string; hint: string };

/** Only numbers the stats route returns: it has no "active 7 days" or certificate count. */
export function kpis(stats: AdminCourseStats): Kpi[] {
  const { enrolled, chapters, quizzes, videos } = stats;
  const none = enrolled === 0;
  const rates = chapters.flatMap((chapter) =>
    chapter.completionRate === null ? [] : [chapter.completionRate],
  );
  const attempted = quizzes.reduce((sum, quiz) => sum + quiz.attempted, 0);
  const passed = quizzes.reduce((sum, quiz) => sum + quiz.passed, 0);
  const started = videos.reduce((sum, video) => sum + video.started, 0);
  return [
    { label: 'Inscrits', value: none ? DASH : String(enrolled), hint: 'depuis la publication' },
    {
      label: 'Chapitres terminés',
      value:
        rates.length === 0
          ? DASH
          : percentText(Math.round(rates.reduce((a, b) => a + b, 0) / rates.length)),
      hint: 'moyenne des chapitres',
    },
    {
      label: 'Réussite aux quiz',
      value: ratioText(passed, attempted),
      hint:
        attempted === 0
          ? 'aucune tentative'
          : `${percentText(share(passed, attempted))} des tentatives`,
    },
    {
      label: 'Vidéos démarrées',
      value: none ? DASH : String(started),
      hint: 'démarrages, toutes vidéos',
    },
  ];
}

export const quizPassText = (quiz: AdminQuizStats): string => `${quiz.passed} / ${quiz.attempted}`;

export const quizTitle = (quiz: AdminQuizStats): string =>
  `${quiz.passed} sur ${quiz.attempted} ont réussi`;

export type Drop = { from: number; to: number; percent: number };

/** The biggest fall between two neighbouring 10 % buckets (first one wins a tie); null if none. */
export function biggestDrop(buckets: readonly number[]): Drop | null {
  let best: Drop | null = null;
  let bestSize = 0;
  for (let i = 1; i < buckets.length; i += 1) {
    const before = buckets[i - 1] ?? 0;
    const now = buckets[i] ?? 0;
    if (before - now > bestSize) {
      bestSize = before - now;
      best = { from: before, to: now, percent: i * 10 };
    }
  }
  return best;
}

/** The text alternative of the chart: never colour alone. */
export const dropSentence = (buckets: readonly number[]): string => {
  const drop = biggestDrop(buckets);
  return drop === null
    ? 'Aucune baisse : les apprenants restent jusqu’à la fin.'
    : `Plus forte baisse à ${drop.percent} % de la vidéo (${drop.from} → ${learners(drop.to)}) · barre foncée`;
};

export const chartLabel = (buckets: readonly number[]): string =>
  `Apprenants encore présents par tranche de 10 % de la vidéo : ${buckets.join(', ')}`;

export const bucketTitle = (index: number, count: number): string =>
  `${index * 10}–${index * 10 + 10} % de la vidéo : ${learners(count)}`;

/** Column height in % of the tallest one (an empty column keeps a 2 % line). */
export const barHeight = (count: number, buckets: readonly number[]): number => {
  const max = Math.max(...buckets);
  return max === 0 ? 2 : Math.max(2, Math.round((count * 100) / max));
};

/** Index of the dark column: the bucket where the biggest drop lands. */
export const darkBucket = (buckets: readonly number[]): number | null => {
  const drop = biggestDrop(buckets);
  return drop === null ? null : drop.percent / 10;
};
