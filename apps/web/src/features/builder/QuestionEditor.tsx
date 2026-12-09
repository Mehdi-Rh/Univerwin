import {
  closestCorners,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type UniqueIdentifier,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, Info, Plus, Trash2, X } from 'lucide-react';
import { Button } from '../../ui/Button';
import { cx } from '../../ui/cx';
import { announcements, instructions } from './BuilderTree';
import {
  blankOption,
  blankQuestion,
  MAX_OPTIONS,
  MAX_QUESTIONS,
  moveQuestion,
  OPTION_MAX,
  PROMPT_MAX,
  type OptionDraft,
  type QuestionDraft,
  type QuizDraft,
} from './quiz-form';

type Props = {
  draft: QuizDraft;
  onChange: (draft: QuizDraft) => void;
  issues: Record<string, string[]>;
  /** A10 note for questions learners already answered, or null. */
  history: string | null;
};

const iconButton =
  'inline-flex size-10 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40';

/** Board 11: questions with their options, reorderable by drag (mouse or keyboard, A9). */
export function QuestionEditor({ draft, onChange, issues, history }: Props) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const name = (id: UniqueIdentifier) =>
    `question ${draft.questions.findIndex((q) => q.key === id) + 1}`;

  const setQuestion = (key: string, change: (question: QuestionDraft) => QuestionDraft) =>
    onChange({
      ...draft,
      questions: draft.questions.map((q) => (q.key === key ? change(q) : q)),
    });

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-[15px] font-semibold">Questions · {draft.questions.length}</h3>
        <span className="text-xs text-slate-600">Glisser pour réordonner</span>
      </div>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        accessibility={{
          announcements: announcements(name),
          screenReaderInstructions: instructions,
        }}
        onDragEnd={({ active, over }) => {
          if (over && active.id !== over.id) {
            onChange(moveQuestion(draft, String(active.id), String(over.id)));
          }
        }}
      >
        <SortableContext
          items={draft.questions.map((q) => q.key)}
          strategy={verticalListSortingStrategy}
        >
          {draft.questions.map((question, index) => (
            <QuestionCard
              key={question.key}
              question={question}
              number={index + 1}
              issues={issues[question.key] ?? []}
              history={question.id ? history : null}
              onChange={(change) => setQuestion(question.key, change)}
              onRemove={() =>
                onChange({
                  ...draft,
                  questions: draft.questions.filter((q) => q.key !== question.key),
                })
              }
            />
          ))}
        </SortableContext>
      </DndContext>
      <div>
        <Button
          variant="secondary"
          disabled={draft.questions.length >= MAX_QUESTIONS}
          onClick={() => onChange({ ...draft, questions: [...draft.questions, blankQuestion()] })}
        >
          <Plus aria-hidden="true" className="size-4.5" />
          Question
        </Button>
      </div>
    </div>
  );
}

type CardProps = {
  question: QuestionDraft;
  number: number;
  issues: string[];
  history: string | null;
  onChange: (change: (question: QuestionDraft) => QuestionDraft) => void;
  onRemove: () => void;
};

function QuestionCard({ question, number, issues, history, onChange, onRemove }: CardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: question.key, attributes: { roleDescription: 'question déplaçable' } });

  const setOption = (key: string, change: Partial<OptionDraft>) =>
    onChange((q) => ({
      ...q,
      options: q.options.map((o) => (o.key === key ? { ...o, ...change } : o)),
    }));

  return (
    <section
      ref={setNodeRef}
      aria-label={`Question ${number}`}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cx(
        'flex flex-col gap-2.5 rounded-xl border bg-white p-3.5',
        issues.length > 0 ? 'border-rose-600' : 'border-slate-200',
        isDragging && 'relative z-10 shadow-pop',
      )}
    >
      <div className="flex items-center gap-1.5">
        <button
          ref={setActivatorNodeRef}
          type="button"
          {...attributes}
          {...listeners}
          aria-label={`Déplacer la question ${number}`}
          className="inline-flex h-10 w-7 shrink-0 cursor-grab touch-none items-center justify-center rounded text-slate-500 hover:text-slate-900"
        >
          <GripVertical aria-hidden="true" className="size-4.5" />
        </button>
        <span className="flex-1 text-[13px] font-semibold text-slate-600">Question {number}</span>
        <button
          type="button"
          aria-label={`Supprimer la question ${number}`}
          onClick={onRemove}
          className={iconButton}
        >
          <Trash2 aria-hidden="true" className="size-4.5" />
        </button>
      </div>
      <input
        value={question.prompt}
        maxLength={PROMPT_MAX}
        aria-label={`Énoncé de la question ${number}`}
        placeholder="Énoncé de la question"
        onChange={(event) => onChange((q) => ({ ...q, prompt: event.target.value }))}
        className="min-h-11 w-full rounded-lg border border-border-strong bg-white px-3 text-[15px] font-medium"
      />
      {history && (
        <p className="flex items-center gap-2 rounded-lg bg-indigo-50 px-2.5 py-2 text-[13px] text-indigo-800">
          <Info aria-hidden="true" className="size-4 shrink-0" />
          {history}
        </p>
      )}
      {question.options.map((option, index) => (
        <div key={option.key} className="flex items-center gap-2">
          <label
            className={cx(
              'inline-flex min-h-11 items-center gap-1.5 text-[13px] whitespace-nowrap',
              option.isCorrect ? 'text-emerald-700' : 'text-slate-600',
            )}
          >
            <input
              type="checkbox"
              checked={option.isCorrect}
              aria-label={`Bonne réponse : option ${index + 1} de la question ${number}`}
              onChange={(event) => setOption(option.key, { isCorrect: event.target.checked })}
              className="size-4.5 accent-emerald-600"
            />
            <span aria-hidden="true">Bonne réponse</span>
          </label>
          <input
            value={option.label}
            maxLength={OPTION_MAX}
            aria-label={`Option ${index + 1} de la question ${number}`}
            onChange={(event) => setOption(option.key, { label: event.target.value })}
            className={cx(
              'min-h-11 min-w-0 flex-1 rounded-lg border bg-white px-3 text-[15px]',
              issues.length > 0 && !option.label.trim()
                ? 'border-rose-600'
                : 'border-border-strong',
            )}
          />
          <button
            type="button"
            aria-label={`Retirer l'option ${index + 1} de la question ${number}`}
            onClick={() =>
              onChange((q) => ({ ...q, options: q.options.filter((o) => o.key !== option.key) }))
            }
            className={iconButton}
          >
            <X aria-hidden="true" className="size-4.5" />
          </button>
        </div>
      ))}
      <div>
        <button
          type="button"
          disabled={question.options.length >= MAX_OPTIONS}
          onClick={() => onChange((q) => ({ ...q, options: [...q.options, blankOption()] }))}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-indigo-600 hover:bg-indigo-50 disabled:text-slate-500"
        >
          <Plus aria-hidden="true" className="size-4" />
          Option
        </button>
      </div>
      {issues.length > 0 && (
        <div role="alert">
          <ul className="list-disc rounded-lg bg-rose-50 py-2 ps-7 pe-2.5 text-[13px] leading-5 text-rose-700">
            {issues.map((issue) => (
              <li key={issue}>{issue}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
