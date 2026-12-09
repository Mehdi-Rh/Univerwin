import { useMutation, useQueryClient } from '@tanstack/react-query';
import { adminUpdateCourseMutation } from '@univerwin/contracts/query';
import type { AdminCourse } from '@univerwin/contracts/types';
import { ImageUp } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { problemCode } from '../../api/problem-messages';
import { Button, buttonClass } from '../../ui/Button';
import { CardCover } from '../../ui/Card';
import { Dialog } from '../../ui/Dialog';
import { Drawer } from '../../ui/Drawer';
import { Input, Textarea } from '../../ui/Field';
import { toasts } from '../../ui/toast-store';
import { TITLE_MAX } from '../admin/new-course-logic';
import { coverGradient } from '../courses/course-format';
import {
  isDirty,
  serverSettingsErrors,
  settingsBody,
  settingsDraft,
  settingsErrors,
  type SettingsErrors,
} from './builder-logic';
import { CoverProgress, FileButton } from './UploadParts';
import { COVER_ACCEPT } from './upload-rules';
import { courseKey, useRefreshCourse } from './use-course-tree';
import { useCoverUpload } from './use-uploads';

const DESCRIPTION_MAX = 5000;
const FORM_ID = 'course-settings';

type Props = { course: AdminCourse; open: boolean; onClose: () => void };

/** A3: title, description, cover preview. Closing with changes asks first (A11). */
export function SettingsDrawer({ course, open, onClose }: Props) {
  const queryClient = useQueryClient();
  const refresh = useRefreshCourse(course.id);
  const [draft, setDraft] = useState(() => settingsDraft(course));
  const [errors, setErrors] = useState<SettingsErrors>({});
  const [confirming, setConfirming] = useState(false);
  const save = useMutation(adminUpdateCourseMutation());
  const cover = useCoverUpload(course.id);
  const dirty = isDirty(course, draft);

  const requestClose = () => (dirty ? setConfirming(true) : onClose());

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const found = settingsErrors(draft);
    setErrors(found);
    if (Object.keys(found).length > 0 || save.isPending) return;
    if (!dirty) return onClose();
    save.mutate(
      { path: { courseId: course.id }, body: settingsBody(course, draft) },
      {
        onSuccess: (updated) => {
          queryClient.setQueryData(courseKey(course.id), updated);
          refresh();
          toasts.show({ tone: 'success', title: 'Modifications enregistrées' });
          onClose();
        },
        onError: (error) => {
          if (problemCode(error) === 'validation_failed') setErrors(serverSettingsErrors(error));
          else toasts.showProblem(error);
        },
      },
    );
  };

  const edit = (field: keyof typeof draft) => (value: string) => {
    setDraft((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  return (
    <Drawer
      open={open}
      title="Paramètres de la formation"
      onClose={requestClose}
      footer={
        <>
          {dirty && (
            <span className="flex-1 self-center text-[13px] text-amber-700">
              Modifications non enregistrées
            </span>
          )}
          <Button variant="secondary" onClick={requestClose}>
            Annuler
          </Button>
          <Button type="submit" form={FORM_ID} variant="primary" loading={save.isPending}>
            Enregistrer
          </Button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={submit} noValidate className="flex flex-col gap-4.5">
        <Input
          label="Titre"
          value={draft.title}
          maxLength={TITLE_MAX}
          error={errors.title}
          onChange={(event) => edit('title')(event.target.value)}
        />
        <Textarea
          label="Description"
          rows={4}
          value={draft.description}
          maxLength={DESCRIPTION_MAX}
          error={errors.description}
          hint="Affichée sur le catalogue et la page formation"
          onChange={(event) => edit('description')(event.target.value)}
        />
        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] font-medium">Couverture</span>
          <div className="relative overflow-hidden rounded-xl">
            <CardCover
              src={course.coverUrl}
              title={draft.title || course.title}
              gradient={coverGradient(course.id)}
              className="h-40"
            />
            {!course.coverUrl && (
              <span className="absolute start-2 bottom-2 rounded-full bg-slate-900/70 px-2 py-0.5 text-xs font-medium text-white">
                Aperçu · couverture générée
              </span>
            )}
          </div>
          {cover.sending ? (
            <CoverProgress {...cover.sending} />
          ) : (
            <FileButton
              accept={COVER_ACCEPT}
              className={buttonClass('secondary', 'self-start')}
              onFile={cover.choose}
            >
              <ImageUp aria-hidden="true" className="size-4.5" />
              {course.coverUrl ? 'Changer la couverture' : 'Choisir une image'}
            </FileButton>
          )}
          <span className="text-xs text-slate-600">JPG, PNG ou WebP · 5 Mo max</span>
        </div>
      </form>
      <Dialog
        open={confirming}
        tone="danger"
        title="Fermer sans enregistrer ?"
        description="Vos modifications des paramètres seront perdues."
        confirmLabel="Fermer sans enregistrer"
        cancelLabel="Continuer l'édition"
        onConfirm={() => {
          setConfirming(false);
          onClose();
        }}
        onCancel={() => setConfirming(false)}
      />
    </Drawer>
  );
}
