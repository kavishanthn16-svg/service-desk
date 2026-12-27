import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { createLocation, getCustomer, setCustomerStatus, type LocationInput } from '@/lib/api';
import { Button } from '@/components/ui/button';

const emptyLocation: LocationInput = {
  label: '',
  address: '',
  contactName: '',
  contactEmail: '',
  contactPhone: '',
};

export function CustomerDetailsPage() {
  const { id = '' } = useParams();
  const queryClient = useQueryClient();
  const [showLocationForm, setShowLocationForm] = useState(false);
  const [location, setLocation] = useState(emptyLocation);
  const customer = useQuery({ queryKey: ['customer', id], queryFn: () => getCustomer(id) });
  const statusMutation = useMutation({
    mutationFn: (status: 'ACTIVE' | 'INACTIVE') => setCustomerStatus(id, status),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['customer', id] });
      void queryClient.invalidateQueries({ queryKey: ['customers'] });
    },
  });
  const locationMutation = useMutation({
    mutationFn: () => createLocation(id, location),
    onSuccess: () => {
      setShowLocationForm(false);
      setLocation(emptyLocation);
      void queryClient.invalidateQueries({ queryKey: ['customer', id] });
    },
  });
  if (customer.isPending) return <div>Loading customer…</div>;
  if (customer.isError)
    return (
      <div className="rounded-lg bg-red-50 p-5 text-red-800">Customer could not be loaded.</div>
    );
  const data = customer.data;
  const primary = data.contacts?.find((contact) => contact.type === 'PRIMARY');
  const setField = (field: keyof LocationInput, value: string) =>
    setLocation((current) => ({ ...current, [field]: value }));
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Link className="text-sm text-blue-700 hover:underline" to="/customers">
        ← Customers
      </Link>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm text-slate-500">{data.reference}</p>
          <h1 className="text-3xl font-semibold">{data.name}</h1>
          <span
            className={`mt-3 inline-block rounded-full px-2.5 py-1 text-xs font-medium ${data.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}
          >
            {data.status}
          </span>
        </div>
        <Button
          className="bg-slate-200 text-slate-800 hover:bg-slate-300"
          onClick={() => statusMutation.mutate(data.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE')}
          disabled={statusMutation.isPending}
        >
          {data.status === 'ACTIVE' ? 'Deactivate customer' : 'Reactivate customer'}
        </Button>
      </div>
      <section className="grid gap-5 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="font-semibold">Primary contact</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div>
              <dt className="text-slate-500">Name</dt>
              <dd>{primary?.name}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Email</dt>
              <dd>{primary?.emailNormalized}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Phone</dt>
              <dd>{primary?.phoneNormalized}</dd>
            </div>
          </dl>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="font-semibold">Service locations</h2>
              <p className="mt-1 text-sm text-slate-500">
                {data.locations?.length ?? 0} registered locations
              </p>
            </div>
            {data.status === 'ACTIVE' && (
              <Button type="button" onClick={() => setShowLocationForm((open) => !open)}>
                {showLocationForm ? 'Cancel' : 'Add location'}
              </Button>
            )}
          </div>
          {showLocationForm && (
            <form
              className="mt-4 space-y-3 rounded-lg border border-slate-200 p-4"
              onSubmit={(event) => {
                event.preventDefault();
                locationMutation.mutate();
              }}
            >
              <LocationField
                label="Label"
                value={location.label}
                onChange={(value) => setField('label', value)}
              />
              <LocationField
                label="Full address"
                value={location.address}
                onChange={(value) => setField('address', value)}
              />
              <LocationField
                label="Contact name"
                value={location.contactName}
                onChange={(value) => setField('contactName', value)}
              />
              <LocationField
                label="Contact email"
                value={location.contactEmail}
                onChange={(value) => setField('contactEmail', value)}
              />
              <LocationField
                label="Contact phone"
                value={location.contactPhone}
                onChange={(value) => setField('contactPhone', value)}
              />
              <Button type="submit" disabled={locationMutation.isPending}>
                {locationMutation.isPending ? 'Saving…' : 'Save location'}
              </Button>
            </form>
          )}
          <div className="mt-4 space-y-3">
            {data.locations?.map((item) => (
              <div key={item.id} className="rounded-lg bg-slate-50 p-3 text-sm">
                <p className="font-medium">{item.label}</p>
                <p className="mt-1 text-slate-600">{item.address}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {item.contact.emailNormalized} · {item.contact.phoneNormalized}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

function LocationField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block text-sm font-medium text-slate-700">
      {label}
      <input
        required
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-normal outline-none focus:border-blue-500"
      />
    </label>
  );
}
