import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { getRequests } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/auth/AuthProvider';
export function RequestsPage() {
  const { user } = useAuth();
  const requests = useQuery({ queryKey: ['requests'], queryFn: getRequests });
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-blue-600">Operations</p>
          <h1 className="text-3xl font-semibold tracking-tight">Service requests</h1>
          <p className="mt-2 text-sm text-slate-500">
            {user?.role === 'TECHNICIAN'
              ? 'My assigned work and SLA state.'
              : 'Review authorized intake records and their SLA state.'}
          </p>
        </div>
        <Button
          onClick={() => {
            window.location.href = '/requests/new';
          }}
        >
          New request
        </Button>
      </div>
      {requests.isPending && (
        <div className="rounded-xl border bg-white p-8 text-sm text-slate-500">
          Loading requests…
        </div>
      )}
      {requests.isError && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-amber-800">
          Unable to load requests.{' '}
          <button className="font-semibold underline" onClick={() => requests.refetch()}>
            Retry
          </button>
        </div>
      )}
      {requests.isSuccess && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3">Reference</th>
                <th className="px-5 py-3">Customer</th>
                <th className="px-5 py-3">Priority</th>
                <th className="px-5 py-3">SLA</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {requests.data.map((item) => (
                <tr key={item.id}>
                  <td className="px-5 py-4 font-semibold text-blue-700">
                    {item.reference}
                    <div className="text-xs font-normal text-slate-500">{item.status}</div>
                  </td>
                  <td className="px-5 py-4">
                    {item.customer?.name}
                    <div className="text-xs text-slate-500">{item.location?.label}</div>
                  </td>
                  <td className="px-5 py-4">{item.priority}</td>
                  <td className="px-5 py-4">
                    <span
                      className={
                        item.slaState === 'overdue'
                          ? 'font-semibold text-red-700'
                          : 'text-slate-600'
                      }
                    >
                      {item.slaState}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-right">
                    <Link
                      className="font-medium text-blue-700 hover:underline"
                      to={`/requests/${item.id}`}
                    >
                      View
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {requests.data.length === 0 && (
            <div className="p-10 text-center text-sm text-slate-500">No requests yet.</div>
          )}
        </div>
      )}
    </div>
  );
}
