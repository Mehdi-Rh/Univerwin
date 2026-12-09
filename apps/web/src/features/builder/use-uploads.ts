import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  adminCompleteVideoUploadMutation,
  adminCreateCoverUploadMutation,
  adminCreateVideoMutation,
  adminCreateVideoUploadMutation,
  adminUpdateCourseMutation,
} from '@univerwin/contracts/query';
import { useRef, useState } from 'react';
import { useUpload, type UploadProgress } from '../../api/useUpload';
import { toasts } from '../../ui/toast-store';
import { coverCheck, VIDEO_TYPE, videoRefusal, videoTitle } from './upload-rules';
import { courseKey, useRefreshCourse } from './use-course-tree';

export type VideoUpload = { videoId: string | null; progress: UploadProgress | null };
type Target = { videoId: string; uploadUrl: string };

const refused = (detail: string) => toasts.show({ tone: 'error', title: 'Fichier refusé', detail });

/** FR-ADM-5: presign (generated hooks), PUT with progress, then upload-complete. One at a time. */
export function useVideoUpload(courseId: string) {
  const queryClient = useQueryClient();
  const refreshList = useRefreshCourse(courseId);
  const create = useMutation(adminCreateVideoMutation());
  const renew = useMutation(adminCreateVideoUploadMutation());
  const complete = useMutation(adminCompleteVideoUploadMutation());
  const { upload, progress } = useUpload();
  const [videoId, setVideoId] = useState<string | null>(null);
  // Blocks a second drop before React re-renders.
  const running = useRef(false);

  const reload = () => queryClient.invalidateQueries({ queryKey: courseKey(courseId) });

  const send = async (file: File, presign: () => Promise<Target>) => {
    running.current = true;
    try {
      const target = await presign();
      setVideoId(target.videoId);
      void reload();
      await upload({ url: target.uploadUrl, file, contentType: VIDEO_TYPE });
      await complete.mutateAsync({ path: { videoId: target.videoId } });
    } catch (error) {
      toasts.showProblem(error);
    } finally {
      refreshList();
      await reload();
      setVideoId(null);
      running.current = false;
    }
  };

  const start = (file: File, presign: () => Promise<Target>) => {
    const refusal = videoRefusal(file);
    if (refusal) return refused(refusal);
    if (running.current) {
      return toasts.show({
        tone: 'info',
        title: 'Un envoi est déjà en cours',
        detail: 'Ajoutez la vidéo suivante quand il est terminé.',
      });
    }
    void send(file, presign);
  };

  const add = (chapterId: string, file: File) =>
    start(file, async () => {
      const created = await create.mutateAsync({
        path: { chapterId },
        body: { title: videoTitle(file.name) },
      });
      return { videoId: created.video.id, uploadUrl: created.uploadUrl };
    });

  const resend = (id: string, file: File) =>
    start(file, async () => {
      const target = await renew.mutateAsync({ path: { videoId: id } });
      return { videoId: id, uploadUrl: target.uploadUrl };
    });

  const state: VideoUpload = { videoId, progress };
  return { add, resend, state, busy: videoId !== null || create.isPending };
}

/** A3: the cover goes to storage, then its key is saved on the course at once. */
export function useCoverUpload(courseId: string) {
  const queryClient = useQueryClient();
  const refreshList = useRefreshCourse(courseId);
  const presign = useMutation(adminCreateCoverUploadMutation());
  const save = useMutation(adminUpdateCourseMutation());
  const { upload, progress } = useUpload();
  const [fileName, setFileName] = useState<string | null>(null);

  const send = async (file: File, contentType: 'image/jpeg' | 'image/png' | 'image/webp') => {
    setFileName(file.name);
    try {
      const target = await presign.mutateAsync({ path: { courseId }, body: { contentType } });
      await upload({ url: target.uploadUrl, file, contentType });
      const course = await save.mutateAsync({
        path: { courseId },
        body: { coverKey: target.key },
      });
      queryClient.setQueryData(courseKey(courseId), course);
      refreshList();
      toasts.show({ tone: 'success', title: 'Couverture mise à jour' });
    } catch (error) {
      toasts.showProblem(error);
    } finally {
      setFileName(null);
    }
  };

  const choose = (file: File) => {
    const check = coverCheck(file);
    if ('refusal' in check) return refused(check.refusal);
    if (fileName === null) void send(file, check.type);
  };

  return { choose, sending: fileName === null ? null : { fileName, progress } };
}
