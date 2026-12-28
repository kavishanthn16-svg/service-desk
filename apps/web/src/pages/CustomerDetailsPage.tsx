import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { createLocation, getCustomer, setCustomerStatus, type LocationInput } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/dialog';
import { UnsavedChangesGuard } from '@/components/UnsavedChangesGuard';
import { useToast } from '@/components/ui/toast';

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
  const [statusToConfirm, setStatusToConfirm] = useState<'ACTIVE' | 'INACTIVE' | null>(null);
  const [discardLocationOpen, setDiscardLocationOpen] = useState(false);
  const notify = useToast();
  const customer = useQuery({ queryKey: ['customer', id], queryFn: () => getCustomer(id) });
  const statusMutation = useMutation({
    mutationFn: (status: 'ACTIVE' | 'INACTIVE') => setCustomerStatus(id, status),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['customer', id] });
      void queryClient.invalidateQueries({ queryKey: ['customers'] });
      notify(
        `Customer ${updated.status === 'ACTIVE' ? 'reactivated' : 'deactivated'} successfully.`,
      );
    },
  });
  const locationMutation = useMutation({
    mutationFn: () => createLocation(id, location),
    onSuccess: () => {
      setShowLocationForm(false);
      setLocation(emptyLocation);
      void queryClient.invalidateQueries({ queryKey: ['customer', id] });
      notify('Service location added successfully.');
    },
  });
  const locationDirty = useMemo(
    () => JSON.stringify(location) !== JSON.stringify(emptyLocation),
    [location],
  );
  if (customer.isPending) return <div>Loading customer…</div>;
  if (customer.isError)
    return (
      <div className="rounded-lg bg-red-50 p-5 text-red-800">Customer could not be loaded.</div>
    );
  const data = customer.data;
  const primary = data.contacts?.find((contact) => contact.type === 'PRIMARY');
  const setField = (field: keyof LocationInput, value: string) =>
    setLocation((current) => ({ ...current, [field]: value }));
  const closeLocationForm = () => {
    if (locationDirty) setDiscardLocationOpen(true);
    else setShowLocationForm(false);
  };
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <UnsavedChangesGuard
        isDirty={showLocationForm && locationDirty && !locationMutation.isSuccess}
      />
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
          onClick={() => setStatusToConfirm(data.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE')}
          disabled={statusMutation.isPending}
        >
          {data.status === 'ACTIVE' ? 'Deactivate customer' : 'Reactivate customer'}
        </Button>
        {statusMutation.isError && (
          <p className="mt-2 text-sm text-red-700" role="alert">
            {statusMutation.error instanceof Error
              ? statusMutation.error.message
              : 'Unable to update the customer status. Please try again.'}
          </p>
        )}
      </div>
      <section className="motion-reveal is-visible grid items-start gap-5 md:grid-cols-[minmax(15rem,0.72fr)_minmax(0,1.28fr)]">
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
              <Button
                type="button"
                onClick={() => (showLocationForm ? closeLocationForm() : setShowLocationForm(true))}
              >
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
              <div className="flex flex-wrap justify-end gap-3 pt-2">
                <Button
                  type="button"
                  className="bg-slate-200 text-slate-800 hover:bg-slate-300"
                  onClick={closeLocationForm}
                  disabled={locationMutation.isPending}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={locationMutation.isPending}>
                  {locationMutation.isPending ? 'Saving…' : 'Save location'}
                </Button>
              </div>
              {locationMutation.isError && (
                <p className="text-sm text-red-700" role="alert">
                  {locationMutation.error instanceof Error
                    ? locationMutation.error.message
                    : 'Unable to add the service location. Please try again.'}
                </p>
              )}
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
      {statusToConfirm && (
        <ConfirmDialog
          open
          title={statusToConfirm === 'INACTIVE' ? 'Deactivate customer?' : 'Reactivate customer?'}
          description={
            statusToConfirm === 'INACTIVE'
              ? `${data.name} will no longer be available for new service requests. Existing locations and service history will be preserved.`
              : `${data.name} will become available for new service requests again.`
          }
          confirmLabel={
            statusToConfirm === 'INACTIVE' ? 'Deactivate customer' : 'Reactivate customer'
          }
          pending={statusMutation.isPending}
          onCancel={() => setStatusToConfirm(null)}
          onConfirm={() => {
            statusMutation.mutate(statusToConfirm, { onSettled: () => setStatusToConfirm(null) });
          }}
          tone={statusToConfirm === 'INACTIVE' ? 'danger' : 'primary'}
        />
      )}
      <ConfirmDialog
        open={discardLocationOpen}
        title="Discard location changes?"
        description="You have entered location details. If you close this form, those changes will be lost."
        confirmLabel="Discard changes"
        onCancel={() => setDiscardLocationOpen(false)}
        onConfirm={() => {
          setDiscardLocationOpen(false);
          setLocation(emptyLocation);
          setShowLocationForm(false);
        }}
        tone="danger"
      />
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
