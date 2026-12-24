import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { getRequest } from '@/lib/api';
export function RequestDetailsPage() {
  const { id = '' } = useParams();
  const request = useQuery({ queryKey: ['request', id], queryFn: () => getRequest(id) });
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
