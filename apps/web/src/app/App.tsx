import { QueryClientProvider } from '@tanstack/react-query';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { toasts } from '../ui/toast-store';
import { Toaster } from '../ui/Toaster';
import { createQueryClient } from './query-client';
import { routes } from './router';
import { onUnauthenticated } from './session';

const router = createBrowserRouter(routes);

const queryClient = createQueryClient(
  onUnauthenticated({
    queryClient: () => queryClient,
    currentPath: () => router.state.location.pathname + router.state.location.search,
    navigate: (to) => void router.navigate(to, { replace: true }),
    toast: toasts.show,
  }),
);

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <Toaster />
    </QueryClientProvider>
  );
}
