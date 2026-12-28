import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import { getCustomers, type CustomerStatus } from '@/lib/api';

export function CustomersPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<CustomerStatus | ''>('');
  const [searchParams, setSearchParams] = useSearchParams();
  const querySearch = searchParams.get('q') ?? '';
  const page = Number(searchParams.get('page') ?? 1);
  const pageSize = Number(searchParams.get('pageSize') ?? 10);
  const customers = useQuery({
    queryKey: ['customers', querySearch, status, page, pageSize],
    queryFn: () =>
      getCustomers({ search: querySearch, status: status || undefined, page, pageSize }),
  });
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const next = new URLSearchParams(searchParams);
      if (search.trim()) next.set('q', search.trim());
      else next.delete('q');
      next.set('page', '1');
      if (next.toString() !== searchParams.toString()) setSearchParams(next);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search, searchParams, setSearchParams]);
  const updatePage = (nextPage: number) => {
    const next = new URLSearchParams(searchParams);
    next.set('page', String(nextPage));
    setSearchParams(next);
  };
  const clearSearch = () => {
    setSearch('');
    updatePage(1);
  };
  return (
    <div className="ui-page max-w-6xl">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="ui-eyebrow">Directory</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">Customers</h1>
          <p className="mt-2 text-sm text-slate-500">
            Manage customer contacts and service relationships.
          </p>
        </div>
        <Link
          className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white shadow-lg shadow-blue-600/15 hover:bg-blue-700"
          to="/customers/new"
        >
          Add customer
        </Link>
      </div>
      <section className="ui-card p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_11rem] sm:items-end">
          <label className="relative min-w-0 text-sm font-medium text-slate-700">
            Search
            <Search
              className="absolute left-3 top-10 text-slate-400"
              size={16}
              aria-hidden="true"
            />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Reference, name, email or phone"
              className="ui-input pl-9 pr-9"
            />
            {search && (
              <button
                type="button"
                aria-label="Clear customer search"
                className="absolute right-3 top-10 text-slate-400 hover:text-slate-700"
                onClick={clearSearch}
              >
                <X size={16} />
              </button>
            )}
          </label>
          <label className="w-full text-sm font-medium text-slate-700">
            Status
            <select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value as CustomerStatus | '');
                updatePage(1);
              }}
              className="ui-input"
            >
              <option value="">All statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </label>
        </div>
      </section>
      {customers.isPending && (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
          Loading customers…
        </div>
      )}
      {customers.isError && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-800">
          Unable to load customers.{' '}
          <button className="font-semibold underline" onClick={() => customers.refetch()}>
            Retry
          </button>
        </div>
      )}
      {customers.isSuccess && (
        <div className="ui-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-[720px] w-full table-fixed divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="w-[31%] px-5 py-3">Customer</th>
                  <th className="w-[39%] px-5 py-3">Primary contact</th>
                  <th className="w-[12%] px-5 py-3">Locations</th>
                  <th className="w-[13%] px-5 py-3">Status</th>
                  <th className="w-[5%] px-5 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {customers.data.items.map((customer) => {
                  const contact = customer.contacts?.[0];
                  return (
                    <tr key={customer.id} className="hover:bg-slate-50">
                      <td className="px-5 py-4">
                        <Link
                          className="font-semibold text-blue-700 hover:underline"
                          to={`/customers/${customer.id}`}
                        >
                          {customer.name}
                        </Link>
                        <div className="text-xs text-slate-500">{customer.reference}</div>
                      </td>
                      <td className="px-5 py-4 text-slate-600">
                        {contact?.emailNormalized}
                        <div className="text-xs">{contact?.phoneNormalized}</div>
                      </td>
                      <td className="px-5 py-4 text-slate-600">
                        {customer._count?.locations ?? 0}
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-medium ${customer.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}
                        >
                          {customer.status}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <Link
                          className="font-medium text-blue-700 hover:underline"
                          to={`/customers/${customer.id}`}
                        >
                          View
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {customers.data.items.length === 0 && (
            <div className="p-10 text-center text-sm text-slate-500">
              No customers match the current filters.
            </div>
          )}
          <div className="flex flex-col gap-3 border-t border-slate-100 px-5 py-4 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between">
            <span>
              Showing {customers.data.items.length ? (page - 1) * pageSize + 1 : 0}–
              {Math.min(page * pageSize, customers.data.total)} of {customers.data.total} customers
            </span>
            <div className="flex items-center gap-3">
              <button
                aria-label="Previous customer page"
                disabled={page <= 1}
                onClick={() => updatePage(page - 1)}
                className="rounded border p-1.5 disabled:opacity-40"
              >
                <ChevronLeft size={18} />
              </button>
              <span>
                Page {page} of {Math.max(customers.data.totalPages, 1)}
              </span>
              <button
                aria-label="Next customer page"
                disabled={page >= customers.data.totalPages}
                onClick={() => updatePage(page + 1)}
                className="rounded border p-1.5 disabled:opacity-40"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
