import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getRequest, updateRequest, type Priority } from '@/lib/api';
import { useAuth } from '@/auth/AuthProvider';
import { Button } from '@/components/ui/button';
import { UnsavedChangesGuard } from '@/components/UnsavedChangesGuard';
import { useToast } from '@/components/ui/toast';

const priorities: Priority[] = ['URGENT', 'NORMAL', 'LOW'];

export function RequestEditPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const client = useQueryClient();
  const { user } = useAuth();
  const notify = useToast();
  const query = useQuery({ queryKey: ['request', id], queryFn: () => getRequest(id) });
  const [form, setForm] = useState({
    category: '',
    title: '',
    description: '',
    priority: 'NORMAL' as Priority,
  });
  const mutation = useMutation({
    mutationFn: () => updateRequest(id, { ...form, version: query.data?.version ?? 0 }),
    onSuccess: (data) => {
      client.setQueryData(['request', id], data);
      void client.invalidateQueries({ queryKey: ['requests'] });
      notify('Request details updated successfully.');
      navigate(`/requests/${id}`);
    },
  });
  useEffect(() => {
    if (query.data) {
      setForm({
        category: query.data.category ?? '',
        title: query.data.title ?? '',
        description: query.data.description ?? '',
        priority: query.data.priority,
      });
    }
  }, [query.data]);
  if (user?.role !== 'INTAKE')
    return (
      <div className="rounded-lg bg-red-50 p-5 text-red-800">
        You are not authorized to edit requests.
      </div>
    );
  if (query.isPending) return <div>Loading request…</div>;
  if (query.isError || !query.data)
    return (
      <div className="rounded-lg bg-red-50 p-5 text-red-800">Request could not be loaded.</div>
    );
  const previewDue = new Date(
    new Date(query.data.createdAt).getTime() +
      { URGENT: 4, NORMAL: 24, LOW: 72 }[form.priority] * 60 * 60 * 1000,
  );
  const isDirty =
    form.category !== (query.data.category ?? '') ||
    form.title !== (query.data.title ?? '') ||
    form.description !== (query.data.description ?? '') ||
    form.priority !== query.data.priority;
  if (query.data.status !== 'NEW' && query.data.status !== 'TRIAGED') {
    return (
      <div className="rounded-lg bg-amber-50 p-5 text-amber-800">
        This request can no longer be corrected.
      </div>
    );
  }
  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      <UnsavedChangesGuard isDirty={isDirty && !mutation.isSuccess} />
      <Link className="text-sm text-blue-700 hover:underline" to={`/requests/${id}`}>
        ← Request details
      </Link>
      <div>
        <p className="text-sm text-slate-500">{query.data.reference}</p>
        <h1 className="mt-2 text-3xl font-semibold">Edit request</h1>
      </div>
      <form
        className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
        onSubmit={(event) => {
          event.preventDefault();
          mutation.mutate();
        }}
      >
        <label className="block text-sm font-medium">
          Category
          <input
            required
            maxLength={120}
            className="mt-1 w-full rounded-md border p-2"
            value={form.category}
            onChange={(event) => setForm({ ...form, category: event.target.value })}
          />
        </label>
        <label className="block text-sm font-medium">
          Title
          <input
            required
            maxLength={200}
            className="mt-1 w-full rounded-md border p-2"
            value={form.title}
            onChange={(event) => setForm({ ...form, title: event.target.value })}
          />
        </label>
        <label className="block text-sm font-medium">
          Description
          <textarea
            required
            maxLength={10000}
            className="mt-1 min-h-32 w-full rounded-md border p-2"
            value={form.description}
            onChange={(event) => setForm({ ...form, description: event.target.value })}
          />
        </label>
        <label className="block text-sm font-medium">
          Priority
          <select
            className="mt-1 w-full rounded-md border p-2"
            value={form.priority}
            onChange={(event) => setForm({ ...form, priority: event.target.value as Priority })}
          >
            {priorities.map((priority) => (
              <option key={priority}>{priority}</option>
            ))}
          </select>
        </label>
        <div className="rounded-md bg-slate-50 p-3 text-sm text-slate-600">
          Current deadline: {new Date(query.data.dueAt).toLocaleString()}
          <br />
          Updated deadline preview: {previewDue.toLocaleString()}
        </div>
        {mutation.isError && (
          <p className="rounded-md bg-red-50 p-3 text-sm text-red-800">
            {mutation.error.message}. Refresh the request and try again.
          </p>
        )}
        <div className="flex gap-3">
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Saving…' : 'Save changes'}
          </Button>
          <Button
            type="button"
            className="bg-slate-600 hover:bg-slate-700"
            onClick={() => navigate(`/requests/${id}`)}
          >
            Cancel
          </Button>
        </div>
      </form>
    </div>
  );
}
