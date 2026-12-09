import type { PublishBlocker } from '../../shared/errors/app-error.js';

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
