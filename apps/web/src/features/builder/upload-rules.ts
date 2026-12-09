import type { AdminCourse, AdminCoverUploadRequest } from '@univerwin/contracts/types';
import type { UploadProgress } from '../../api/useUpload';
import { TITLE_MAX } from '../admin/new-course-logic';

// A-10: the same limits as the API, checked before any request.
export const VIDEO_TYPE = 'video/mp4';
const MB = 1024 * 1024;
export const MAX_VIDEO_BYTES = 500 * MB;
export const MAX_COVER_BYTES = 5 * MB;
export const COVER_ACCEPT = 'image/jpeg,image/png,image/webp';

type CoverType = AdminCoverUploadRequest['contentType'];
type FileInfo = Pick<File, 'name' | 'type' | 'size'>;

export const isMp4 = (file: FileInfo): boolean =>
  file.type === VIDEO_TYPE || (file.type === '' && /\.mp4$/i.test(file.name));

/** Why a video file is refused, or null when it may be sent. */
export function videoRefusal(file: FileInfo): string | null {
  if (!isMp4(file)) return 'Seuls les fichiers MP4 sont acceptés.';
  if (file.size > MAX_VIDEO_BYTES) return 'Fichier trop lourd : 500 Mo maximum.';
  return null;
}

const isCoverType = (type: string): type is CoverType => COVER_ACCEPT.split(',').includes(type);

/** The cover's content type, or the reason it is refused. */
export function coverCheck(file: FileInfo): { type: CoverType } | { refusal: string } {
  if (!isCoverType(file.type)) return { refusal: 'Formats acceptés : JPG, PNG ou WebP.' };
  if (file.size > MAX_COVER_BYTES) return { refusal: 'Image trop lourde : 5 Mo maximum.' };
  return { type: file.type };
}

/** "les_jointures-LEFT.mp4" → "les jointures LEFT". */
export function videoTitle(fileName: string): string {
  const title = fileName
    .replace(/\.[^.]*$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return title.slice(0, TITLE_MAX).trim() || 'Nouvelle vidéo';
}

export const uploadPercent = (progress: UploadProgress | null): number =>
  progress && progress.total > 0 ? Math.floor((progress.loaded * 100) / progress.total) : 0;

function timeLeft(seconds: number): string {
  if (seconds < 60) return 'quelques secondes restantes';
  const minutes = Math.ceil(seconds / 60);
  return `${minutes} min ${minutes > 1 ? 'restantes' : 'restante'}`;
}

/** Board 10: "186 / 300 Mo · 1 min restante" (one decimal under 10 Mo). */
export function uploadLine(progress: UploadProgress | null): string {
  if (!progress) return 'Préparation de l’envoi…';
  const digits = progress.total < 10 * MB ? 1 : 0;
  const mb = (bytes: number) =>
    new Intl.NumberFormat('fr-FR', { maximumFractionDigits: digits }).format(bytes / MB);
  const sizes = `${mb(progress.loaded)} / ${mb(progress.total)} Mo`;
  return progress.secondsLeft === null ? sizes : `${sizes} · ${timeLeft(progress.secondsLeft)}`;
}

// The worker writes English reasons (media/policies.ts probeVerdict); the UI speaks French.
const failureTexts: Record<string, string> = {
  'The file was not uploaded.': 'Fichier non reçu',
  'The file is larger than 500 MB.': 'Fichier trop lourd (plus de 500 Mo)',
  'The file is not a readable video.': 'Fichier illisible (pas une vidéo H.264)',
  'The file has no video stream.': 'Le fichier ne contient pas de vidéo',
  'The video has no duration.': 'Vidéo sans durée lisible',
};

export const failureText = (reason: string | null): string =>
  (reason && failureTexts[reason]) ?? 'Le traitement a échoué';

/** P-03: the tree is refetched every 2 s while a video is processing. */
export const hasProcessing = (course: AdminCourse | undefined): boolean =>
  course?.chapters.some((chapter) => chapter.videos.some((v) => v.status === 'processing')) ??
  false;
