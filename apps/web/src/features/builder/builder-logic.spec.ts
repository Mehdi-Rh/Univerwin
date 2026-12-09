import type {
  AdminChapter,
  AdminCourse,
  AdminQuiz,
  AdminVideo,
  VideoStatus,
} from '@univerwin/contracts/types';
import { describe, expect, it } from 'vitest';
import {
  blockerItem,
  blockersTitle,
  chapterSummary,
  isDirty,
  moveChapter,
  moveVideo,
  publishBlockers,
  publishHint,
  quizLine,
  quizMeta,
  renamedTitle,
  reorderRequest,
  serverSettingsErrors,
  settingsBody,
  settingsErrors,
  statusAction,
} from './builder-logic';

const video = (id: string, status: VideoStatus = 'ready', chapterId = 'c1'): AdminVideo => ({
  id,
  chapterId,
  title: `Vidéo ${id}`,
  status,
  durationSeconds: status === 'ready' ? 312 : null,
  sizeBytes: null,
  failureReason: null,
});

const quiz = (id: string, extra: Partial<AdminQuiz> = {}): AdminQuiz => ({
  id,
  chapterId: 'c1',
  title: 'Quiz',
  placement: 'chapter_end',
  videoId: null,
  atSecond: null,
  passScore: 70,
  required: true,
  questions: [],
  ...extra,
});

const chapter = (id: string, videos: AdminVideo[], quizzes: AdminQuiz[] = []): AdminChapter => ({
  id,
  title: `Chapitre ${id}`,
  videos,
  quizzes,
});

const course = (chapters: AdminChapter[] = []): AdminCourse => ({
  id: 'course',
  title: 'Introduction à SQL',
  description: 'Lire des données.',
  status: 'draft',
  coverKey: null,
  coverUrl: null,
  publishedAt: null,
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
  chapters,
});

const inVideo = (id: string, videoId: string, atSecond: number) =>
  quiz(id, { placement: 'in_video', videoId, atSecond });

const titles = (chapters: AdminChapter[]) =>
  chapters.map((c) => `${c.id}:${c.videos.map((v) => v.id).join(',')}`);

describe('chapterSummary', () => {
  it.each([
    [
      chapter('c', [video('a'), video('b'), video('c')], [inVideo('q', 'a', 160)]),
      '3 vidéos · 1 quiz',
    ],
    [chapter('c', [video('a')], [quiz('q')]), '1 vidéo · fin de chapitre'],
    [chapter('c', []), '0 vidéo'],
  ])('describes the chapter content (%#)', (input, text) => {
    expect(chapterSummary(input)).toBe(text);
  });
});

describe('quiz lines', () => {
  it('names an in-video quiz by its time and an end quiz by its place', () => {
    const questions = [
      { id: 'x', prompt: 'p', options: [] },
      { id: 'y', prompt: 'p', options: [] },
    ];
    expect(quizLine(inVideo('q', 'a', 160))).toBe('Quiz à 2:40 · 0 question');
    expect(quizLine(quiz('q', { questions }))).toBe('Quiz de fin de chapitre · 2 questions');
    expect(quizLine(quiz('q', { questions: questions.slice(1) }))).toBe(
      'Quiz de fin de chapitre · 1 question',
    );
  });

  it('says required or optional with the pass score', () => {
    expect(quizMeta(quiz('q'))).toBe('requis · seuil 70 %');
    expect(quizMeta(quiz('q', { required: false, passScore: 80 }))).toBe('facultatif · seuil 80 %');
  });
});

describe('publishBlockers', () => {
  it('blocks an empty course', () => {
    expect(publishBlockers([])).toEqual([{ reason: 'course_empty' }]);
  });

  it('lists every video not ready and every empty chapter, in page order', () => {
    const chapters = [
      chapter('c1', [video('a'), video('b', 'uploading'), video('c', 'processing')]),
      chapter('c2', []),
      chapter('c3', [video('d', 'failed')]),
      chapter('c4', [], [quiz('q')]),
    ];
    expect(publishBlockers(chapters)).toEqual([
      { reason: 'video_not_ready', chapterId: 'c1', videoId: 'b' },
      { reason: 'video_not_ready', chapterId: 'c1', videoId: 'c' },
      { reason: 'chapter_empty', chapterId: 'c2' },
      { reason: 'video_not_ready', chapterId: 'c3', videoId: 'd' },
    ]);
  });

  it('lets a course of ready videos through', () => {
    expect(publishBlockers([chapter('c1', [video('a')])])).toEqual([]);
  });
});

describe('blockerItem', () => {
  const chapters = [
    chapter('c1', [video('b', 'uploading'), video('c', 'processing'), video('d', 'failed')]),
    chapter('c2', []),
  ];

  it.each([
    [{ videoId: 'b' }, "« Vidéo b » est en cours d'envoi", 'video-b'],
    [{ videoId: 'c' }, '« Vidéo c » est en traitement', 'video-c'],
    [{ videoId: 'd' }, '« Vidéo d » a échoué : renvoyez le fichier', 'video-d'],
  ])('names the video and links to it (%o)', (ids, text, anchor) => {
    expect(blockerItem({ reason: 'video_not_ready', chapterId: 'c1', ...ids }, chapters)).toEqual({
      text,
      anchor,
    });
  });

  it('names an empty chapter, and an empty course without a link', () => {
    expect(blockerItem({ reason: 'chapter_empty', chapterId: 'c2' }, chapters)).toEqual({
      text: '« Chapitre c2 » est vide : ajoutez une vidéo',
      anchor: 'chapter-c2',
    });
    expect(blockerItem({ reason: 'course_empty' }, chapters)).toEqual({
      text: 'Ajoutez un premier chapitre',
      anchor: null,
    });
  });

  it('still gives a sentence for a server blocker the page does not know yet', () => {
    expect(blockerItem({ reason: 'video_not_ready', videoId: 'zz' }, chapters).text).toBe(
      '« Une vidéo » est en traitement',
    );
  });

  it('counts points in the banner title', () => {
    expect(blockersTitle(1)).toBe('Publication possible quand tout est prêt · 1 point');
    expect(blockersTitle(3)).toBe('Publication possible quand tout est prêt · 3 points');
  });
});

describe('status menu', () => {
  it('offers the one next status of A-04', () => {
    expect(statusAction).toEqual({ draft: 'publish', published: 'archive', archived: 'republish' });
  });

  it.each([
    ['publish', 3, '3 points à régler avant'],
    ['publish', 0, 'Visible dans le catalogue'],
    ['republish', 1, '1 point à régler avant'],
    ['republish', 0, 'De retour dans le catalogue'],
  ] as const)('explains %s with %i blockers', (action, count, hint) => {
    expect(publishHint(action, count)).toBe(hint);
  });
});

describe('reorder', () => {
  const chapters = [
    chapter('c1', [video('a'), video('b')], [inVideo('qa', 'a', 30), quiz('end')]),
    chapter('c2', [video('c', 'ready', 'c2')]),
  ];

  it('moves a chapter and asks for the new chapter order', () => {
    const after = moveChapter(chapters, 'c2', 'c1');
    expect(titles(after)).toEqual(['c2:c', 'c1:a,b']);
    expect(reorderRequest(chapters, after)).toEqual({ kind: 'chapters', chapterIds: ['c2', 'c1'] });
  });

  it('moves a video inside its chapter', () => {
    const after = moveVideo(chapters, 'b', 'c1', 0);
    expect(titles(after)).toEqual(['c1:b,a', 'c2:c']);
    expect(reorderRequest(chapters, after)).toEqual({
      kind: 'videos',
      chapterId: 'c1',
      videoIds: ['b', 'a'],
    });
  });

  it('moves a video to another chapter with its in-video quizzes, and orders the receiving chapter', () => {
    const after = moveVideo(chapters, 'a', 'c2', 1);
    expect(titles(after)).toEqual(['c1:b', 'c2:c,a']);
    expect(after[0]?.quizzes.map((q) => q.id)).toEqual(['end']);
    expect(after[1]?.quizzes).toMatchObject([{ id: 'qa', chapterId: 'c2' }]);
    expect(after[1]?.videos[1]?.chapterId).toBe('c2');
    expect(reorderRequest(chapters, after)).toEqual({
      kind: 'videos',
      chapterId: 'c2',
      videoIds: ['c', 'a'],
    });
  });

  it('asks nothing when the drop changed nothing', () => {
    expect(reorderRequest(chapters, moveVideo(chapters, 'a', 'c1', 0))).toBeNull();
    expect(reorderRequest(chapters, moveChapter(chapters, 'c1', 'c1'))).toBeNull();
  });

  it('ignores unknown ids', () => {
    expect(moveChapter(chapters, 'zz', 'c1')).toBe(chapters);
    expect(moveVideo(chapters, 'zz', 'c1', 0)).toBe(chapters);
  });
});

describe('renamedTitle', () => {
  it.each([
    ['  Jointures ', 'Premières requêtes', 'Jointures'],
    ['Jointures', 'Jointures', null],
    ['   ', 'Jointures', null],
  ])('%j from %j → %j', (input, current, expected) => {
    expect(renamedTitle(input, current)).toBe(expected);
  });
});

describe('settings', () => {
  const base = course();

  it('is dirty only when a field changed', () => {
    expect(isDirty(base, { title: base.title, description: base.description })).toBe(false);
    expect(isDirty(base, { title: 'SQL', description: base.description })).toBe(true);
  });

  it('sends only the changed, trimmed fields', () => {
    expect(settingsBody(base, { title: ' SQL ', description: base.description })).toEqual({
      title: 'SQL',
    });
    expect(settingsBody(base, { title: base.title, description: 'Autre' })).toEqual({
      description: 'Autre',
    });
  });

  it('requires a title and a description', () => {
    expect(settingsErrors({ title: ' ', description: '' })).toEqual({
      title: 'Le titre est obligatoire.',
      description: 'La description est obligatoire.',
    });
    expect(settingsErrors({ title: 'SQL', description: 'x' })).toEqual({});
  });

  it('reads server errors on the settings fields', () => {
    const problem = {
      code: 'validation_failed',
      errors: [
        { path: 'body.description', message: 'Trop long' },
        { path: 'body.coverKey', message: 'x' },
      ],
    };
    expect(serverSettingsErrors(problem)).toEqual({ description: 'Trop long' });
    expect(serverSettingsErrors(null)).toEqual({});
  });
});
