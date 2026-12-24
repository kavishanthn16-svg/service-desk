import { BrowserRouter, Route, Routes } from 'react-router-dom';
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

export function App() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000 } } });
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route element={<ProtectedRoute />}>
              <Route element={<AppShell />}>
                <Route path="/customers" element={<CustomersPage />} />
                <Route path="/customers/new" element={<CustomerFormPage />} />
                <Route path="/customers/:id" element={<CustomerDetailsPage />} />
                <Route path="/requests" element={<RequestsPage />} />
                <Route path="/requests/new" element={<RequestFormPage />} />
                <Route path="/requests/:id" element={<RequestDetailsPage />} />
                <Route path="/requests/:id/edit" element={<RequestEditPage />} />
                <Route path="*" element={<OverviewPage />} />
              </Route>
            </Route>
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
