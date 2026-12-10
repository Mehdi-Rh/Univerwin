import type { AdminCourseStats } from '@univerwin/contracts/types';
import { describe, expect, it } from 'vitest';
import {
  barHeight,
  biggestDrop,
  bucketTitle,
  chapterTitle,
  darkBucket,
  dropSentence,
  hasData,
  kpis,
  quizTitle,
} from './stats-logic';

const stats = (over: Partial<AdminCourseStats>): AdminCourseStats => ({
  courseId: 'c',
  enrolled: 3,
  chapters: [],
  quizzes: [],
  videos: [],
  ...over,
});

describe('biggestDrop and its sentence', () => {
  it.each([
    [
      [2, 2, 2, 2, 2, 2, 1, 1, 1, 1],
      'Plus forte baisse à 60 % de la vidéo (2 → 1 apprenant) · barre foncée',
      6,
    ],
    [
      [3, 3, 3, 3, 2, 2, 2, 2, 2, 2],
      'Plus forte baisse à 40 % de la vidéo (3 → 2 apprenants) · barre foncée',
      4,
    ],
    [
      [4, 3, 2, 1, 1, 1, 1, 1, 1, 1],
      'Plus forte baisse à 10 % de la vidéo (4 → 3 apprenants) · barre foncée',
      1,
    ],
  ])('%j', (buckets, sentence, dark) => {
    expect(dropSentence(buckets)).toBe(sentence);
    expect(darkBucket(buckets)).toBe(dark);
  });

  it('says there is no drop when the line is flat', () => {
    expect(biggestDrop([2, 2, 2, 2, 2, 2, 2, 2, 2, 2])).toBeNull();
    expect(darkBucket([0, 0, 0, 0, 0, 0, 0, 0, 0, 0])).toBeNull();
    expect(dropSentence([2, 2, 2, 2, 2, 2, 2, 2, 2, 2])).toMatch(/^Aucune baisse/);
  });
});

describe('chart helpers', () => {
  it('sizes a column against the tallest one', () => {
    expect(barHeight(2, [2, 1])).toBe(100);
    expect(barHeight(1, [2, 1])).toBe(50);
    expect(barHeight(0, [0, 0])).toBe(2);
  });

  it('names a bucket', () => {
    expect(bucketTitle(0, 2)).toBe('0–10 % de la vidéo : 2 apprenants');
    expect(bucketTitle(9, 1)).toBe('90–100 % de la vidéo : 1 apprenant');
  });
});

describe('labels', () => {
  it('numbers a chapter and quotes its count', () => {
    expect(chapterTitle(1, 'Les boucles', 1, 3)).toBe(
      '2 · Les boucles : 1 sur 3 apprenants (33 %)',
    );
  });

  it('quotes a quiz result', () => {
    expect(quizTitle({ passed: 3, attempted: 3 } as never)).toBe('3 sur 3 ont réussi');
  });
});

describe('kpis', () => {
  it('shows dashes for a course with nobody enrolled', () => {
    const none = stats({ enrolled: 0 });
    expect(hasData(none)).toBe(false);
    expect(kpis(none).map((kpi) => kpi.value)).toEqual(['–', '–', '–', '–']);
  });

  it('sums the numbers the route returns', () => {
    const rows = kpis(
      stats({
        chapters: [
          { chapterId: 'a', title: 'A', completed: 3, completionRate: 100 },
          { chapterId: 'b', title: 'B', completed: 1, completionRate: 33 },
        ],
        quizzes: [
          {
            quizId: 'q',
            chapterId: 'a',
            title: 'Q',
            attempted: 4,
            passed: 3,
            passRate: 75,
            mostMissed: null,
          },
        ],
        videos: [
          {
            videoId: 'v',
            chapterId: 'a',
            title: 'V',
            started: 2,
            dropOff: [2, 2, 2, 2, 2, 2, 2, 2, 2, 2],
          },
        ],
      }),
    );
    expect(rows.map((kpi) => kpi.value)).toEqual(['3', '67 %', '3 / 4', '2']);
  });
});
