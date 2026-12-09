import type { LearnerContinueVideo, LearnerTakeQuiz } from '@univerwin/contracts/types';

export type NextAction = LearnerContinueVideo | LearnerTakeQuiz;

type Remaining = { remainingVideos: number; remainingRequiredQuizzes: number };

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** 242 → "4:02", 3725 → "62:05". */
export function formatClock(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

/** Deep link: the video at the second to resume from (`?t=`), or the quiz. */
export function nextActionPath(courseId: string, action: NextAction): string {
  const course = `/courses/${courseId}`;
  return action.kind === 'video'
    ? `${course}/videos/${action.videoId}?t=${Math.floor(action.resumeAt)}`
    : `${course}/quizzes/${action.quizId}`;
}

/** "Continuer : La boucle while à 4:02" / "Faire le quiz : Mots de passe". */
export function nextActionLabel(action: NextAction): string {
  return action.kind === 'video'
    ? `Continuer : ${action.title}${action.resumeAt > 0 ? ` à ${formatClock(action.resumeAt)}` : ''}`
    : `Faire le quiz : ${action.title}`;
}

/** What is left, in words (L3): "3 vidéos et 2 quiz requis". Null when nothing is left. */
export function remainingText({ remainingVideos, remainingRequiredQuizzes }: Remaining) {
  const parts = [
    remainingVideos > 0 ? plural(remainingVideos, 'vidéo', 'vidéos') : null,
    remainingRequiredQuizzes > 0
      ? `${plural(remainingRequiredQuizzes, 'quiz', 'quiz')} requis`
      : null,
  ].filter((part) => part !== null);
  return parts.length === 0 ? null : parts.join(' et ');
}
