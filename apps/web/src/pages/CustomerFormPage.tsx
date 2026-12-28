import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ApiError, createCustomer, type CustomerInput } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { UnsavedChangesGuard } from '@/components/UnsavedChangesGuard';
import { useToast } from '@/components/ui/toast';

const initial: CustomerInput = { name: '', contactName: '', email: '', phone: '' };
export function CustomerFormPage() {
  const [form, setForm] = useState(initial);
  const [error, setError] = useState<ApiError | null>(null);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const notify = useToast();
  const mutation = useMutation({
    mutationFn: createCustomer,
    onSuccess: async (customer) => {
      await queryClient.invalidateQueries({ queryKey: ['customers'] });
      notify(`Customer ${customer.reference} created successfully.`);
      navigate(`/customers/${customer.id}`);
    },
    onError: (cause) =>
      setError(cause instanceof ApiError ? cause : new ApiError(500, 'Unable to create customer')),
  });
  const update = (field: keyof CustomerInput, value: string) =>
    setForm((current) => ({ ...current, [field]: value }));
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    mutation.mutate(form);
  };
  const duplicate = error?.details?.code === 'POSSIBLE_DUPLICATE';
  const confirm = () => {
    const fingerprint = error?.details?.fingerprint;
    if (typeof fingerprint === 'string')
      mutation.mutate({
        ...form,
        confirmSharedContact: true,
        reviewedContactFingerprint: fingerprint,
      });
  };
  const isDirty = useMemo(() => JSON.stringify(form) !== JSON.stringify(initial), [form]);
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <UnsavedChangesGuard isDirty={isDirty && !mutation.isSuccess} />
      <div>
        <Link className="text-sm text-blue-700 hover:underline" to="/customers">
          ← Customers
        </Link>
        <h1 className="mt-3 text-3xl font-semibold">Add customer</h1>
        <p className="mt-2 text-sm text-slate-500">
          Register a customer and their primary contact.
        </p>
      </div>
      {error && (
        <div
          className={`rounded-lg border p-4 text-sm ${duplicate ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-red-200 bg-red-50 text-red-800'}`}
        >
          <p className="font-semibold">{error.message}</p>
          {duplicate && (
            <>
              <p className="mt-2">
                Matching customer references:{' '}
                {((error.details?.matches as Array<{ reference: string }> | undefined) ?? [])
                  .map((match) => match.reference)
                  .join(', ')}
              </p>
              <div className="mt-4 flex gap-3">
                <Button type="button" onClick={confirm}>
                  Confirm shared contact
                </Button>
                <Button
                  type="button"
                  className="bg-slate-200 text-slate-800 hover:bg-slate-300"
                  onClick={() => setError(null)}
                >
                  Review details
                </Button>
              </div>
            </>
          )}
        </div>
      )}
      <form
        onSubmit={submit}
        className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <Field
          label="Customer name"
          value={form.name}
          onChange={(value) => update('name', value)}
          required
        />
        <Field
          label="Primary contact name"
          value={form.contactName}
          onChange={(value) => update('contactName', value)}
          required
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            label="Email"
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={(value) => update('email', value)}
            required
          />
          <Field
            label="Phone"
            type="tel"
            autoComplete="tel"
            value={form.phone}
            onChange={(value) => update('phone', value)}
            placeholder="+94770000000"
            required
          />
        </div>
        <p className="text-xs text-slate-500">
          Use an international phone number with country code, for example +94…
        </p>
        <div className="flex justify-end gap-3">
          <Link
            className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            to="/customers"
          >
            Cancel
          </Link>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Saving…' : 'Save customer'}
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
  type = 'text',
  placeholder,
  required,
  autoComplete,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  placeholder?: string;
  required?: boolean;
  autoComplete?: string;
}) {
  return (
    <label className="block text-sm font-medium text-slate-700">
      {label}
      <input
        required={required}
        type={type}
        value={value}
        placeholder={placeholder}
        autoComplete={autoComplete}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-normal outline-none focus:border-blue-500"
      />
    </label>
  );
}
