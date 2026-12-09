import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';

export type UploadRequest = { url: string; file: File; contentType: string };
export type UploadProgress = { loaded: number; total: number; secondsLeft: number | null };

/** Seconds left at the average speed so far; null until one second has passed. */
export function secondsLeft(loaded: number, total: number, elapsedMs: number): number | null {
  if (loaded <= 0 || elapsedMs < 1000) return null;
  return Math.ceil(((total - loaded) * elapsedMs) / loaded / 1000);
}

/**
 * PUT the file straight to MinIO with the presigned URL (R-MD-01).
 * XMLHttpRequest because fetch reports no upload progress (P-02).
 */
export function putFile(
  { url, file, contentType }: UploadRequest,
  onProgress: (loaded: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    xhr.setRequestHeader('Content-Type', contentType);
    xhr.upload.onprogress = (event) => onProgress(event.loaded);
    // Storage refused the file (expired URL, wrong type): the API will say the same on complete.
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(Object.assign(new Error('Upload refused'), { code: 'upload_missing' }));
    xhr.onerror = () => reject(new TypeError('Upload failed'));
    xhr.onabort = xhr.onerror;
    xhr.send(file);
  });
}

/** One upload at a time with its progress; the presigned URL comes from a generated hook. */
export function useUpload() {
  const [progress, setProgress] = useState<UploadProgress | null>(null);
  const mutation = useMutation({
    mutationFn: (request: UploadRequest) => {
      const total = request.file.size;
      const started = performance.now();
      setProgress({ loaded: 0, total, secondsLeft: null });
      return putFile(request, (loaded) =>
        setProgress({
          loaded,
          total,
          secondsLeft: secondsLeft(loaded, total, performance.now() - started),
        }),
      );
    },
    onSettled: () => setProgress(null),
  });
  return { upload: mutation.mutateAsync, progress, isPending: mutation.isPending };
}
