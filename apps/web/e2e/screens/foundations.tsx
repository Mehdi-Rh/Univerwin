// Test page for boards 0 and 14 (dev server only, not in the build): every primitive, in LTR or RTL (?dir=rtl).
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { createMemoryRouter, RouterProvider } from 'react-router';
import '../../src/index.css';
import { Button, buttonClass } from '../../src/ui/Button';
import { Card, CardCover } from '../../src/ui/Card';
import { DataTable, type Sort } from '../../src/ui/DataTable';
import { Dialog } from '../../src/ui/Dialog';
import { Drawer } from '../../src/ui/Drawer';
import { Checkbox, Input, Select, Switch, Textarea } from '../../src/ui/Field';
import { ProgressBar, ProgressRing } from '../../src/ui/Progress';
import { EmptyState, ErrorState, LoadMore, Loading, Skeleton } from '../../src/ui/States';
import { StatusPill, type StatusKind } from '../../src/ui/StatusPill';
import { Tabs } from '../../src/ui/Tabs';
import { Toaster } from '../../src/ui/Toaster';
import { toasts } from '../../src/ui/toast-store';
import { Tooltip } from '../../src/ui/Tooltip';

document.documentElement.dir = new URLSearchParams(location.search).get('dir') ?? 'ltr';

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <Card className="flex flex-col gap-4 p-6">
    <h2 className="text-[15px] font-semibold">{title}</h2>
    {children}
  </Card>
);

const pills: StatusKind[] = [
  'draft',
  'published',
  'archived',
  'uploading',
  'processing',
  'ready',
  'failed',
  'correct',
  'wrong',
  'required',
];

type Row = { name: string; progress: number; last: string };
const rows: Row[] = [
  { name: 'Sara Amrani', progress: 62, last: 'il y a 2 h' },
  { name: 'Karim Benali', progress: 100, last: 'hier' },
  { name: 'Lina Haddad', progress: 15, last: 'il y a 6 j' },
];

function Foundations() {
  const [dialog, setDialog] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [sort, setSort] = useState<Sort<'name' | 'progress' | 'last'>>({
    key: 'progress',
    dir: 'desc',
  });

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-7 px-4 py-8 md:px-8">
      <div>
        <p className="text-[13px] font-semibold tracking-[.06em] text-indigo-600">
          UNIVERWIN ACADÉMIE · CHUNKS 0 ET 14
        </p>
        <h1 className="mt-1.5 text-4xl font-bold">Fondations</h1>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-6">
          <Section title="Boutons">
            <div className="flex flex-wrap items-center gap-2.5">
              <Button>Continuer</Button>
              <Button variant="secondary">Annuler</Button>
              <Button variant="ghost">Voir tout</Button>
              <Button variant="danger">Supprimer</Button>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Button disabled>Désactivé</Button>
              <Button loading>Envoi…</Button>
              <Button variant="secondary" onClick={() => setDialog(true)}>
                Confirmation
              </Button>
              <Button variant="secondary" onClick={() => setDrawer(true)}>
                Tiroir
              </Button>
            </div>
          </Section>
          <Section title="Champs">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Titre" defaultValue="Python débutant" />
              <Input label="E-mail" defaultValue="sara@" error="Adresse e-mail invalide." />
              <Select label="Placement" defaultValue="in_video">
                <option value="in_video">Pendant la vidéo</option>
                <option value="chapter_end">Fin de chapitre</option>
              </Select>
              <div className="flex flex-col pt-5">
                <Checkbox label="Requis pour le certificat" defaultChecked />
                <Checkbox label="Bonne réponse" />
                <Switch label="Requis pour le certificat" defaultChecked />
              </div>
            </div>
            <Textarea label="Description" defaultValue="Les bases de Python, pas à pas." />
          </Section>
          <Section title="Tableau">
            <Tabs
              label="Statut"
              items={[
                { to: '/', label: 'Toutes · 3', active: true },
                { to: '/?status=draft', label: 'Brouillons · 1', active: false },
                { to: '/?status=published', label: 'Publiées · 2', active: false },
                { to: '/?status=archived', label: 'Archivées · 0', active: false },
              ]}
            />
            <DataTable
              caption="Apprenants"
              rows={rows}
              rowKey={(row) => row.name}
              sort={sort}
              onSort={setSort}
              columns={[
                { key: 'name', header: 'Nom', sortable: true, cell: (row) => row.name },
                {
                  key: 'progress',
                  header: 'Progression',
                  sortable: true,
                  cell: (row) => `${row.progress} %`,
                },
                {
                  key: 'last',
                  header: 'Dernière activité',
                  sortable: true,
                  cell: (row) => row.last,
                },
              ]}
            />
            <LoadMore hasMore loading={false} onClick={() => undefined} />
          </Section>
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <Section title="Statuts · toujours icône + mot">
            <div className="flex flex-wrap gap-2">
              {pills.map((kind) => (
                <StatusPill
                  key={kind}
                  kind={kind}
                  label={kind === 'uploading' ? 'Envoi 62 %' : undefined}
                />
              ))}
            </div>
          </Section>
          <Section title="Progression">
            <div className="flex items-center gap-6">
              <ProgressRing value={62} />
              <div className="flex flex-1 flex-col gap-3">
                <ProgressBar label="Formation" value={62} />
                <ProgressBar label="Terminée" value={100} />
              </div>
            </div>
          </Section>
          <Section title="Carte formation">
            <Card className="w-full max-w-72.5 overflow-hidden">
              <CardCover title="Python débutant" />
              <div className="flex flex-col gap-2 p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-lg font-semibold">Python débutant</h3>
                  <StatusPill kind="inProgress" />
                </div>
                <p className="text-[13px] text-slate-600">3 chapitres · 52 min</p>
              </div>
            </Card>
          </Section>
          <Section title="États">
            <Loading className="flex items-center gap-3">
              <Skeleton className="size-12 rounded-lg" />
              <div className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-2.5 w-[70%]" />
                <Skeleton className="h-2.5 w-[40%] bg-slate-100" />
              </div>
            </Loading>
            <ErrorState
              variant="inline"
              title="Impossible de charger les formations."
              error={new TypeError('Failed to fetch')}
              onRetry={() => undefined}
            />
            <ErrorState error={{ code: 'course_not_found' }} />
            <EmptyState
              title="Aucune formation pour l'instant"
              text="Créez votre première formation."
              action={
                <a className={buttonClass()} href="#">
                  Créer une formation
                </a>
              }
            />
            <div className="flex gap-2">
              <span>Ajouter :</span>
              <Tooltip label="Disponible quand la vidéo est prête">
                <Button variant="secondary" disabled>
                  + Quiz
                </Button>
              </Tooltip>
            </div>
          </Section>
        </div>
      </div>
      <Dialog
        open={dialog}
        title="Fermer sans enregistrer ?"
        description="Vos modifications du quiz seront perdues."
        cancelLabel="Continuer l'édition"
        confirmLabel="Fermer sans enregistrer"
        onConfirm={() => setDialog(false)}
        onCancel={() => setDialog(false)}
      />
      <Drawer
        open={drawer}
        title="Paramètres de la formation"
        onClose={() => setDrawer(false)}
        footer={<Button onClick={() => setDrawer(false)}>Enregistrer</Button>}
      >
        <Input label="Titre" defaultValue="Python débutant" />
      </Drawer>
    </div>
  );
}

// Module scope, not an effect: StrictMode would show them twice.
toasts.show({ tone: 'success', title: 'Modifications enregistrées' });
toasts.show({
  tone: 'info',
  title: 'Reprise à 3:24',
  action: { label: 'Revoir depuis le début', onClick: () => undefined },
});
toasts.showProblem({ code: 'order_mismatch' });
toasts.showProblem({ code: 'unauthenticated' });
toasts.showProblem(
  { code: 'quiz_not_answered' },
  { label: 'Ouvrir le quiz', onClick: () => undefined },
);

const router = createMemoryRouter([{ path: '*', element: <Foundations /> }]);
const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');
createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
      <Toaster />
    </QueryClientProvider>
  </StrictMode>,
);
