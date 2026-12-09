import type {
  AdminChapter,
  AdminCreateQuizRequest,
  AdminQuestion,
  AdminQuestionInput,
  AdminQuiz,
  AdminUpdateQuizRequest,
  AdminVideo,
  Problem,
  QuizPlacement,
} from '@univerwin/contracts/types';
import { problemCode, problemMessage } from '../../api/problem-messages';
import { formatClock } from '../courses/next-action';

// 06b caps (task 13).
export const MAX_QUESTIONS = 50;
export const MAX_OPTIONS = 10;
export const PROMPT_MAX = 1000;
export const OPTION_MAX = 500;
export const DEFAULT_PASS_SCORE = 70;
export const TITLE_MAX = 200;

export type OptionDraft = { key: string; label: string; isCorrect: boolean };
export type QuestionDraft = {
  key: string;
  /** null until the question exists on the server. */
  id: string | null;
  prompt: string;
  options: OptionDraft[];
};
export type QuizDraft = {
  title: string;
  placement: QuizPlacement;
  videoId: string | null;
  /** What the admin typed, "m:ss" or seconds. */
  atText: string;
  passScore: number;
  required: boolean;
  questions: QuestionDraft[];
};

export const newKey = () => crypto.randomUUID();
export const blankOption = (): OptionDraft => ({ key: newKey(), label: '', isCorrect: false });
export const blankQuestion = (): QuestionDraft => ({
  key: newKey(),
  id: null,
  prompt: '',
  options: [blankOption(), blankOption()],
});

export const readyVideos = (chapter: AdminChapter): AdminVideo[] =>
  chapter.videos.filter((video) => video.status === 'ready');

/** Another end-of-chapter quiz exists (A-07: one per chapter). */
export const endQuizTaken = (chapter: AdminChapter, quizId: string | null): boolean =>
  chapter.quizzes.some((quiz) => quiz.placement === 'chapter_end' && quiz.id !== quizId);

/** A new quiz: from a video's menu it sits in that video, from the chapter it goes at the end if free. */
export function newQuizDraft(chapter: AdminChapter, videoId: string | null): QuizDraft {
  const inVideo = videoId !== null || endQuizTaken(chapter, null);
  return {
    title: '',
    placement: inVideo ? 'in_video' : 'chapter_end',
    videoId: videoId ?? readyVideos(chapter)[0]?.id ?? null,
    atText: '',
    passScore: DEFAULT_PASS_SCORE,
    required: true,
    questions: [blankQuestion()],
  };
}

const questionDraft = (question: AdminQuestion): QuestionDraft => ({
  key: question.id,
  id: question.id,
  prompt: question.prompt,
  options: question.options.map((option) => ({
    key: option.id,
    label: option.label,
    isCorrect: option.isCorrect,
  })),
});

export function quizDraft(quiz: AdminQuiz, chapter: AdminChapter): QuizDraft {
  return {
    title: quiz.title,
    placement: quiz.placement,
    videoId: quiz.videoId ?? readyVideos(chapter)[0]?.id ?? null,
    atText: quiz.atSecond === null ? '' : formatClock(quiz.atSecond),
    passScore: quiz.passScore,
    required: quiz.required,
    questions: quiz.questions.map(questionDraft),
  };
}

/** "2:40" or "160" → 160; anything else → null. */
export function parseClock(text: string): number | null {
  const value = text.trim();
  if (/^\d+$/.test(value)) return Number(value);
  const match = /^(\d+):([0-5]\d)$/.exec(value);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

/** Board 11: from 0:01 to the last whole second before the end (`atSecond < duration`). */
export const atSecondRange = (duration: number) => ({ min: 1, max: Math.ceil(duration) - 1 });

/** P-06: the scrub position, as a whole second inside the allowed range. */
export function placeAt(seconds: number, duration: number): number {
  const { min, max } = atSecondRange(duration);
  return Math.min(max, Math.max(min, Math.floor(seconds)));
}

export const rangeText = (duration: number) => {
  const { min, max } = atSecondRange(duration);
  return `entre ${formatClock(min)} et ${formatClock(max)}`;
};

export type QuizField = 'placement' | 'atSecond' | 'title' | 'questions';
export type QuizIssues = {
  fields: Partial<Record<QuizField, string>>;
  /** Messages per question key. */
  questions: Record<string, string[]>;
};

export function questionIssues(question: QuestionDraft): string[] {
  const issues: string[] = [];
  if (!question.prompt.trim()) issues.push("Écrivez l'énoncé.");
  if (question.options.length < 2) issues.push('Ajoutez au moins 2 options.');
  if (question.options.some((option) => !option.label.trim()))
    issues.push('Écrivez le texte de chaque option.');
  if (!question.options.some((option) => option.isCorrect))
    issues.push('Cochez au moins une bonne réponse.');
  return issues;
}

export type QuizContext = { videos: AdminVideo[]; endTaken: boolean };

/** Live validation (06c deep review 4): what blocks the save, field by field. */
export function quizIssues(draft: QuizDraft, context: QuizContext): QuizIssues {
  const fields: QuizIssues['fields'] = {};
  if (draft.placement === 'chapter_end' && context.endTaken) {
    fields.placement = 'Ce chapitre a déjà un quiz de fin.';
  }
  if (draft.placement === 'in_video') {
    const video = context.videos.find(({ id }) => id === draft.videoId);
    if (!video?.durationSeconds) fields.placement = 'Aucune vidéo prête dans ce chapitre.';
    else {
      const second = parseClock(draft.atText);
      const { min, max } = atSecondRange(video.durationSeconds);
      if (second === null || second < min || second > max) {
        fields.atSecond = `Choisissez un moment ${rangeText(video.durationSeconds)}.`;
      }
    }
  }
  if (draft.questions.length === 0) fields.questions = 'Ajoutez au moins une question.';
  const questions: QuizIssues['questions'] = {};
  for (const question of draft.questions) {
    const found = questionIssues(question);
    if (found.length > 0) questions[question.key] = found;
  }
  return { fields, questions };
}

const points = (count: number) => `${count} ${count === 1 ? 'point' : 'points'} à corriger`;

/** The reason shown beside "Enregistrer", or null when the quiz can be saved. */
export function saveReason(issues: QuizIssues, draft: QuizDraft): string | null {
  const fieldCount = Object.values(issues.fields).filter(Boolean).length;
  const inQuestions = draft.questions.filter((question) => issues.questions[question.key]);
  const count =
    fieldCount + inQuestions.reduce((sum, q) => sum + (issues.questions[q.key]?.length ?? 0), 0);
  if (count === 0) return null;
  const [only] = inQuestions;
  if (fieldCount === 0 && inQuestions.length === 1 && only) {
    return `${points(count)} dans la question ${draft.questions.indexOf(only) + 1}`;
  }
  return points(count);
}

/** The title is optional on the board but required by the API: a short default stands in. */
export function quizTitle(draft: QuizDraft): string {
  const title = draft.title.trim();
  if (title) return title;
  const second = parseClock(draft.atText);
  return draft.placement === 'in_video' && second !== null
    ? `Quiz à ${formatClock(second)}`
    : 'Quiz de fin de chapitre';
}

function placementBody(draft: QuizDraft) {
  if (draft.placement === 'chapter_end') return { placement: draft.placement };
  return {
    placement: draft.placement,
    videoId: draft.videoId ?? '',
    atSecond: parseClock(draft.atText) ?? 0,
  };
}

export const createQuizBody = (draft: QuizDraft): AdminCreateQuizRequest => ({
  title: quizTitle(draft),
  ...placementBody(draft),
  passScore: draft.passScore,
  required: draft.required,
});

/** Only what changed; a placement change sends the whole placement (13 entry). */
export function updateQuizBody(quiz: AdminQuiz, draft: QuizDraft): AdminUpdateQuizRequest {
  const body: AdminUpdateQuizRequest = {};
  const title = quizTitle(draft);
  if (title !== quiz.title) body.title = title;
  if (draft.passScore !== quiz.passScore) body.passScore = draft.passScore;
  if (draft.required !== quiz.required) body.required = draft.required;
  const placement = placementBody(draft);
  const moved =
    draft.placement !== quiz.placement ||
    ('videoId' in placement &&
      (placement.videoId !== quiz.videoId || placement.atSecond !== quiz.atSecond));
  return moved ? { ...body, ...placement } : body;
}

export const questionBody = (question: QuestionDraft): AdminQuestionInput => ({
  prompt: question.prompt.trim(),
  options: question.options.map((option) => ({
    label: option.label.trim(),
    isCorrect: option.isCorrect,
  })),
});

const sameQuestion = (saved: AdminQuestion, draft: QuestionDraft) =>
  JSON.stringify(questionBody(questionDraft(saved))) === JSON.stringify(questionBody(draft));

export type SaveStep =
  | { kind: 'createQuiz'; body: AdminCreateQuizRequest }
  | { kind: 'updateQuiz'; body: AdminUpdateQuizRequest }
  | { kind: 'deleteQuestion'; questionId: string }
  | { kind: 'updateQuestion'; key: string; questionId: string; body: AdminQuestionInput }
  | { kind: 'createQuestion'; key: string; body: AdminQuestionInput }
  /** Question keys in the wanted order; ids are known only once the new ones exist. */
  | { kind: 'reorder'; keys: string[] };

/**
 * The calls that turn `saved` (null for a new quiz) into the draft, in a safe order.
 * After a partial failure, the same function on the updated `saved` gives what is left.
 */
export function saveSteps(saved: AdminQuiz | null, draft: QuizDraft): SaveStep[] {
  const steps: SaveStep[] = [];
  if (!saved) steps.push({ kind: 'createQuiz', body: createQuizBody(draft) });
  else {
    const body = updateQuizBody(saved, draft);
    if (Object.keys(body).length > 0) steps.push({ kind: 'updateQuiz', body });
  }
  const savedQuestions = saved?.questions ?? [];
  const savedIds = new Set(savedQuestions.map(({ id }) => id));
  const keyById = new Map(
    draft.questions.flatMap((q) => (q.id && savedIds.has(q.id) ? [[q.id, q.key] as const] : [])),
  );
  for (const question of savedQuestions) {
    if (!keyById.has(question.id)) steps.push({ kind: 'deleteQuestion', questionId: question.id });
  }
  for (const question of draft.questions) {
    const before = savedQuestions.find(({ id }) => id === question.id);
    if (!before) {
      steps.push({ kind: 'createQuestion', key: question.key, body: questionBody(question) });
    } else if (!sameQuestion(before, question)) {
      steps.push({
        kind: 'updateQuestion',
        key: question.key,
        questionId: before.id,
        body: questionBody(question),
      });
    }
  }
  // The API appends new questions after the kept ones, which stay in their saved order.
  const serverOrder = [
    ...savedQuestions.flatMap(({ id }) => {
      const key = keyById.get(id);
      return key ? [key] : [];
    }),
    ...draft.questions.filter((q) => !q.id || !savedIds.has(q.id)).map((q) => q.key),
  ];
  const wanted = draft.questions.map((q) => q.key);
  if (wanted.length > 1 && wanted.join() !== serverOrder.join()) {
    steps.push({ kind: 'reorder', keys: wanted });
  }
  return steps;
}

/** `saved` after one step succeeded, so a retry does not repeat it. */
export function applyStep(
  saved: AdminQuiz | null,
  step: SaveStep,
  result: AdminQuiz | AdminQuestion | undefined,
): AdminQuiz | null {
  if (step.kind === 'createQuiz' || step.kind === 'updateQuiz') return result as AdminQuiz;
  if (!saved) return saved;
  if (step.kind === 'deleteQuestion') {
    return { ...saved, questions: saved.questions.filter(({ id }) => id !== step.questionId) };
  }
  if (step.kind === 'createQuestion') {
    return { ...saved, questions: [...saved.questions, result as AdminQuestion] };
  }
  if (step.kind === 'updateQuestion') {
    const updated = result as AdminQuestion;
    return {
      ...saved,
      questions: saved.questions.map((q) => (q.id === step.questionId ? updated : q)),
    };
  }
  return saved;
}

/** A question just created on the server keeps its card but now has an id. */
export const withQuestionId = (draft: QuizDraft, key: string, id: string): QuizDraft => ({
  ...draft,
  questions: draft.questions.map((q) => (q.key === key ? { ...q, id } : q)),
});

const quizFieldOf: Record<string, QuizField> = {
  'body.atSecond': 'atSecond',
  'body.videoId': 'atSecond',
  'body.placement': 'placement',
  'body.title': 'title',
};

/** A refused step as field errors, or null when it is not about a field (then a toast). */
export function serverIssues(error: unknown, step: SaveStep): QuizIssues | null {
  const code = problemCode(error);
  const quizStep = step.kind === 'createQuiz' || step.kind === 'updateQuiz';
  if (code === 'at_second_out_of_range' && quizStep) {
    return { fields: { atSecond: problemMessage(error).detail }, questions: {} };
  }
  if (code !== 'validation_failed') return null;
  const issues = (error as Partial<Problem> | null)?.errors ?? [];
  if (quizStep) {
    const fields: QuizIssues['fields'] = {};
    for (const issue of issues) {
      const field = quizFieldOf[issue.path];
      if (field) fields[field] = issue.message;
    }
    return Object.keys(fields).length > 0 ? { fields, questions: {} } : null;
  }
  if (step.kind === 'createQuestion' || step.kind === 'updateQuestion') {
    const messages = issues.map((issue) => issue.message);
    return { fields: {}, questions: { [step.key]: messages.length ? messages : ['Invalide.'] } };
  }
  return null;
}

export const mergeIssues = (a: QuizIssues, b: QuizIssues | null): QuizIssues =>
  b
    ? {
        fields: { ...a.fields, ...b.fields },
        questions: Object.fromEntries(
          [...new Set([...Object.keys(a.questions), ...Object.keys(b.questions)])].map((key) => [
            key,
            [...(a.questions[key] ?? []), ...(b.questions[key] ?? [])],
          ]),
        ),
      }
    : a;

/** A10: shown on questions learners already answered. */
export function historyNote(attempted: number): string | null {
  if (attempted <= 0) return null;
  return attempted === 1
    ? "1 apprenant a déjà répondu : ses tentatives gardent la version d'origine."
    : `${attempted} apprenants ont déjà répondu : leurs tentatives gardent la version d'origine.`;
}

export function drawerTitle(draft: QuizDraft, chapter: AdminChapter): string {
  if (draft.placement === 'chapter_end') return `Quiz de fin · « ${chapter.title} »`;
  const video = chapter.videos.find(({ id }) => id === draft.videoId);
  return video ? `Quiz · « ${video.title} »` : 'Quiz';
}

export function moveQuestion(draft: QuizDraft, key: string, overKey: string): QuizDraft {
  const from = draft.questions.findIndex((q) => q.key === key);
  const to = draft.questions.findIndex((q) => q.key === overKey);
  const moving = draft.questions[from];
  if (from < 0 || to < 0 || !moving) return draft;
  const questions = draft.questions.filter((q) => q.key !== key);
  questions.splice(to, 0, moving);
  return { ...draft, questions };
}
