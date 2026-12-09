import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  adminArchiveCourseMutation,
  adminDeleteCourseMutation,
  adminPublishCourseMutation,
} from '@univerwin/contracts/query';
import type { AdminCourse } from '@univerwin/contracts/types';
import { Archive, ChevronDown, Send, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { buttonClass } from '../../ui/Button';
import { Dialog } from '../../ui/Dialog';
import { StatusPill } from '../../ui/StatusPill';
import { toasts } from '../../ui/toast-store';
import { ActionMenu, type MenuItem } from './ActionMenu';
import { publishHint, statusAction } from './builder-logic';
import { courseKey, useRefreshCourse } from './use-course-tree';

type Props = { course: AdminCourse; blockers: number };

/** A5: Publier / Republier / Archiver / Supprimer in one menu. */
export function StatusMenu({ course, blockers }: Props) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const refresh = useRefreshCourse(course.id);
  const [confirm, setConfirm] = useState<'archive' | 'delete' | null>(null);
  const publish = useMutation(adminPublishCourseMutation());
  const archive = useMutation(adminArchiveCourseMutation());
  const remove = useMutation(adminDeleteCourseMutation());
  const path = { path: { courseId: course.id } };
  const action = statusAction[course.status];

  const changed = (title: string) => (updated: AdminCourse) => {
    queryClient.setQueryData(courseKey(course.id), updated);
    refresh();
    setConfirm(null);
    toasts.show({ tone: 'success', title });
  };
  // course_not_publishable / course_not_published: the tree was stale, refetch shows why.
  const failed = (error: unknown) => {
    toasts.showProblem(error);
    setConfirm(null);
    refresh();
  };

  const statusItem: MenuItem =
    action === 'archive'
      ? {
          label: 'Archiver',
          hint: 'Retirée du catalogue, les inscrits peuvent finir',
          icon: Archive,
          onSelect: () => setConfirm('archive'),
        }
      : {
          label: action === 'publish' ? 'Publier' : 'Republier',
          hint: publishHint(action, blockers),
          icon: Send,
          disabled: blockers > 0,
          onSelect: () =>
            publish.mutate(path, { onSuccess: changed('Formation publiée'), onError: failed }),
        };

  const items: MenuItem[] = [
    statusItem,
    {
      label: 'Supprimer la formation…',
      icon: Trash2,
      danger: true,
      separated: true,
      onSelect: () => setConfirm('delete'),
    },
  ];

  return (
    <div className="flex items-center gap-3">
      <StatusPill kind={course.status} />
      <ActionMenu
        items={items}
        triggerClassName={buttonClass(
          course.status === 'draft' ? 'primary' : 'secondary',
          'min-h-10',
        )}
        trigger={
          <>
            {course.status === 'draft' ? 'Publier' : 'Actions'}
            <ChevronDown aria-hidden="true" className="size-4" />
          </>
        }
      />
      <Dialog
        open={confirm === 'archive'}
        title={`Archiver « ${course.title} » ?`}
        description="Elle quitte le catalogue. Les inscrits peuvent la terminer et obtenir leur certificat. Vous pourrez la republier."
        confirmLabel="Archiver"
        loading={archive.isPending}
        onConfirm={() =>
          archive.mutate(path, { onSuccess: changed('Formation archivée'), onError: failed })
        }
        onCancel={() => setConfirm(null)}
      />
      <Dialog
        open={confirm === 'delete'}
        tone="danger"
        title={`Supprimer « ${course.title} » ?`}
        description="Elle disparaît du catalogue et de l'éditeur. La progression et les tentatives des apprenants sont conservées."
        confirmLabel="Supprimer"
        loading={remove.isPending}
        onConfirm={() =>
          remove.mutate(path, {
            onSuccess: () => {
              refresh();
              toasts.show({ tone: 'success', title: 'Formation supprimée' });
              void navigate('/admin');
            },
            onError: failed,
          })
        }
        onCancel={() => setConfirm(null)}
      />
    </div>
  );
}
