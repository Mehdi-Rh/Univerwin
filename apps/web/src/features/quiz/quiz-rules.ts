import type {
  LearnerAnswer,
  LearnerOutlineChapter,
  LearnerOutlineQuiz,
  LearnerAttemptResult,
  LearnerQuestion,
  LearnerQuiz,
  LearnerQuizMarker,
} from '@univerwin/contracts/types';
import { formatClock } from '../courses/next-action';

/** Ticked option ids per question id. */
export type Answers = Readonly<Record<string, readonly string[]>>;

/** One submit intent: the answers it sends and the `Idempotency-Key` that goes with them. */
export type SubmitIntent = { signature: string; key: string };

/** Ticks or unticks one option. */
export function toggleOption(answers: Answers, questionId: string, optionId: string): Answers {
  const ticked = answers[questionId] ?? [];
  return {
    ...answers,
    [questionId]: ticked.includes(optionId)
      ? ticked.filter((id) => id !== optionId)
      : [...ticked, optionId],
  };
}

/** L13: null when every question has an answer, otherwise why "Valider" is disabled. */
export function submitBlocker(questions: readonly LearnerQuestion[], answers: Answers) {
  if (questions.every((question) => (answers[question.id]?.length ?? 0) > 0)) return null;
  return questions.length === 1
    ? 'Choisissez au moins une réponse'
    : 'Répondez à chaque question pour valider';
}

/** Request body answers, in the quiz's own question and option order. */
export const toAnswers = (
  questions: readonly LearnerQuestion[],
  answers: Answers,
): LearnerAnswer[] =>
  questions.map((question) => ({
    questionId: question.id,
    optionIds: question.options
      .map((option) => option.id)
      .filter((id) => answers[question.id]?.includes(id)),
  }));

/**
 * 17: same answers sent again (a retry of the same click) keep their key, so the server
 * replays its answer; other answers are a new attempt with a new key.
 */
export function submitIntent(
  previous: SubmitIntent | null,
  answers: readonly LearnerAnswer[],
  newKey: () => string,
): SubmitIntent {
  const signature = JSON.stringify(answers);
  return previous?.signature === signature ? previous : { signature, key: newKey() };
}

/** Board 5: "Quiz · 4:10 · requis" / "Quiz de fin de chapitre · requis · seuil 70 %". */
export function quizEyebrow(quiz: LearnerQuiz): string {
  const need = quiz.required ? 'requis' : 'facultatif';
  return quiz.placement === 'in_video'
    ? `Quiz · ${formatClock(quiz.atSecond ?? 0)} · ${need}`
    : `Quiz de fin de chapitre · ${need} · seuil ${quiz.passScore} %`;
}

export type Headline = { passed: boolean; title: string; detail: string };

/** Feedback title and text (boards 5, 6; L14 for a failed in-video quiz). */
export function resultHeadline(quiz: LearnerQuiz, result: LearnerAttemptResult): Headline {
  const inVideo = quiz.placement === 'in_video';
  if (result.passed) {
    return {
      passed: true,
      title: `Réussi · ${result.score} %`,
      detail: inVideo
        ? "La vidéo reprend où vous l'avez laissée."
        : 'Chapitre terminé. Meilleur score enregistré.',
    };
  }
  if (inVideo) {
    return {
      passed: false,
      title: `Pas encore réussi · ${result.score} %`,
      detail: quiz.required
        ? 'Vous pouvez continuer la vidéo ; ce quiz est requis pour le certificat, réessayez quand vous voulez.'
        : 'Vous pouvez continuer la vidéo ; réessayez quand vous voulez.',
    };
  }
  return {
    passed: false,
    title: `Pas encore réussi · ${result.score} % (${quiz.passScore} % requis)`,
    detail: quiz.required
      ? 'Ce quiz est requis pour le certificat. Revoyez le chapitre si besoin, puis réessayez.'
      : 'Revoyez le chapitre si besoin, puis réessayez.',
  };
}

/** Right/wrong per question, in quiz order; never which option was right (A-25). */
export const questionResults = (quiz: LearnerQuiz, result: LearnerAttemptResult) =>
  quiz.questions.map((question, index) => ({
    id: question.id,
    text: `${index + 1}. ${question.prompt}`,
    correct: result.questions.find((item) => item.questionId === question.id)?.correct ?? false,
  }));

/** After a submit the player no longer stops at this quiz (A-24, L9). */
export const markSubmitted = (markers: readonly LearnerQuizMarker[], quizId: string) =>
  markers.map((marker) => (marker.quizId === quizId ? { ...marker, submitted: true } : marker));

export type QuizPlace = {
  chapter: LearnerOutlineChapter;
  chapterNumber: number;
  quiz: LearnerOutlineQuiz;
};

/** The quiz of the page inside the course outline, or null when it is not part of it. */
export function findQuiz(chapters: LearnerOutlineChapter[], quizId: string): QuizPlace | null {
  for (const [index, chapter] of chapters.entries()) {
    const quiz = chapter.quizzes.find((item) => item.id === quizId);
    if (quiz) return { chapter, chapterNumber: index + 1, quiz };
  }
  return null;
}

/** Where to go after an end-of-chapter quiz: the next chapter's first video, or the course page. */
export function afterChapter(
  courseId: string,
  chapters: LearnerOutlineChapter[],
  chapterId: string,
) {
  const index = chapters.findIndex((chapter) => chapter.id === chapterId);
  const video = chapters.slice(index + 1).find((chapter) => chapter.videos.length > 0)?.videos[0];
  return video
    ? { label: 'Chapitre suivant', to: `/courses/${courseId}/videos/${video.id}` }
    : { label: 'Voir la formation', to: `/courses/${courseId}` };
}
