import type { PublishBlocker, ValidationIssue } from '../../shared/errors/app-error.js';

export type CourseStatus = 'draft' | 'published' | 'archived';

export interface ChapterContent {
  id: string;
  videos: { id: string; status: string }[];
  quizCount: number;
}

// A-04: draft → published → archived, and archived → published again; never back to draft.
export function canPublish(status: CourseStatus): boolean {
  return status !== 'published';
}

export function canArchive(status: CourseStatus): boolean {
  return status === 'published';
}

// §3.3, P-04: everything that stops a publish, in display order; empty when the course can go live.
export function publishBlockers(chapters: ChapterContent[]): PublishBlocker[] {
  if (chapters.length === 0) return [{ reason: 'course_empty' }];
  return chapters.flatMap((chapter): PublishBlocker[] => {
    if (chapter.videos.length === 0 && chapter.quizCount === 0) {
      return [{ reason: 'chapter_empty', chapterId: chapter.id }];
    }
    return chapter.videos
      .filter((video) => video.status !== 'ready')
      .map((video) => ({ reason: 'video_not_ready', chapterId: chapter.id, videoId: video.id }));
  });
}

// Cover objects live under the course's own prefix, so a course can't point at another one's file.
export function coverKeyPrefix(courseId: string): string {
  return `courses/${courseId}/cover/`;
}

export function isCoverKeyOf(courseId: string, key: string): boolean {
  return key.startsWith(coverKeyPrefix(courseId)) && !key.split('/').includes('..');
}

// 06b caps on the course tree, checked on create (limit_reached 409).
export const MAX_CHAPTERS_PER_COURSE = 50;
export const MAX_VIDEOS_PER_CHAPTER = 50;
export const MAX_QUIZZES_PER_CHAPTER = 20;
export const MAX_QUESTIONS_PER_QUIZ = 50;

// A reorder must list every current id exactly once and nothing else (order_mismatch otherwise).
export function isExactOrder(given: string[], current: string[]): boolean {
  const givenSet = new Set(given);
  return (
    givenSet.size === given.length &&
    given.length === current.length &&
    current.every((id) => givenSet.has(id))
  );
}

export interface QuizPlacement {
  placement: 'in_video' | 'chapter_end';
  videoId: string | null;
  atSecond: number | null;
}

// PATCH: switching to chapter_end drops the video; staying in_video keeps what the body leaves out.
export function mergePlacement(
  current: QuizPlacement,
  change: { placement?: QuizPlacement['placement']; videoId?: string; atSecond?: number },
): QuizPlacement {
  const placement = change.placement ?? current.placement;
  const keep = placement === 'in_video' && current.placement === 'in_video';
  return {
    placement,
    videoId: change.videoId ?? (keep ? current.videoId : null),
    atSecond: change.atSecond ?? (keep ? current.atSecond : null),
  };
}

// In-video needs a video and a second; end-of-chapter takes neither (06a CHECK, said as 422 first).
export function placementIssues({
  placement,
  videoId,
  atSecond,
}: QuizPlacement): ValidationIssue[] {
  const inVideo = placement === 'in_video';
  const message = inVideo
    ? 'Required for an in-video quiz.'
    : 'Not allowed for an end-of-chapter quiz.';
  return [
    ...((videoId === null) === inVideo ? [{ path: 'body.videoId', message }] : []),
    ...((atSecond === null) === inVideo ? [{ path: 'body.atSecond', message }] : []),
  ];
}

// FR-ADM-6: the quiz must show while the video still plays.
export function isWithinVideo(atSecond: number, durationSeconds: number): boolean {
  return atSecond < durationSeconds;
}

// A-08: at least one correct option (the contract already asks for 2–10 options).
export function hasCorrectOption(options: { isCorrect: boolean }[]): boolean {
  return options.some((option) => option.isCorrect);
}
