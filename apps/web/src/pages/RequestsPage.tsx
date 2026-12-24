import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  RefreshCw,
  Search,
  XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  getRequests,
  type Priority,
  type RequestQueueParams,
  type ServiceRequest,
} from '@/lib/api';
import { useAuth } from '@/auth/AuthProvider';

const statuses: ServiceRequest['status'][] = ['NEW', 'TRIAGED', 'ASSIGNED', 'RESOLVED', 'CLOSED'];
const priorities: Priority[] = ['URGENT', 'NORMAL', 'LOW'];

function dateLabel(value: string) {
  return `${new Date(value).toLocaleString()} (local)`;
}
function badgeClass(value: string) {
  const classes: Record<string, string> = {
    URGENT: 'bg-red-100 text-red-800',
    NORMAL: 'bg-blue-100 text-blue-800',
    LOW: 'bg-slate-100 text-slate-700',
    NEW: 'bg-slate-100 text-slate-700',
    TRIAGED: 'bg-blue-100 text-blue-800',
    ASSIGNED: 'bg-amber-100 text-amber-800',
    RESOLVED: 'bg-emerald-100 text-emerald-800',
    CLOSED: 'bg-slate-100 text-slate-600',
  };
  return `inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${classes[value] ?? 'bg-slate-100 text-slate-700'}`;
}
function slaClass(state?: string) {
  return state === 'overdue'
    ? 'text-red-700'
    : state === 'due'
      ? 'text-amber-700'
      : state === 'complete'
        ? 'text-emerald-700'
        : 'text-blue-700';
}

export function RequestsPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('q') ?? '');
  const q = searchParams.get('q') ?? '';
  const priority = (searchParams.get('priority') as Priority | null) ?? undefined;
  const status = (searchParams.get('status') as ServiceRequest['status'] | null) ?? undefined;
  const overdue = (searchParams.get('overdue') as 'true' | 'false' | null) ?? undefined;
  const page = Number(searchParams.get('page') ?? 1);
  const pageSize = Number(searchParams.get('pageSize') ?? 10);
  const params = useMemo<RequestQueueParams>(
    () => ({ q, priority, status, overdue, page, pageSize }),
    [q, priority, status, overdue, page, pageSize],
  );
  const requests = useQuery({
    queryKey: ['requests', user?.id, params],
    queryFn: ({ signal }) => getRequests(params, signal),
    refetchInterval: 60_000,
  });

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const trimmed = search.trim();
      if (trimmed === q) return;
      const next = new URLSearchParams(searchParams);
      if (trimmed) next.set('q', trimmed);
      else next.delete('q');
      next.set('page', '1');
      setSearchParams(next);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search, q, searchParams, setSearchParams]);

  function updateFilter(key: string, value: string) {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    next.set('page', '1');
    setSearchParams(next);
  }
  function changePage(nextPage: number) {
    const next = new URLSearchParams(searchParams);
    next.set('page', String(nextPage));
    setSearchParams(next);
  }
  function clearFilters() {
    setSearch('');
    setSearchParams({ page: '1', pageSize: String(pageSize) });
  }
  const isFiltered = Boolean(q || priority || status || overdue);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-blue-600">Operations</p>
          <h1 className="text-3xl font-semibold tracking-tight">Service request queue</h1>
          <p className="mt-2 text-sm text-slate-500">
            {user?.role === 'TECHNICIAN'
              ? 'Your assigned work, prioritized by deadline.'
              : 'Search, triage and monitor authorized service requests.'}
          </p>
        </div>
        <div className="flex gap-2">
          <Button className="bg-slate-700 hover:bg-slate-800" onClick={() => requests.refetch()}>
            <RefreshCw size={16} className="mr-2" /> Refresh
          </Button>
          {user?.role === 'INTAKE' && (
            <Button onClick={() => (window.location.href = '/requests/new')}>New request</Button>
          )}
        </div>
      </div>
      {requests.data && <SummaryCards counts={requests.data.counts} />}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 md:grid-cols-[minmax(220px,1fr)_150px_150px_150px_auto]">
          <label className="relative block">
            <span className="sr-only">Search requests</span>
            <Search className="absolute left-3 top-2.5 text-slate-400" size={17} />
            <input
              aria-label="Search requests"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search reference, customer or title"
              className="w-full rounded-md border border-slate-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </label>
          <select
            aria-label="Priority filter"
            value={priority ?? ''}
            onChange={(event) => updateFilter('priority', event.target.value)}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">All priorities</option>
            {priorities.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
          <select
            aria-label="Status filter"
            value={status ?? ''}
            onChange={(event) => updateFilter('status', event.target.value)}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">All statuses</option>
            {statuses.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
          <select
            aria-label="Overdue filter"
            value={overdue ?? ''}
            onChange={(event) => updateFilter('overdue', event.target.value)}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">All SLA states</option>
            <option value="true">Overdue only</option>
            <option value="false">Not overdue</option>
          </select>
          <Button
            className="bg-white text-slate-700 ring-1 ring-inset ring-slate-300 hover:bg-slate-50"
            disabled={!isFiltered}
            onClick={clearFilters}
          >
            <XCircle size={16} className="mr-2" /> Clear
          </Button>
        </div>
      </section>
      {requests.isPending && (
        <div className="rounded-xl border bg-white p-8 text-sm text-slate-500">
          Loading service queue…
        </div>
      )}
      {requests.isError && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-amber-800">
          Unable to load the service queue.{' '}
          <button className="font-semibold underline" onClick={() => requests.refetch()}>
            Retry
          </button>
        </div>
      )}
      {requests.data && (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-[900px] w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Request</th>
                  <th className="px-5 py-3">Customer</th>
                  <th className="px-5 py-3">Location</th>
                  <th className="px-5 py-3">Priority</th>
                  <th className="px-5 py-3">Technician</th>
                  <th className="px-5 py-3">Due</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {requests.data.items.map((item) => (
                  <tr key={item.id} className="align-top hover:bg-slate-50">
                    <td className="px-5 py-4">
                      <Link
                        className="font-semibold text-blue-700 hover:underline"
                        to={`/requests/${item.id}?${searchParams.toString()}`}
                      >
                        {item.reference}
                      </Link>
                      <div className="mt-1 max-w-[220px] text-xs text-slate-500">{item.title}</div>
                    </td>
                    <td className="px-5 py-4 font-medium">{item.customer?.name}</td>
                    <td className="px-5 py-4 text-slate-600">
                      {item.location?.label}
                      <div className="max-w-[180px] truncate text-xs text-slate-400">
                        {item.location?.address}
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <span className={badgeClass(item.priority)}>{item.priority}</span>
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {item.assignedTechnician?.fullName ?? 'Unassigned'}
                    </td>
                    <td className={`px-5 py-4 ${slaClass(item.slaState)}`}>
                      <div className="font-medium">
                        {item.slaState === 'overdue'
                          ? 'Overdue'
                          : item.slaState === 'due'
                            ? 'Due now'
                            : item.slaState === 'complete'
                              ? 'Complete'
                              : 'Upcoming'}
                      </div>
                      <div className="whitespace-nowrap text-xs text-slate-500">
                        {dateLabel(item.dueAt)}
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <span className={badgeClass(item.status)}>{item.status}</span>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Link
                        className="font-medium text-blue-700 hover:underline"
                        to={`/requests/${item.id}?${searchParams.toString()}`}
                      >
                        View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {requests.data.items.length === 0 && (
            <div className="p-12 text-center text-sm text-slate-500">
              No requests match the current filters.
            </div>
          )}
          <div className="flex flex-col gap-3 border-t border-slate-100 px-5 py-4 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between">
            <div>
              Showing {requests.data.items.length ? (page - 1) * pageSize + 1 : 0}–
              {Math.min(page * pageSize, requests.data.pagination.total)} of{' '}
              {requests.data.pagination.total} · evaluated {dateLabel(requests.data.evaluatedAt)}
            </div>
            <div className="flex items-center gap-3">
              <label>
                Rows{' '}
                <select
                  aria-label="Page size"
                  value={pageSize}
                  onChange={(event) => updateFilter('pageSize', event.target.value)}
                  className="ml-1 rounded border border-slate-300 px-2 py-1"
                >
                  <option value="5">5</option>
                  <option value="10">10</option>
                  <option value="20">20</option>
                  <option value="50">50</option>
                </select>
              </label>
              <button
                aria-label="Previous page"
                disabled={!requests.data.pagination.hasPrevious}
                onClick={() => changePage(page - 1)}
                className="rounded border p-1.5 disabled:opacity-40"
              >
                <ChevronLeft size={18} />
              </button>
              <span>
                Page {page} of {Math.max(requests.data.pagination.totalPages, 1)}
              </span>
              <button
                aria-label="Next page"
                disabled={!requests.data.pagination.hasNext}
                onClick={() => changePage(page + 1)}
                className="rounded border p-1.5 disabled:opacity-40"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

function SummaryCards({
  counts,
}: {
  counts: {
    total: number;
    NEW: number;
    TRIAGED: number;
    ASSIGNED: number;
    RESOLVED: number;
    CLOSED: number;
    overdue: number;
  };
}) {
  const cards = [
    ['Total', counts.total, Clock3, 'text-slate-700'],
    ['New', counts.NEW, Clock3, 'text-slate-700'],
    ['Assigned', counts.ASSIGNED, Clock3, 'text-amber-700'],
    ['Resolved', counts.RESOLVED, CheckCircle2, 'text-emerald-700'],
    ['Overdue open', counts.overdue, XCircle, 'text-red-700'],
  ] as const;
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
      {cards.map(([label, value, Icon, color]) => (
        <div key={label} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <Icon size={18} className={color} />
          <p className="mt-3 text-2xl font-semibold">{value}</p>
          <p className="text-xs text-slate-500">{label}</p>
        </div>
      ))}
    </div>
  );
}
