import type {
  AdminChapter,
  AdminCourse,
  AdminQuiz,
  AdminUpdateCourseRequest,
  CourseStatus,
  Problem,
  PublishBlocker,
  VideoStatus,
} from '@univerwin/contracts/types';
import { formatClock } from '../courses/next-action';

const plural = (count: number, one: string, many: string) => `${count} ${count <= 1 ? one : many}`;

export const chapterAnchor = (id: string) => `chapter-${id}`;
export const videoAnchor = (id: string) => `video-${id}`;

/** "3 vidéos · 1 quiz", "1 vidéo · fin de chapitre" (board 10). */
export function chapterSummary(chapter: AdminChapter): string {
  const inVideo = chapter.quizzes.filter((quiz) => quiz.placement === 'in_video').length;
  const hasEnd = chapter.quizzes.some((quiz) => quiz.placement === 'chapter_end');
  return [
    plural(chapter.videos.length, 'vidéo', 'vidéos'),
    inVideo > 0 && plural(inVideo, 'quiz', 'quiz'),
    hasEnd && 'fin de chapitre',
  ]
    .filter(Boolean)
    .join(' · ');
}

/** "Quiz à 2:40 · 2 questions" or "Quiz de fin de chapitre · 3 questions". */
export function quizLine(quiz: AdminQuiz): string {
  const where =
    quiz.placement === 'in_video' && quiz.atSecond !== null
      ? `Quiz à ${formatClock(quiz.atSecond)}`
      : 'Quiz de fin de chapitre';
  return `${where} · ${plural(quiz.questions.length, 'question', 'questions')}`;
}

export const quizMeta = (quiz: AdminQuiz): string =>
  `${quiz.required ? 'requis' : 'facultatif'} · seuil ${quiz.passScore} %`;

/** The API's publish gate (P-04), computed from the tree so blockers show before the click. */
export function publishBlockers(chapters: AdminChapter[]): PublishBlocker[] {
  if (chapters.length === 0) return [{ reason: 'course_empty' }];
  return chapters.flatMap((chapter): PublishBlocker[] => {
    if (chapter.videos.length === 0 && chapter.quizzes.length === 0) {
      return [{ reason: 'chapter_empty', chapterId: chapter.id }];
    }
    return chapter.videos
      .filter((video) => video.status !== 'ready')
      .map((video) => ({ reason: 'video_not_ready', chapterId: chapter.id, videoId: video.id }));
  });
}

const notReady: Record<Exclude<VideoStatus, 'ready'>, string> = {
  uploading: "est en cours d'envoi",
  processing: 'est en traitement',
  failed: 'a échoué : renvoyez le fichier',
};

export type BlockerItem = { text: string; anchor: string | null };

/** A5: what to fix, in words, and where it is on the page. */
export function blockerItem(blocker: PublishBlocker, chapters: AdminChapter[]): BlockerItem {
  if (blocker.reason === 'course_empty')
    return { text: 'Ajoutez un premier chapitre', anchor: null };
  if (blocker.reason === 'chapter_empty') {
    const chapter = chapters.find(({ id }) => id === blocker.chapterId);
    return {
      text: `« ${chapter?.title ?? 'Un chapitre'} » est vide : ajoutez une vidéo`,
      anchor: blocker.chapterId ? chapterAnchor(blocker.chapterId) : null,
    };
  }
  const video = chapters
    .flatMap((chapter) => chapter.videos)
    .find(({ id }) => id === blocker.videoId);
  const status = video && video.status !== 'ready' ? video.status : 'processing';
  return {
    text: `« ${video?.title ?? 'Une vidéo'} » ${notReady[status]}`,
    anchor: blocker.videoId ? videoAnchor(blocker.videoId) : null,
  };
}

export const blockersTitle = (count: number) =>
  `Publication possible quand tout est prêt · ${plural(count, 'point', 'points')}`;

export type StatusAction = 'publish' | 'republish' | 'archive';

/** A-04: draft → published → archived, and archived → published. */
export const statusAction: Record<CourseStatus, StatusAction> = {
  draft: 'publish',
  published: 'archive',
  archived: 'republish',
};

/** Menu hint under "Publier" / "Republier": why it is blocked, or what it does. */
export function publishHint(action: 'publish' | 'republish', blockers: number): string {
  if (blockers > 0) return `${plural(blockers, 'point', 'points')} à régler avant`;
  return action === 'publish' ? 'Visible dans le catalogue' : 'De retour dans le catalogue';
}

function moveItem<T>(items: T[], from: number, to: number): T[] {
  const next = items.filter((_, index) => index !== from);
  const item = items[from];
  if (item === undefined) return items;
  next.splice(to, 0, item);
  return next;
}

export function moveChapter(chapters: AdminChapter[], id: string, overId: string): AdminChapter[] {
  const from = chapters.findIndex((chapter) => chapter.id === id);
  const to = chapters.findIndex((chapter) => chapter.id === overId);
  return from < 0 || to < 0 ? chapters : moveItem(chapters, from, to);
}

export const chapterOfVideo = (chapters: AdminChapter[], videoId: string) =>
  chapters.find((chapter) => chapter.videos.some((video) => video.id === videoId));

/** Puts the video at `index` of the target chapter; its in-video quizzes go with it (A6). */
export function moveVideo(
  chapters: AdminChapter[],
  videoId: string,
  chapterId: string,
  index: number,
): AdminChapter[] {
  const source = chapterOfVideo(chapters, videoId);
  const video = source?.videos.find(({ id }) => id === videoId);
  if (!source || !video) return chapters;
  const quizzes = source.quizzes.filter((quiz) => quiz.videoId === videoId);
  return chapters.map((chapter) => {
    if (chapter.id !== source.id && chapter.id !== chapterId) return chapter;
    const videos = chapter.videos.filter(({ id }) => id !== videoId);
    const kept = chapter.quizzes.filter((quiz) => quiz.videoId !== videoId);
    if (chapter.id !== chapterId) return { ...chapter, videos, quizzes: kept };
    videos.splice(index, 0, { ...video, chapterId });
    return { ...chapter, videos, quizzes: [...kept, ...quizzes.map((q) => ({ ...q, chapterId }))] };
  });
}

export type ReorderRequest =
  | { kind: 'chapters'; chapterIds: string[] }
  | { kind: 'videos'; chapterId: string; videoIds: string[] };

const ids = (items: { id: string }[]) => items.map(({ id }) => id);
const sameIds = (a: { id: string }[], b: { id: string }[] = []) => ids(a).join() === ids(b).join();

/** The one API call that saves a drop, or null when nothing moved. */
export function reorderRequest(
  before: AdminChapter[],
  after: AdminChapter[],
): ReorderRequest | null {
  if (!sameIds(before, after)) return { kind: 'chapters', chapterIds: ids(after) };
  // A video moved in from another chapter: the receiving chapter's order moves it (06b).
  const target =
    after.find((chapter, i) =>
      chapter.videos.some((video) => !before[i]?.videos.some(({ id }) => id === video.id)),
    ) ?? after.find((chapter, i) => !sameIds(chapter.videos, before[i]?.videos));
  return target ? { kind: 'videos', chapterId: target.id, videoIds: ids(target.videos) } : null;
}

/** Trimmed new title, or null when there is nothing to save. */
export function renamedTitle(input: string, current: string): string | null {
  const title = input.trim();
  return title && title !== current ? title : null;
}

export type SettingsDraft = { title: string; description: string };
export type SettingsErrors = Partial<Record<keyof SettingsDraft, string>>;

export const settingsDraft = (course: AdminCourse): SettingsDraft => ({
  title: course.title,
  description: course.description,
});

export const isDirty = (course: AdminCourse, draft: SettingsDraft): boolean =>
  draft.title !== course.title || draft.description !== course.description;

export function settingsErrors(draft: SettingsDraft): SettingsErrors {
  const errors: SettingsErrors = {};
  if (!draft.title.trim()) errors.title = 'Le titre est obligatoire.';
  if (!draft.description.trim()) errors.description = 'La description est obligatoire.';
  return errors;
}

/** Only the changed fields go to PATCH. */
export function settingsBody(course: AdminCourse, draft: SettingsDraft): AdminUpdateCourseRequest {
  const body: AdminUpdateCourseRequest = {};
  if (draft.title.trim() !== course.title) body.title = draft.title.trim();
  if (draft.description.trim() !== course.description) body.description = draft.description.trim();
  return body;
}

/** Server `validation_failed` issues on the settings fields. */
export function serverSettingsErrors(error: unknown): SettingsErrors {
  const issues = (error as Partial<Problem> | null)?.errors ?? [];
  const errors: SettingsErrors = {};
  for (const field of ['title', 'description'] as const) {
    const issue = issues.find(({ path }) => path === `body.${field}`);
    if (issue) errors[field] = issue.message;
  }
  return errors;
}
