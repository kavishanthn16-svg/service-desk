import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { applyRequestAction, getRequest } from '@/lib/api';
import { useAuth } from '@/auth/AuthProvider';
import { Button } from '@/components/ui/button';
export function RequestDetailsPage() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const client = useQueryClient();
  const request = useQuery({ queryKey: ['request', id], queryFn: () => getRequest(id) });
  const triage = useMutation({
    mutationFn: () =>
      applyRequestAction(id, { action: 'TRIAGE', version: request.data?.version ?? 0 }),
    onSuccess: (data) => {
      client.setQueryData(['request', id], data);
      void client.invalidateQueries({ queryKey: ['requests'] });
    },
  });
  if (request.isPending) return <div>Loading request…</div>;
  if (request.isError)
    return (
      <div className="rounded-lg bg-red-50 p-5 text-red-800">Request could not be loaded.</div>
    );
  const item = request.data;
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link className="text-sm text-blue-700 hover:underline" to="/requests">
        ← Requests
      </Link>
      <div>
        <p className="text-sm text-slate-500">{item.reference}</p>
        <h1 className="mt-2 text-3xl font-semibold">{item.title ?? 'Service request'}</h1>
        <div className="mt-3 flex flex-wrap gap-2">
          <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
            {item.status}
          </span>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
            {item.priority}
          </span>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
            SLA: {item.slaState}
          </span>
        </div>
        {user?.role === 'INTAKE' && (item.status === 'NEW' || item.status === 'TRIAGED') && (
          <div className="mt-4 flex gap-3">
            <Link
              className="rounded-md bg-slate-700 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
              to={`/requests/${id}/edit`}
            >
              Edit request
            </Link>
            {item.status === 'NEW' && (
              <Button
                disabled={triage.isPending}
                onClick={() => {
                  if (window.confirm(`Triage ${item.reference}?`)) triage.mutate();
                }}
              >
                {triage.isPending ? 'Triaging…' : 'Triage request'}
              </Button>
            )}
          </div>
        )}
        {triage.isError && (
          <p className="mt-3 text-sm text-red-700">
            {triage.error.message}. Refresh and try again.
          </p>
        )}
      </div>
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <dl className="grid gap-5 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-slate-500">Customer</dt>
            <dd>{item.customer?.name}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Location</dt>
            <dd>{item.location?.label}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Created</dt>
            <dd>{new Date(item.createdAt).toLocaleString()} UTC</dd>
          </div>
          <div>
            <dt className="text-slate-500">Due</dt>
            <dd>{new Date(item.dueAt).toLocaleString()} UTC</dd>
          </div>
        </dl>
        {item.description && (
          <div className="mt-6 border-t border-slate-100 pt-5">
            <h2 className="font-semibold">Description</h2>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">
              {item.description}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
