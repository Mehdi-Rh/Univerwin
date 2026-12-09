import { describe, expect, it } from 'vitest';
import { cardState, courseMeta, coverGradient, formatDuration } from './course-format';

describe('formatDuration', () => {
  it.each([
    [0, '0 min'],
    [20, '1 min'],
    [3120, '52 min'],
    [3600, '1 h'],
    [3900, '1 h 05'],
    [4800, '1 h 20'],
    [7200, '2 h'],
  ])('%i s → %s', (seconds, expected) => {
    expect(formatDuration(seconds)).toBe(expected);
  });
});

describe('courseMeta', () => {
  it.each([
    [
      { chapterCount: 3, videoCount: 7, totalDurationSeconds: 3120 },
      '3 chapitres · 7 vidéos · 52 min',
    ],
    [
      { chapterCount: 1, videoCount: 1, totalDurationSeconds: 4800 },
      '1 chapitre · 1 vidéo · 1 h 20',
    ],
  ])('%j', (counts, expected) => {
    expect(courseMeta(counts)).toBe(expected);
  });
});

describe('cardState', () => {
  it.each([
    [
      { enrolled: false, progressPercent: null },
      { badge: null, progress: null, action: 'Voir la formation' },
    ],
    [
      { enrolled: true, progressPercent: 62 },
      { badge: 'Inscrit', progress: 62, action: 'Continuer' },
    ],
    [
      { enrolled: true, progressPercent: 0 },
      { badge: 'Inscrit', progress: 0, action: 'Continuer' },
    ],
    [
      { enrolled: true, progressPercent: null },
      { badge: 'Inscrit', progress: 0, action: 'Continuer' },
    ],
    [
      { enrolled: true, progressPercent: 100 },
      { badge: 'Terminée', progress: 100, action: 'Revoir' },
    ],
  ])('%j', (input, expected) => {
    expect(cardState(input)).toEqual(expected);
  });
});

describe('coverGradient', () => {
  it('is stable per course and starts from the accent', () => {
    expect(coverGradient('abc')).toBe(coverGradient('abc'));
    expect(coverGradient('abc')).toMatch(/^linear-gradient\(135deg, #4f46e5, #[0-9a-f]{6}\)$/);
  });
});
