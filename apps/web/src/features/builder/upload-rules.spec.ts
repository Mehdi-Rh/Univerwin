import type { AdminCourse } from '@univerwin/contracts/types';
import { describe, expect, it } from 'vitest';
import {
  coverCheck,
  failureText,
  hasProcessing,
  uploadLine,
  uploadPercent,
  videoRefusal,
  videoTitle,
} from './upload-rules';

const MB = 1024 * 1024;

describe('videoRefusal (checked before any request)', () => {
  it.each([
    { name: 'clip.mp4', type: 'video/mp4', size: 300 * MB, expected: null },
    { name: 'clip.MP4', type: '', size: 10, expected: null },
    { name: 'exact.mp4', type: 'video/mp4', size: 500 * MB, expected: null },
    { name: 'clip.mov', type: 'video/quicktime', size: 10, expected: 'MP4' },
    { name: 'clip.mp4', type: 'video/webm', size: 10, expected: 'MP4' },
    { name: 'notes', type: '', size: 10, expected: 'MP4' },
    { name: 'big.mp4', type: 'video/mp4', size: 600 * MB, expected: '500 Mo' },
  ])('$name ($type, $size bytes)', ({ expected, ...file }) => {
    const refusal = videoRefusal(file);
    if (expected === null) expect(refusal).toBeNull();
    else expect(refusal).toContain(expected);
  });
});

describe('coverCheck', () => {
  it.each(['image/jpeg', 'image/png', 'image/webp'])('accepts %s up to 5 MB', (type) => {
    expect(coverCheck({ name: 'c', type, size: 5 * MB })).toEqual({ type });
  });

  it.each([
    { type: 'image/gif', size: 10, expected: 'JPG, PNG ou WebP' },
    { type: 'image/png', size: 5 * MB + 1, expected: '5 Mo' },
  ])('refuses $type of $size bytes', ({ expected, ...file }) => {
    const check = coverCheck({ name: 'c', ...file });
    expect('refusal' in check && check.refusal).toContain(expected);
  });
});

describe('videoTitle', () => {
  it.each([
    ['les_jointures-LEFT.mp4', 'les jointures LEFT'],
    ['  Intro  SQL .mp4', 'Intro SQL'],
    ['a.b.mp4', 'a.b'],
    ['.mp4', 'Nouvelle vidéo'],
    [`${'x'.repeat(130)}.mp4`, 'x'.repeat(120)],
  ])('%s → %s', (name, title) => {
    expect(videoTitle(name)).toBe(title);
  });
});

describe('upload progress text', () => {
  it.each([
    { progress: null, line: 'Préparation de l’envoi…', percent: 0 },
    {
      progress: { loaded: 186 * MB, total: 300 * MB, secondsLeft: 60 },
      line: '186 / 300 Mo · 1 min restante',
      percent: 62,
    },
    {
      progress: { loaded: 10 * MB, total: 300 * MB, secondsLeft: 600 },
      line: '10 / 300 Mo · 10 min restantes',
      percent: 3,
    },
    {
      progress: { loaded: 1.5 * MB, total: 4 * MB, secondsLeft: 20 },
      line: '1,5 / 4 Mo · quelques secondes restantes',
      percent: 37,
    },
    { progress: { loaded: 0, total: 300 * MB, secondsLeft: null }, line: '0 / 300 Mo', percent: 0 },
    { progress: { loaded: 0, total: 0, secondsLeft: null }, line: '0 / 0 Mo', percent: 0 },
  ])('$line', ({ progress, line, percent }) => {
    expect(uploadLine(progress)).toBe(line);
    expect(uploadPercent(progress)).toBe(percent);
  });
});

describe('failureText', () => {
  it.each([
    ['The file is not a readable video.', 'Fichier illisible (pas une vidéo H.264)'],
    ['The file is larger than 500 MB.', 'Fichier trop lourd (plus de 500 Mo)'],
    ['The file was not uploaded.', 'Fichier non reçu'],
    ['The file has no video stream.', 'Le fichier ne contient pas de vidéo'],
    ['The video has no duration.', 'Vidéo sans durée lisible'],
    ['Something new.', 'Le traitement a échoué'],
    [null, 'Le traitement a échoué'],
  ])('%s → %s', (reason, text) => {
    expect(failureText(reason)).toBe(text);
  });
});

describe('hasProcessing (P-03 refetch)', () => {
  const course = (...statuses: string[]) =>
    ({
      chapters: [{ videos: statuses.map((status) => ({ status })) }],
    }) as unknown as AdminCourse;

  it.each([
    { course: undefined, expected: false },
    { course: course(), expected: false },
    { course: course('ready', 'failed', 'uploading'), expected: false },
    { course: course('ready', 'processing'), expected: true },
  ])('$expected', ({ course: value, expected }) => {
    expect(hasProcessing(value)).toBe(expected);
  });
});
