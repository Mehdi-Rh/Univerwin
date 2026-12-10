import type { RouteObject } from 'react-router';
import { LearnerLayout } from '../layouts/LearnerLayout';
import { RequireSession } from './RequireSession';
import { NotFound, RouteError } from './RouteError';

/** Screens add their routes as children of the learner (`/`) or admin (`/admin`) area. */
export const routes: RouteObject[] = [
  {
    errorElement: <RouteError />,
    children: [
      {
        path: '/',
        element: <RequireSession>{(me) => <LearnerLayout me={me} />}</RequireSession>,
        children: [
          { index: true, lazy: () => import('../routes/home') },
          { path: 'catalogue', lazy: () => import('../routes/catalogue') },
          { path: 'courses/:id', lazy: () => import('../routes/course') },
          { path: 'courses/:id/videos/:videoId', lazy: () => import('../routes/lesson') },
          { path: 'courses/:id/quizzes/:quizId', lazy: () => import('../routes/quiz') },
        ],
      },
      {
        path: '/admin',
        lazy: async () => ({ Component: (await import('./admin-area')).AdminArea }),
        children: [
          { index: true, lazy: () => import('../routes/admin/home') },
          { path: 'courses/:id', lazy: () => import('../routes/admin/builder') },
          { path: 'courses/:id/stats', lazy: () => import('../routes/admin/stats') },
          { path: 'courses/:id/learners', lazy: () => import('../routes/admin/learners') },
          {
            path: 'courses/:id/learners/:userId',
            lazy: () => import('../routes/admin/learners-detail'),
          },
        ],
      },
      { path: '/login', lazy: () => import('../routes/login') },
      { path: '/certificates/:code?', lazy: () => import('../routes/certificate') },
      { path: '*', element: <NotFound /> },
    ],
  },
];
