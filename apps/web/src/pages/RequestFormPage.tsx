import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ApiError,
  createRequest,
  getCustomers,
  getLocations,
  type Priority,
  type RequestInput,
} from '@/lib/api';
import { Button } from '@/components/ui/button';
import { UnsavedChangesGuard } from '@/components/UnsavedChangesGuard';
import { useToast } from '@/components/ui/toast';

export function RequestFormPage() {
  const [customerId, setCustomerId] = useState('');
  const [locationId, setLocationId] = useState('');
  const [category, setCategory] = useState('Repair');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<Priority>('NORMAL');
  const [clientRequestId] = useState(() => crypto.randomUUID());
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const notify = useToast();
  const customers = useQuery({
    queryKey: ['customers', 'active-for-request'],
    queryFn: () => getCustomers({ status: 'ACTIVE', pageSize: 100 }),
  });
  const locations = useQuery({
    queryKey: ['locations', customerId],
    queryFn: () => getLocations(customerId),
    enabled: Boolean(customerId),
  });
  useEffect(() => {
    setLocationId('');
  }, [customerId]);
  const mutation = useMutation({
    mutationFn: (input: RequestInput) => createRequest(input),
    onSuccess: async (request) => {
      await queryClient.invalidateQueries({ queryKey: ['requests'] });
      notify(`Service request ${request.reference} created successfully.`);
      navigate(`/requests/${request.id}`);
    },
    onError: (cause) =>
      setError(cause instanceof ApiError ? cause.message : 'Unable to create request'),
  });
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    mutation.mutate({
      customerId,
      locationId,
      category,
      title,
      description,
      priority,
      clientRequestId,
    });
  };
  const isDirty = Boolean(
    customerId ||
    locationId ||
    category !== 'Repair' ||
    title ||
    description ||
    priority !== 'NORMAL',
  );
  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      <UnsavedChangesGuard isDirty={isDirty && !mutation.isSuccess} />
      <div>
        <Link className="text-sm text-blue-700 hover:underline" to="/requests">
          ← Requests
        </Link>
        <h1 className="mt-3 text-3xl font-semibold">New service request</h1>
        <p className="mt-2 text-sm text-slate-500">
          The request key is preserved while this draft is retried.
        </p>
      </div>
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </div>
      )}
      <form
        onSubmit={submit}
        className="motion-stagger space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
      >
        <label className="block text-sm font-medium">
          Customer
          <select
            required
            value={customerId}
            onChange={(event) => setCustomerId(event.target.value)}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-normal"
          >
            <option value="">Select active customer</option>
            {customers.data?.items.map((item) => (
              <option key={item.id} value={item.id}>
                {item.reference} · {item.name}
              </option>
            ))}
          </select>
          {customers.isPending && (
            <p className="mt-1 text-xs text-slate-500">Loading active customers…</p>
          )}
          {customers.isError && (
            <p className="mt-1 text-sm text-red-700">
              Customers could not be loaded. Refresh and try again.
            </p>
          )}
        </label>
        <label className="block text-sm font-medium">
          Service location
          <select
            required
            disabled={!customerId}
            value={locationId}
            onChange={(event) => setLocationId(event.target.value)}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-normal"
          >
            <option value="">Select customer location</option>
            {locations.data?.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label} · {item.address}
              </option>
            ))}
          </select>
          {locations.isPending && (
            <p className="mt-1 text-xs text-slate-500">Loading service locations…</p>
          )}
          {customerId && locations.isSuccess && locations.data.length === 0 && (
            <p className="mt-1 text-sm text-amber-700">This customer has no service locations.</p>
          )}
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Category" value={category} onChange={setCategory} />
          <Field label="Title" value={title} onChange={setTitle} />
        </div>
        <label className="block text-sm font-medium">
          Description
          <textarea
            required
            minLength={1}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={10000}
            className="mt-1 min-h-32 w-full rounded-md border border-slate-300 px-3 py-2 font-normal"
          />
          <p className="text-right text-xs text-slate-500">{description.length}/10,000</p>
        </label>
        <label className="block text-sm font-medium">
          Priority
          <select
            value={priority}
            onChange={(event) => setPriority(event.target.value as Priority)}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-normal"
          >
            <option value="URGENT">Urgent · 4 hours</option>
            <option value="NORMAL">Normal · 24 hours</option>
            <option value="LOW">Low · 72 hours</option>
          </select>
        </label>
        <div className="flex justify-end gap-3">
          <Link
            className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            to="/requests"
          >
            Cancel
          </Link>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Submitting…' : 'Create request'}
          </Button>
        </div>
      </form>
    </div>
  );
}
function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block text-sm font-medium">
      {label}
      <input
        required
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-normal"
      />
    </label>
  );
}
