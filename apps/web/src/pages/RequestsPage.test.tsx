import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DemoPanel, RequestsPage } from './RequestsPage';
import { getRequests, type RequestQueue } from '@/lib/api';

vi.mock('@/auth/AuthProvider', () => ({
  useAuth: () => ({ user: { id: 'intake-1', role: 'INTAKE', fullName: 'Iris Intake' } }),
}));
vi.mock('@/lib/api', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api')>('@/lib/api');
  return { ...actual, getRequests: vi.fn() };
});

const queue: RequestQueue = {
  items: [
    {
      id: 'r1',
      reference: 'SR-000001',
      title: 'Pump inspection',
      status: 'NEW',
      priority: 'URGENT',
      createdAt: '2026-12-23T08:00:01.000Z',
      dueAt: '2026-12-23T12:00:01.000Z',
      version: 1,
      customer: { name: 'Aster Services' },
      location: { label: 'A1', address: 'Fictional Avenue' },
      slaState: 'overdue',
      isOverdue: true,
    },
  ],
  pagination: {
    page: 1,
    pageSize: 10,
    total: 1,
    totalPages: 1,
    hasNext: false,
    hasPrevious: false,
  },
  counts: { total: 1, NEW: 1, TRIAGED: 0, ASSIGNED: 0, RESOLVED: 0, CLOSED: 0, overdue: 1 },
  evaluatedAt: '2026-12-24T00:00:00.000Z',
};

function renderQueue() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/requests']}>
        <RequestsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('Service request queue UI', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders returned rows, SLA state and authorized counts', async () => {
    vi.mocked(getRequests).mockResolvedValue(queue);
    renderQueue();
    expect(await screen.findByText('SR-000001')).toBeInTheDocument();
    expect(screen.getByText('Aster Services')).toBeInTheDocument();
    expect(screen.getByText('Overdue open')).toBeInTheDocument();
    expect(screen.getByText('Overdue')).toBeInTheDocument();
  });

  it('debounces search and sends priority filters to the server', async () => {
    vi.mocked(getRequests).mockResolvedValue(queue);
    renderQueue();
    await screen.findByText('SR-000001');
    fireEvent.change(screen.getByRole('textbox', { name: /search requests/i }), {
      target: { value: 'aster' },
    });
    await waitFor(
      () =>
        expect(vi.mocked(getRequests).mock.calls.some(([params]) => params?.q === 'aster')).toBe(
          true,
        ),
      { timeout: 1000 },
    );
    fireEvent.change(screen.getByRole('combobox', { name: /priority filter/i }), {
      target: { value: 'URGENT' },
    });
    await waitFor(() =>
      expect(
        vi.mocked(getRequests).mock.calls.some(([params]) => params?.priority === 'URGENT'),
      ).toBe(true),
    );
  });

  it('shows an empty state for an empty server response', async () => {
    vi.mocked(getRequests).mockResolvedValue({
      ...queue,
      items: [],
      counts: { ...queue.counts, total: 0, NEW: 0, overdue: 0 },
      pagination: { ...queue.pagination, total: 0 },
    });
    renderQueue();
    expect(await screen.findByText('No requests match the current filters.')).toBeInTheDocument();
  });

  it('exposes deterministic before, at, after and reset controls in demo mode', () => {
    const onPosition = vi.fn();
    render(
      <DemoPanel
        items={[queue.items[0]]}
        requestId="r1"
        setRequestId={() => undefined}
        evaluationAt="2026-12-24T00:00:00.000Z"
        onPosition={onPosition}
        pending={false}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Before deadline' }));
    fireEvent.click(screen.getByRole('button', { name: 'At deadline' }));
    fireEvent.click(screen.getByRole('button', { name: 'After deadline' }));
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(onPosition.mock.calls.map(([position]) => position)).toEqual([
      'before',
      'at',
      'after',
      'reset',
    ]);
  });
});
