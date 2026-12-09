import { useMutation, useQuery } from '@tanstack/react-query';
import {
  adminDeleteQuizMutation,
  adminGetCourseStatsOptions,
  adminGetVideoPreviewOptions,
} from '@univerwin/contracts/query';
import type {
  AdminChapter,
  AdminCourse,
  AdminQuiz,
  AdminVideo,
  QuizPlacement,
} from '@univerwin/contracts/types';
import { CircleAlert, CircleCheck, CircleX, Film, Flag, Trash2 } from 'lucide-react';
import { useId, useRef, useState, type FormEvent } from 'react';
import { Button } from '../../ui/Button';
import { cx } from '../../ui/cx';
import { Dialog } from '../../ui/Dialog';
import { Drawer } from '../../ui/Drawer';
import { Input, Select, Switch } from '../../ui/Field';
import { ErrorState, Skeleton } from '../../ui/States';
import { toasts } from '../../ui/toast-store';
import { formatClock } from '../courses/next-action';
import { QuestionEditor } from './QuestionEditor';
import {
  drawerTitle,
  endQuizTaken,
  historyNote,
  mergeIssues,
  newQuizDraft,
  parseClock,
  placeAt,
  quizDraft,
  quizIssues,
  quizTitle,
  rangeText,
  readyVideos,
  saveReason,
  serverIssues,
  TITLE_MAX,
  type QuizDraft,
  type QuizIssues,
} from './quiz-form';
import { useRefreshCourse } from './use-course-tree';
import { useQuizSave } from './use-quiz-save';

const FORM_ID = 'quiz-drawer';

type Props = {
  course: AdminCourse;
  chapter: AdminChapter;
  /** null for a new quiz. */
  quiz: AdminQuiz | null;
  /** The video whose menu opened the drawer (A8), or null. */
  videoId: string | null;
  open: boolean;
  onClose: () => void;
};

/** Board 11: place a quiz from the preview (P-06) and write its questions, validated as you type. */
export function QuizDrawer({ course, chapter, quiz, videoId, open, onClose }: Props) {
  const refresh = useRefreshCourse(course.id);
  const [saved, setSaved] = useState(quiz);
  const [draft, setDraft] = useState<QuizDraft>(() =>
    quiz ? quizDraft(quiz, chapter) : newQuizDraft(chapter, videoId),
  );
  const [server, setServer] = useState<QuizIssues | null>(null);
  const [confirming, setConfirming] = useState(false);
  const busy = useRef(false);
  const { save, pending } = useQuizSave(chapter.id);
  const remove = useMutation(adminDeleteQuizMutation());
  const stats = useQuery({
    ...adminGetCourseStatsOptions({ path: { courseId: course.id } }),
    enabled: open && saved !== null,
  });
  const reasonId = useId();

  const videos = readyVideos(chapter);
  const endTaken = endQuizTaken(chapter, saved?.id ?? null);
  const issues = mergeIssues(quizIssues(draft, { videos, endTaken }), server);
  const reason = saveReason(issues, draft);
  const attempted = stats.data?.quizzes.find((q) => q.quizId === saved?.id)?.attempted ?? 0;
  const video = videos.find(({ id }) => id === draft.videoId);

  const change = (next: QuizDraft) => {
    setDraft(next);
    setServer(null);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (reason || busy.current) return;
    busy.current = true;
    const outcome = await save(saved, draft);
    busy.current = false;
    refresh();
    if (outcome.ok) {
      toasts.show({ tone: 'success', title: saved ? 'Quiz enregistré' : 'Quiz ajouté' });
      return onClose();
    }
    setSaved(outcome.saved);
    setDraft(outcome.draft);
    const found = serverIssues(outcome.error, outcome.step);
    if (found) setServer(found);
    else toasts.showProblem(outcome.error);
  };

  const confirmDelete = () => {
    if (!saved) return;
    remove.mutate(
      { path: { quizId: saved.id } },
      {
        onSuccess: () => {
          toasts.show({ tone: 'success', title: 'Quiz supprimé' });
          setConfirming(false);
          refresh();
          onClose();
        },
        onError: (error) => {
          toasts.showProblem(error);
          setConfirming(false);
          refresh();
        },
      },
    );
  };

  return (
    <Drawer
      open={open}
      wide
      title={drawerTitle(draft, chapter)}
      onClose={onClose}
      footer={
        <>
          <span
            id={reasonId}
            className={cx(
              'flex flex-1 items-center gap-1.5 self-center text-[13px]',
              reason ? 'text-rose-700' : 'text-emerald-700',
            )}
          >
            {reason ? (
              <CircleAlert aria-hidden="true" className="size-4 shrink-0" />
            ) : (
              <CircleCheck aria-hidden="true" className="size-4 shrink-0" />
            )}
            {reason ?? 'Tout est valide'}
          </span>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button
            type="submit"
            form={FORM_ID}
            variant="primary"
            disabled={reason !== null}
            aria-describedby={reasonId}
            loading={pending}
          >
            Enregistrer
          </Button>
        </>
      }
    >
      <form
        id={FORM_ID}
        noValidate
        onSubmit={(event) => void submit(event)}
        className="flex flex-col gap-4.5"
      >
        <Placement
          value={draft.placement}
          inVideoDisabled={videos.length === 0}
          endDisabled={endTaken}
          error={issues.fields.placement}
          onChange={(placement) => change({ ...draft, placement })}
        />
        <Input
          label="Titre (facultatif)"
          value={draft.title}
          maxLength={TITLE_MAX}
          placeholder={quizTitle({ ...draft, title: '' })}
          error={issues.fields.title}
          onChange={(event) => change({ ...draft, title: event.target.value })}
        />
        {draft.placement === 'in_video' && videos.length > 1 && (
          <Select
            label="Vidéo"
            value={draft.videoId ?? ''}
            onChange={(event) => change({ ...draft, videoId: event.target.value })}
          >
            {videos.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
          </Select>
        )}
        {draft.placement === 'in_video' && video && (
          <VideoMoment
            key={video.id}
            video={video}
            atText={draft.atText}
            error={issues.fields.atSecond}
            onAt={(atText) => change({ ...draft, atText })}
          />
        )}
        {draft.placement === 'chapter_end' && (
          <p className="text-sm leading-[22px] text-slate-600">
            S'ouvre après la dernière vidéo du chapitre « {chapter.title} ». L'apprenant le voit
            verrouillé tant que les vidéos du chapitre ne sont pas terminées.
          </p>
        )}
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            <span>
              Seuil de réussite · <span className="tabular-nums">{draft.passScore} %</span>
            </span>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={draft.passScore}
              onChange={(event) => change({ ...draft, passScore: Number(event.target.value) })}
              className="h-6 accent-indigo-600"
            />
          </label>
          <Switch
            label="Requis pour le certificat"
            checked={draft.required}
            onChange={(event) => change({ ...draft, required: event.target.checked })}
            className="rounded-lg border border-slate-200 px-3 font-medium sm:mt-6"
          />
        </div>
        <QuestionEditor
          draft={draft}
          onChange={change}
          issues={issues.questions}
          history={historyNote(attempted)}
        />
        {issues.fields.questions && (
          <p className="text-[13px] text-rose-700">{issues.fields.questions}</p>
        )}
        {saved && (
          <Button
            variant="ghost"
            className="self-start text-rose-700 hover:bg-rose-50 hover:text-rose-800"
            onClick={() => setConfirming(true)}
          >
            <Trash2 aria-hidden="true" className="size-4.5" />
            Supprimer le quiz…
          </Button>
        )}
      </form>
      <Dialog
        open={confirming}
        tone="danger"
        title="Supprimer ce quiz ?"
        description="Il disparaît de la formation. Les tentatives des apprenants sont conservées."
        confirmLabel="Supprimer"
        loading={remove.isPending}
        onConfirm={confirmDelete}
        onCancel={() => setConfirming(false)}
      />
    </Drawer>
  );
}

type PlacementProps = {
  value: QuizPlacement;
  inVideoDisabled: boolean;
  endDisabled: boolean;
  error?: string;
  onChange: (placement: QuizPlacement) => void;
};

function Placement({ value, inVideoDisabled, endDisabled, error, onChange }: PlacementProps) {
  const name = useId();
  const choices = [
    { value: 'in_video', label: 'Pendant la vidéo', icon: Film, disabled: inVideoDisabled },
    { value: 'chapter_end', label: 'Fin de chapitre', icon: Flag, disabled: endDisabled },
  ] as const;
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-sm font-medium">Placement</legend>
      <div className="flex gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1">
        {choices.map((choice) => (
          <label
            key={choice.value}
            className={cx(
              'flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md text-sm font-medium text-slate-600',
              'has-checked:bg-white has-checked:text-slate-900 has-checked:shadow-card',
              'has-focus-visible:outline-2 has-focus-visible:outline-focus',
              'has-disabled:cursor-not-allowed has-disabled:text-slate-400',
            )}
          >
            <input
              type="radio"
              name={name}
              value={choice.value}
              checked={value === choice.value}
              disabled={choice.disabled}
              onChange={() => onChange(choice.value)}
              className="sr-only"
            />
            <choice.icon aria-hidden="true" className="size-4" />
            {choice.label}
          </label>
        ))}
      </div>
      {error && <FieldError text={error} />}
    </fieldset>
  );
}

function FieldError({ text, id }: { text: string; id?: string }) {
  return (
    <span id={id} className="inline-flex items-center gap-1 text-xs text-rose-700">
      <CircleX aria-hidden="true" className="size-3.5 shrink-0" />
      {text}
    </span>
  );
}

type MomentProps = {
  video: AdminVideo;
  atText: string;
  error?: string;
  onAt: (atText: string) => void;
};

/** P-06: scrub the preview, then "Placer le quiz ici"; the second stays editable. */
function VideoMoment({ video, atText, error, onAt }: MomentProps) {
  const duration = video.durationSeconds ?? 0;
  const preview = useQuery({
    ...adminGetVideoPreviewOptions({ path: { videoId: video.id } }),
    staleTime: 10 * 60 * 1000,
  });
  const [scrub, setScrub] = useState(() => parseClock(atText) ?? 0);
  const player = useRef<HTMLVideoElement>(null);
  const errorId = useId();

  const seek = (seconds: number) => {
    setScrub(seconds);
    if (player.current) player.current.currentTime = seconds;
  };

  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium">Moment dans « {video.title} »</span>
      <div className="relative aspect-video overflow-hidden rounded-lg bg-linear-to-br from-slate-800 to-slate-900">
        {preview.data && (
          <video
            ref={player}
            src={preview.data.url}
            preload="metadata"
            muted
            playsInline
            onLoadedMetadata={(event) => {
              event.currentTarget.currentTime = scrub;
            }}
            className="size-full object-contain"
          />
        )}
        {preview.isPending && <Skeleton className="absolute inset-0 rounded-none bg-slate-700" />}
        <div className="absolute inset-x-0 bottom-0 flex flex-col gap-0.5 bg-slate-900/85 px-2.5 py-1.5">
          <input
            type="range"
            min={0}
            max={duration}
            step={1}
            value={scrub}
            aria-label="Position dans la vidéo"
            aria-valuetext={`${formatClock(scrub)} sur ${formatClock(duration)}`}
            onChange={(event) => seek(Number(event.target.value))}
            className="h-5 w-full accent-indigo-500"
          />
          <div className="flex justify-between text-xs text-white tabular-nums">
            <span>{formatClock(scrub)}</span>
            <span>{formatClock(duration)}</span>
          </div>
        </div>
      </div>
      {preview.isError && (
        <ErrorState
          variant="inline"
          error={preview.error}
          title="Aperçu indisponible : saisissez le moment à la main."
          onRetry={() => void preview.refetch()}
        />
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" onClick={() => onAt(formatClock(placeAt(scrub, duration)))}>
          <Flag aria-hidden="true" className="size-4.5" />
          Placer le quiz ici
        </Button>
        <label className="inline-flex items-center gap-2 text-sm">
          Quiz à
          <input
            value={atText}
            inputMode="numeric"
            placeholder="m:ss"
            aria-label="Moment du quiz (m:ss)"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            onChange={(event) => onAt(event.target.value)}
            className={cx(
              'min-h-10 w-18 rounded-lg border bg-white px-2 text-center font-semibold tabular-nums',
              error ? 'border-rose-600' : 'border-border-strong',
            )}
          />
        </label>
        <span className="text-xs text-slate-600">{rangeText(duration)}</span>
      </div>
      {error && <FieldError id={errorId} text={error} />}
    </div>
  );
}
