import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { getCustomers, type CustomerStatus } from '@/lib/api';

export function CustomersPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<CustomerStatus | ''>('');
  const customers = useQuery({
    queryKey: ['customers', search, status],
    queryFn: () => getCustomers({ search, status: status || undefined }),
  });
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
      <section className="ui-card p-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <label className="flex-1 text-sm font-medium text-slate-700">
            Search
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Reference, name, email or phone"
              className="ui-input"
            />
          </label>
          <label className="w-full text-sm font-medium text-slate-700 sm:w-44">
            Status
            <select
              value={status}
              onChange={(event) => setStatus(event.target.value as CustomerStatus | '')}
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
            <table className="min-w-[720px] divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Customer</th>
                  <th className="px-5 py-3">Primary contact</th>
                  <th className="px-5 py-3">Locations</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3" />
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
        </div>
      )}
    </div>
  );
}
