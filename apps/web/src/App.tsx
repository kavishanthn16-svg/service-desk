import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { OverviewPage } from '@/pages/OverviewPage';
import { LoginPage } from '@/pages/LoginPage';
import { AuthProvider } from '@/auth/AuthProvider';
import { ProtectedRoute } from '@/auth/ProtectedRoute';
import { CustomersPage } from '@/pages/CustomersPage';
import { CustomerFormPage } from '@/pages/CustomerFormPage';
import { CustomerDetailsPage } from '@/pages/CustomerDetailsPage';
import { RequestsPage } from '@/pages/RequestsPage';
import { RequestFormPage } from '@/pages/RequestFormPage';
import { RequestDetailsPage } from '@/pages/RequestDetailsPage';
import { RequestEditPage } from '@/pages/RequestEditPage';
import { ToastProvider } from '@/components/ui/toast';
import { NotFoundPage } from '@/pages/NotFoundPage';

const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <AppShell />,
        children: [
          { path: '/customers', element: <CustomersPage /> },
          { path: '/customers/new', element: <CustomerFormPage /> },
          { path: '/customers/:id', element: <CustomerDetailsPage /> },
          { path: '/requests', element: <RequestsPage /> },
          { path: '/requests/new', element: <RequestFormPage /> },
          { path: '/requests/:id', element: <RequestDetailsPage /> },
          { path: '/requests/:id/edit', element: <RequestEditPage /> },
          { index: true, element: <OverviewPage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
]);

export function App() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000 } } });
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
