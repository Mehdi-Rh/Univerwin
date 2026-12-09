import {
  closestCorners,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
  type Active,
  type Announcements,
  type DragEndEvent,
  type DragOverEvent,
  type Over,
  type UniqueIdentifier,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useMutation } from '@tanstack/react-query';
import {
  adminCreateChapterMutation,
  adminDeleteChapterMutation,
  adminDeleteVideoMutation,
  adminUpdateChapterMutation,
  adminUpdateVideoMutation,
} from '@univerwin/contracts/query';
import type { AdminChapter, AdminCourse, AdminQuiz, AdminVideo } from '@univerwin/contracts/types';
import {
  Ellipsis,
  Film,
  FolderPlus,
  GripVertical,
  ListChecks,
  ListPlus,
  Pencil,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { useRef, useState, type CSSProperties, type DragEvent } from 'react';
import { Button, buttonClass } from '../../ui/Button';
import { cx } from '../../ui/cx';
import { Dialog } from '../../ui/Dialog';
import { StatusPill } from '../../ui/StatusPill';
import { toasts } from '../../ui/toast-store';
import { formatClock } from '../courses/next-action';
import { ActionMenu } from './ActionMenu';
import {
  chapterAnchor,
  chapterOfVideo,
  chapterSummary,
  moveChapter,
  moveVideo,
  quizLine,
  quizMeta,
  videoAnchor,
} from './builder-logic';
import { InlineTitle } from './InlineTitle';
import { QuizDrawer } from './QuizDrawer';
import { endQuizTaken, readyVideos } from './quiz-form';
import { FileButton, ResendFile, UploadBar } from './UploadParts';
import { uploadPercent, VIDEO_TYPE } from './upload-rules';
import { useRefreshCourse, useReorder } from './use-course-tree';
import { useVideoUpload, type VideoUpload } from './use-uploads';

type Kind = 'chapter' | 'video' | 'list';
const dragId = (kind: Kind, id: string) => `${kind}:${id}`;
const parseId = (value: UniqueIdentifier) => {
  const [kind, id = ''] = String(value).split(':');
  return { kind: kind as Kind, id };
};

const isBelow = (active: Active, over: Over) => {
  const rect = active.rect.current.translated;
  return !!rect && rect.top + rect.height / 2 > over.rect.top + over.rect.height / 2;
};

const iconButton =
  'inline-flex size-10 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900';
const handleClass =
  'inline-flex h-10 w-7 shrink-0 cursor-grab touch-none items-center justify-center rounded text-slate-500 hover:text-slate-900';

const hasFiles = (event: DragEvent) => event.dataTransfer.types.includes('Files');

const sortableStyle = (
  transform: Parameters<typeof CSS.Translate.toString>[0],
  transition?: string,
): CSSProperties => ({
  transform: CSS.Translate.toString(transform),
  transition,
});

// dnd-kit speaks English by default; the UI is French (R-NM-03).
export const instructions = {
  draggable:
    'Pour déplacer, appuyez sur Espace, utilisez les flèches, puis Espace pour déposer. Échap annule.',
};

export function announcements(name: (id: UniqueIdentifier) => string): Announcements {
  return {
    onDragStart: ({ active }) => `${name(active.id)} saisi.`,
    onDragOver: ({ active, over }) =>
      over ? `${name(active.id)} : position ${name(over.id)}.` : undefined,
    onDragEnd: ({ active }) => `${name(active.id)} déposé.`,
    onDragCancel: ({ active }) => `Déplacement de ${name(active.id)} annulé.`,
  };
}

type Removal = { kind: 'chapter' | 'video'; id: string; title: string };
type QuizTarget = { chapterId: string; quizId: string | null; videoId: string | null };
type OpenQuiz = (target: QuizTarget) => void;

/** P-01: the whole course on one page; drag (mouse or keyboard) to reorder, even across chapters (A6). */
export function BuilderTree({ course }: { course: AdminCourse }) {
  const reorder = useReorder(course);
  const refresh = useRefreshCourse(course.id);
  const videoUpload = useVideoUpload(course.id);
  // While dragging, the tree shows this local copy; the drop turns it into one API call.
  const [draft, setDraft] = useState<AdminChapter[] | null>(null);
  const [activeKind, setActiveKind] = useState<Kind | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [removal, setRemoval] = useState<Removal | null>(null);
  // A new key per opening gives the drawer a fresh draft.
  const [quizEdit, setQuizEdit] = useState<QuizTarget & { open: boolean; key: number }>({
    open: false,
    key: 0,
    chapterId: '',
    quizId: null,
    videoId: null,
  });
  const openQuiz: OpenQuiz = (target) =>
    setQuizEdit(({ key }) => ({ ...target, open: true, key: key + 1 }));
  const quizChapter = course.chapters.find(({ id }) => id === quizEdit.chapterId);
  const chapters = draft ?? course.chapters;

  const createChapter = useMutation(adminCreateChapterMutation());
  const renameChapter = useMutation(adminUpdateChapterMutation());
  const renameVideo = useMutation(adminUpdateVideoMutation());
  const deleteChapter = useMutation(adminDeleteChapterMutation());
  const deleteVideo = useMutation(adminDeleteVideoMutation());

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const name = (value: UniqueIdentifier) => {
    const { kind, id } = parseId(value);
    if (kind === 'video') {
      const video = chapters.flatMap((c) => c.videos).find((v) => v.id === id);
      return `« ${video?.title ?? ''} »`;
    }
    const index = chapters.findIndex((c) => c.id === id);
    return `chapitre ${index + 1}`;
  };

  const onDragOver = ({ active, over }: DragOverEvent) => {
    const moving = parseId(active.id);
    const target = over && parseId(over.id);
    if (!over || !target || moving.kind !== 'video' || target.kind === 'chapter') return;
    setDraft((current) => {
      const tree = current ?? course.chapters;
      const from = chapterOfVideo(tree, moving.id);
      const to =
        target.kind === 'list'
          ? tree.find((c) => c.id === target.id)
          : chapterOfVideo(tree, target.id);
      if (!from || !to || from.id === to.id) return current;
      const index =
        target.kind === 'list'
          ? to.videos.length
          : to.videos.findIndex((v) => v.id === target.id) + (isBelow(active, over) ? 1 : 0);
      return moveVideo(tree, moving.id, to.id, index);
    });
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const moving = parseId(active.id);
    const target = over && parseId(over.id);
    let after = draft ?? course.chapters;
    if (!target) after = course.chapters;
    else if (moving.kind === 'chapter' && target.kind === 'chapter') {
      after = moveChapter(after, moving.id, target.id);
    } else if (moving.kind === 'video' && target.kind === 'video') {
      const chapter = chapterOfVideo(after, target.id);
      if (chapter && chapter === chapterOfVideo(after, moving.id)) {
        const index = chapter.videos.findIndex((v) => v.id === target.id);
        after = moveVideo(after, moving.id, chapter.id, index);
      }
    }
    setDraft(null);
    setActiveKind(null);
    reorder(after);
  };

  const onRemoved = (word: string) => {
    toasts.show({ tone: 'success', title: word });
    setRemoval(null);
    refresh();
  };
  const onFailed = (error: unknown) => {
    toasts.showProblem(error);
    setRemoval(null);
    refresh();
  };

  const confirmRemoval = () => {
    if (!removal) return;
    const handlers = { onError: onFailed };
    if (removal.kind === 'chapter') {
      deleteChapter.mutate(
        { path: { chapterId: removal.id } },
        { ...handlers, onSuccess: () => onRemoved('Chapitre supprimé') },
      );
    } else {
      deleteVideo.mutate(
        { path: { videoId: removal.id } },
        { ...handlers, onSuccess: () => onRemoved('Vidéo supprimée') },
      );
    }
  };

  const rename = (kind: 'chapter' | 'video', id: string, title: string) => {
    const handlers = { onSuccess: refresh, onError: onFailed };
    if (kind === 'chapter')
      renameChapter.mutate({ path: { chapterId: id }, body: { title } }, handlers);
    else renameVideo.mutate({ path: { videoId: id }, body: { title } }, handlers);
  };

  const addChapter = () =>
    createChapter.mutate(
      { path: { courseId: course.id }, body: { title: 'Nouveau chapitre' } },
      {
        onSuccess: (chapter) => {
          refresh();
          setRenaming(chapter.id);
        },
        onError: (error) => toasts.showProblem(error),
      },
    );

  const addButton = (
    <Button variant="secondary" loading={createChapter.isPending} onClick={addChapter}>
      <Plus aria-hidden="true" className="size-4.5" />
      Chapitre
    </Button>
  );

  // Multi-file drop is out of scope (task 29): one MP4 per drop.
  const addVideo = (chapterId: string, files: File[]) => {
    const [file, ...more] = files;
    if (!file) return;
    if (more.length > 0) {
      return toasts.show({
        tone: 'info',
        title: 'Un seul fichier à la fois',
        detail: 'Déposez les vidéos une par une.',
      });
    }
    videoUpload.add(chapterId, file);
  };

  const rowProps = {
    activeKind,
    renaming,
    onRename: setRenaming,
    onSave: rename,
    onRemove: setRemoval,
    upload: videoUpload.state,
    uploadBusy: videoUpload.busy,
    onAddVideo: addVideo,
    onResend: videoUpload.resend,
    onQuiz: openQuiz,
  };

  return (
    <>
      {chapters.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border-strong bg-white px-6 py-10 text-center">
          <FolderPlus aria-hidden="true" className="size-7 text-indigo-600" />
          <h2 className="mt-1 text-lg font-semibold">Commencez par un chapitre</h2>
          <p className="text-[15px] text-slate-600">
            Les chapitres regroupent les vidéos et leurs quiz.
          </p>
          <div className="mt-2">{addButton}</div>
        </div>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          accessibility={{
            announcements: announcements(name),
            screenReaderInstructions: instructions,
          }}
          onDragStart={({ active }) => {
            setActiveKind(parseId(active.id).kind);
            setDraft(course.chapters);
          }}
          onDragOver={onDragOver}
          onDragEnd={onDragEnd}
          onDragCancel={() => {
            setDraft(null);
            setActiveKind(null);
          }}
        >
          <SortableContext
            items={chapters.map((c) => dragId('chapter', c.id))}
            strategy={verticalListSortingStrategy}
          >
            <div className="flex flex-col gap-6">
              {chapters.map((chapter, index) => (
                <ChapterCard key={chapter.id} chapter={chapter} number={index + 1} {...rowProps} />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}
      {chapters.length > 0 && <div>{addButton}</div>}
      <Dialog
        open={removal !== null}
        tone="danger"
        title={
          removal?.kind === 'chapter'
            ? `Supprimer le chapitre « ${removal.title} » ?`
            : `Supprimer « ${removal?.title ?? ''} » ?`
        }
        description={
          removal?.kind === 'chapter'
            ? 'Ses vidéos et quiz disparaissent de la formation. La progression et les tentatives des apprenants sont conservées.'
            : 'Elle disparaît de la formation avec ses quiz. La progression et les tentatives des apprenants sont conservées.'
        }
        confirmLabel="Supprimer"
        loading={deleteChapter.isPending || deleteVideo.isPending}
        onConfirm={confirmRemoval}
        onCancel={() => setRemoval(null)}
      />
      {quizChapter && (
        <QuizDrawer
          key={quizEdit.key}
          course={course}
          chapter={quizChapter}
          quiz={quizChapter.quizzes.find(({ id }) => id === quizEdit.quizId) ?? null}
          videoId={quizEdit.videoId}
          open={quizEdit.open}
          onClose={() => setQuizEdit((current) => ({ ...current, open: false }))}
        />
      )}
    </>
  );
}

type RowProps = {
  activeKind: Kind | null;
  renaming: string | null;
  onRename: (id: string | null) => void;
  onSave: (kind: 'chapter' | 'video', id: string, title: string) => void;
  onRemove: (removal: Removal) => void;
  upload: VideoUpload;
  uploadBusy: boolean;
  onAddVideo: (chapterId: string, files: File[]) => void;
  onResend: (videoId: string, file: File) => void;
  onQuiz: OpenQuiz;
};

function ChapterCard({
  chapter,
  number,
  ...props
}: RowProps & { chapter: AdminChapter; number: number }) {
  const { activeKind, renaming, onRename, onSave, onRemove, uploadBusy, onAddVideo, onQuiz } =
    props;
  const [dropping, setDropping] = useState(false);
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: dragId('chapter', chapter.id),
    disabled: { draggable: false, droppable: activeKind === 'video' },
    attributes: { roleDescription: 'chapitre déplaçable' },
  });
  const renameButton = useRef<HTMLButtonElement>(null);
  const editing = renaming === chapter.id;
  const endQuiz = chapter.quizzes.find((quiz) => quiz.placement === 'chapter_end');

  return (
    <section
      ref={setNodeRef}
      id={chapterAnchor(chapter.id)}
      tabIndex={-1}
      aria-label={`Chapitre ${number} · ${chapter.title}`}
      style={sortableStyle(transform, transition)}
      className={cx(
        'rounded-xl border border-slate-200 bg-white shadow-card focus:outline-2 focus:outline-amber-500',
        isDragging && 'relative z-10 shadow-pop',
        dropping && 'outline-2 outline-indigo-500 outline-dashed',
      )}
      onDragOver={(event) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        setDropping(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropping(false);
      }}
      onDrop={(event) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        setDropping(false);
        onAddVideo(chapter.id, [...event.dataTransfer.files]);
      }}
    >
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-3 py-2.5">
        <button
          ref={setActivatorNodeRef}
          type="button"
          {...attributes}
          {...listeners}
          aria-label={`Déplacer le chapitre ${number}`}
          className={handleClass}
        >
          <GripVertical aria-hidden="true" className="size-4.5" />
        </button>
        {editing ? (
          <>
            <span className="text-[15px] font-medium text-slate-600">Chapitre {number}</span>
            <InlineTitle
              value={chapter.title}
              label="Titre du chapitre"
              onSave={(title) => onSave('chapter', chapter.id, title)}
              onDone={(keyboard) => {
                onRename(null);
                // Back to the rename button after Enter or Escape, so keyboard users keep their place.
                if (keyboard) requestAnimationFrame(() => renameButton.current?.focus());
              }}
            />
          </>
        ) : (
          <h3 className="min-w-0 flex-1 basis-48 text-[15px] leading-6 font-semibold">
            <span className="font-medium text-slate-600">Chapitre {number} · </span>
            {chapter.title}
          </h3>
        )}
        <span className="text-[13px] text-slate-600">{chapterSummary(chapter)}</span>
        <div className="flex">
          {!editing && (
            <button
              ref={renameButton}
              type="button"
              aria-label={`Renommer le chapitre ${number}`}
              onClick={() => onRename(chapter.id)}
              className={iconButton}
            >
              <Pencil aria-hidden="true" className="size-4.5" />
            </button>
          )}
          <ActionMenu
            label={`Actions du chapitre ${number}`}
            trigger={<Ellipsis aria-hidden="true" className="size-5" />}
            triggerClassName={iconButton}
            items={[
              {
                label: 'Supprimer le chapitre…',
                icon: Trash2,
                danger: true,
                onSelect: () => onRemove({ kind: 'chapter', id: chapter.id, title: chapter.title }),
              },
            ]}
          />
        </div>
      </div>
      <VideoList chapter={chapter} {...props} />
      {endQuiz && (
        <div className="px-2 pb-2">
          <QuizRow
            quiz={endQuiz}
            className="border-t border-dashed border-slate-200 ps-11"
            onEdit={() => onQuiz({ chapterId: chapter.id, quizId: endQuiz.id, videoId: null })}
          />
        </div>
      )}
      <div className="flex flex-wrap gap-2 px-4 pt-1 pb-4">
        <FileButton
          accept={VIDEO_TYPE}
          busy={uploadBusy}
          className={buttonClass('secondary')}
          onFile={(file) => onAddVideo(chapter.id, [file])}
        >
          <Upload aria-hidden="true" className="size-4.5" />
          Vidéos (glisser des MP4)
        </FileButton>
        <Button
          variant="secondary"
          disabled={readyVideos(chapter).length === 0 && endQuizTaken(chapter, null)}
          onClick={() => onQuiz({ chapterId: chapter.id, quizId: null, videoId: null })}
        >
          <Plus aria-hidden="true" className="size-4.5" />
          Quiz
        </Button>
      </div>
    </section>
  );
}

function VideoList({ chapter, ...props }: RowProps & { chapter: AdminChapter }) {
  const { setNodeRef } = useDroppable({
    id: dragId('list', chapter.id),
    // Only an empty chapter needs its own drop zone; otherwise its videos are the targets.
    disabled: props.activeKind !== 'video' || chapter.videos.length > 0,
  });
  return (
    <SortableContext
      items={chapter.videos.map((video) => dragId('video', video.id))}
      strategy={verticalListSortingStrategy}
    >
      <ul ref={setNodeRef} className="flex min-h-14 flex-col gap-0.5 p-2">
        {chapter.videos.map((video) => (
          <VideoRow
            key={video.id}
            video={video}
            quizzes={chapter.quizzes.filter((quiz) => quiz.videoId === video.id)}
            {...props}
          />
        ))}
        {chapter.videos.length === 0 && (
          <li className="px-2 py-3 text-sm text-slate-600">Aucune vidéo dans ce chapitre.</li>
        )}
      </ul>
    </SortableContext>
  );
}

function VideoRow({
  video,
  quizzes,
  activeKind,
  renaming,
  onRename,
  onSave,
  onRemove,
  upload,
  onResend,
  onQuiz,
}: RowProps & { video: AdminVideo; quizzes: AdminQuiz[] }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: dragId('video', video.id),
    disabled: { draggable: false, droppable: activeKind === 'chapter' },
    attributes: { roleDescription: 'vidéo déplaçable' },
  });
  const editing = renaming === video.id;
  const sending = upload.videoId === video.id;
  const stalled = video.status === 'failed' || video.status === 'uploading';

  return (
    <li
      ref={setNodeRef}
      id={videoAnchor(video.id)}
      tabIndex={-1}
      style={sortableStyle(transform, transition)}
      className={cx(
        'rounded-lg focus:outline-2 focus:outline-amber-500',
        video.status === 'failed' && 'bg-rose-50',
        isDragging && 'relative z-10 bg-white shadow-pop',
      )}
    >
      <div className="flex min-h-14 flex-wrap items-center gap-2 px-2 py-1.5">
        <button
          ref={setActivatorNodeRef}
          type="button"
          {...attributes}
          {...listeners}
          aria-label={`Déplacer « ${video.title} »`}
          className={handleClass}
        >
          <GripVertical aria-hidden="true" className="size-4.5" />
        </button>
        <Film aria-hidden="true" className="size-4.5 shrink-0 text-slate-600" />
        {editing ? (
          <InlineTitle
            value={video.title}
            label="Titre de la vidéo"
            onSave={(title) => onSave('video', video.id, title)}
            onDone={(keyboard) => {
              onRename(null);
              const row = () => document.getElementById(videoAnchor(video.id));
              if (keyboard) requestAnimationFrame(() => row()?.focus());
            }}
          />
        ) : (
          <span className="min-w-0 flex-1 basis-40 text-[15px] font-medium break-words">
            {video.title}
          </span>
        )}
        {sending ? (
          <UploadBar progress={upload.progress} />
        ) : (
          stalled && <ResendFile video={video} onFile={(file) => onResend(video.id, file)} />
        )}
        <span className="w-12 text-end text-[13px] text-slate-600 tabular-nums">
          {video.durationSeconds === null ? '—' : formatClock(video.durationSeconds)}
        </span>
        <span className="flex justify-end sm:w-34">
          {sending ? (
            <StatusPill kind="uploading" label={`${uploadPercent(upload.progress)} %`} />
          ) : (
            <StatusPill kind={video.status} />
          )}
        </span>
        <ActionMenu
          label={`Actions de « ${video.title} »`}
          trigger={<Ellipsis aria-hidden="true" className="size-5" />}
          triggerClassName={iconButton}
          items={[
            { label: 'Renommer', icon: Pencil, onSelect: () => onRename(video.id) },
            {
              // A8: the quiz needs the duration, known once the video is ready.
              label: 'Ajouter un quiz',
              icon: ListPlus,
              disabled: video.status !== 'ready',
              onSelect: () =>
                onQuiz({ chapterId: video.chapterId, quizId: null, videoId: video.id }),
            },
            {
              label: 'Supprimer la vidéo…',
              icon: Trash2,
              danger: true,
              separated: true,
              onSelect: () => onRemove({ kind: 'video', id: video.id, title: video.title }),
            },
          ]}
        />{' '}
      </div>
      {quizzes.map((quiz) => (
        <QuizRow
          key={quiz.id}
          quiz={quiz}
          className="ps-18"
          onEdit={() => onQuiz({ chapterId: quiz.chapterId, quizId: quiz.id, videoId: null })}
        />
      ))}
    </li>
  );
}

type QuizRowProps = { quiz: AdminQuiz; className: string; onEdit: () => void };

function QuizRow({ quiz, className, onEdit }: QuizRowProps) {
  return (
    <div className={cx('flex min-h-11 flex-wrap items-center gap-x-2 py-1 pe-2', className)}>
      <ListChecks aria-hidden="true" className="size-4.5 shrink-0 text-indigo-600" />
      <span className="flex-1 basis-40 text-sm">{quizLine(quiz)}</span>
      <span className="text-[13px] text-slate-600">{quizMeta(quiz)}</span>
      <button
        type="button"
        aria-label={`Modifier : ${quizLine(quiz)}`}
        onClick={onEdit}
        className="inline-flex min-h-10 items-center rounded-lg px-2 text-sm font-medium text-indigo-600 hover:bg-indigo-50 hover:text-indigo-700"
      >
        Modifier
      </button>
    </div>
  );
}
