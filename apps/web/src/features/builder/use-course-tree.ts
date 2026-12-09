import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  adminGetCourseQueryKey,
  adminListCoursesInfiniteQueryKey,
  adminReorderChaptersMutation,
  adminReorderVideosMutation,
} from '@univerwin/contracts/query';
import type { AdminChapter, AdminCourse } from '@univerwin/contracts/types';
import { toasts } from '../../ui/toast-store';
import { reorderRequest } from './builder-logic';

export const courseKey = (courseId: string) => adminGetCourseQueryKey({ path: { courseId } });

/** Refetch the tree (and the admin list, whose rows show titles and statuses). */
export function useRefreshCourse(courseId: string) {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: courseKey(courseId) });
    void queryClient.invalidateQueries({ queryKey: adminListCoursesInfiniteQueryKey() });
  };
}

/** Optimistic reorder: the tree moves at once and goes back, with a toast, if the API refuses. */
export function useReorder(course: AdminCourse) {
  const queryClient = useQueryClient();
  const chapters = useMutation(adminReorderChaptersMutation());
  const videos = useMutation(adminReorderVideosMutation());
  const key = courseKey(course.id);

  return (after: AdminChapter[]) => {
    const request = reorderRequest(course.chapters, after);
    if (!request) return;
    void queryClient.cancelQueries({ queryKey: key });
    queryClient.setQueryData(key, { ...course, chapters: after });
    const handlers = {
      onError: (error: unknown) => {
        queryClient.setQueryData(key, course);
        toasts.showProblem(error);
      },
      onSettled: () => void queryClient.invalidateQueries({ queryKey: key }),
    };
    if (request.kind === 'chapters') {
      chapters.mutate(
        { path: { courseId: course.id }, body: { chapterIds: request.chapterIds } },
        handlers,
      );
    } else {
      videos.mutate(
        { path: { chapterId: request.chapterId }, body: { videoIds: request.videoIds } },
        handlers,
      );
    }
  };
}
