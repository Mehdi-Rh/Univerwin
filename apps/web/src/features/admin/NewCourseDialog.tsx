import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  adminCreateCourseMutation,
  adminListCoursesInfiniteQueryKey,
} from '@univerwin/contracts/query';
import { X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { problemCode } from '../../api/problem-messages';
import { Button } from '../../ui/Button';
import { Input } from '../../ui/Field';
import { toasts } from '../../ui/toast-store';
import { useDialog } from '../../ui/use-dialog';
import { canCreate, newCourseBody, TITLE_MAX, titleError } from './new-course-logic';

type Props = { open: boolean; onClose: () => void };

/** Title-only dialog (A1): creates the draft, then opens its (empty) builder. */
export function NewCourseDialog({ open, onClose }: Props) {
  const ref = useDialog(open);
  const input = useRef<HTMLInputElement>(null);
  // A second click can land before React shows the busy button: block it here (R-API-07 spirit).
  const sending = useRef(false);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [error, setError] = useState<string>();
  const create = useMutation(adminCreateCourseMutation());

  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);

  const close = () => {
    if (create.isPending) return;
    setTitle('');
    setError(undefined);
    create.reset();
    onClose();
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!canCreate(title) || sending.current) return;
    sending.current = true;
    create.mutate(
      { body: newCourseBody(title) },
      {
        onSettled: () => {
          sending.current = false;
        },
        onSuccess: (course) => {
          void queryClient.invalidateQueries({ queryKey: adminListCoursesInfiniteQueryKey() });
          void navigate(`/admin/courses/${course.id}`);
        },
        onError: (failure) => {
          if (problemCode(failure) === 'validation_failed') {
            setError(titleError(failure) ?? 'Titre invalide.');
          } else {
            toasts.showProblem(failure);
          }
        },
      },
    );
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby="new-course-title"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      className="m-auto w-[min(440px,calc(100%-2rem))] rounded-xl bg-white p-6 text-slate-900 shadow-pop backdrop:bg-slate-900/50"
    >
      {open && (
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id="new-course-title" className="text-lg leading-[26px] font-semibold">
                Nouvelle formation
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Un titre suffit. Description et couverture viendront après.
              </p>
            </div>
            <button
              type="button"
              aria-label="Fermer"
              onClick={close}
              className="-me-2 -mt-2 inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:text-slate-900"
            >
              <X aria-hidden="true" className="size-5" />
            </button>
          </div>
          <Input
            ref={input}
            label="Titre"
            value={title}
            maxLength={TITLE_MAX}
            error={error}
            hint={error ? undefined : `${title.length} / ${TITLE_MAX}`}
            onChange={(event) => {
              setTitle(event.target.value);
              setError(undefined);
            }}
          />
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={close}>
              Annuler
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={create.isPending}
              disabled={!canCreate(title)}
            >
              Créer et ouvrir l&apos;éditeur
            </Button>
          </div>
        </form>
      )}
    </dialog>
  );
}
