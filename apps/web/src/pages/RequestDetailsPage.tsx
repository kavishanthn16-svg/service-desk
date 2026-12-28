import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import {
  applyRequestAction,
  assignRequest,
  getEligibleTechnicians,
  getRequest,
  getRequestEvents,
} from '@/lib/api';
import { useState } from 'react';
import { useAuth } from '@/auth/AuthProvider';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';
import {
  CheckCircle2,
  LockKeyhole,
  MessageSquare,
  Pencil,
  PlusCircle,
  RefreshCw,
  UserPlus,
} from 'lucide-react';

function eventDescription(
  event: NonNullable<import('@/lib/api').ServiceRequest['events']>[number],
) {
  const actor = event.actor?.fullName ?? 'Staff member';
  const changes = event.changes ?? {};
  switch (event.type) {
    case 'CREATED':
      return `Service request created by ${actor}.`;
    case 'UPDATED': {
      const priority = changes.priority as { from?: string; to?: string } | undefined;
      return priority
        ? `Priority changed from ${priority.from} to ${priority.to} by ${actor}.`
        : `Request details updated by ${actor}.`;
    }
    case 'TRIAGED':
      return `Request triaged by ${actor}.`;
    case 'ASSIGNED':
      return `Assigned to ${(changes.technicianName as string | undefined) ?? 'a technician'} by ${actor}.`;
    case 'REASSIGNED':
      return `Reassigned to ${(changes.newTechnicianName as string | undefined) ?? 'a new technician'} by ${actor}.`;
    case 'PROGRESS':
      return `${actor} added a progress update.`;
    case 'RESOLVED':
      return `Request resolved by ${actor}.`;
    case 'CLOSED':
      return `Request closed by ${actor}.`;
    default:
      return `Request activity recorded by ${actor}.`;
  }
}

function eventIcon(type: string) {
  if (type === 'CREATED') return PlusCircle;
  if (type === 'UPDATED') return Pencil;
  if (type === 'ASSIGNED' || type === 'REASSIGNED')
    return type === 'ASSIGNED' ? UserPlus : RefreshCw;
  if (type === 'PROGRESS') return MessageSquare;
  if (type === 'RESOLVED') return CheckCircle2;
  if (type === 'CLOSED') return LockKeyhole;
  return CheckCircle2;
}
export function RequestDetailsPage() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const client = useQueryClient();
  const [technicianId, setTechnicianId] = useState('');
  const [workNote, setWorkNote] = useState('');
  const [confirmAction, setConfirmAction] = useState<
    'TRIAGE' | 'ASSIGN' | 'REASSIGN' | 'RESOLVE' | 'CLOSE' | null
  >(null);
  const notify = useToast();
  const request = useQuery({ queryKey: ['request', id], queryFn: () => getRequest(id) });
  const history = useQuery({
    queryKey: ['request-events', id],
    queryFn: () => getRequestEvents(id),
  });
  const triage = useMutation({
    mutationFn: () =>
      applyRequestAction(id, { action: 'TRIAGE', version: request.data?.version ?? 0 }),
    onSuccess: (data) => {
      client.setQueryData(['request', id], data);
      void client.invalidateQueries({ queryKey: ['requests'] });
      notify('Request triaged successfully.');
    },
  });
  const technicians = useQuery({
    queryKey: ['eligible-technicians'],
    queryFn: getEligibleTechnicians,
    enabled:
      user?.role === 'COORDINATOR' &&
      (request.data?.status === 'TRIAGED' || request.data?.status === 'ASSIGNED'),
  });
  const assignment = useMutation({
    mutationFn: () =>
      assignRequest(id, {
        action: request.data?.status === 'TRIAGED' ? 'ASSIGN' : 'REASSIGN',
        technicianId,
        version: request.data?.version ?? 0,
      }),
    onSuccess: (data) => {
      client.setQueryData(['request', id], data);
      void client.invalidateQueries({ queryKey: ['requests'] });
      notify(
        `${request.data?.status === 'TRIAGED' ? 'Technician assigned' : 'Technician reassigned'} successfully.`,
      );
    },
  });
  const workMutation = useMutation({
    mutationFn: (input: Parameters<typeof applyRequestAction>[1]) => applyRequestAction(id, input),
    onSuccess: (data, input) => {
      client.setQueryData(['request', id], data);
      setWorkNote('');
      void client.invalidateQueries({ queryKey: ['requests'] });
      notify(
        input.action === 'PROGRESS'
          ? 'Progress update added successfully.'
          : input.action === 'RESOLVE'
            ? 'Request resolved successfully.'
            : 'Request closed successfully.',
      );
    },
  });
  if (request.isPending) return <div>Loading request…</div>;
  if (request.isError)
    return (
      <div className="rounded-lg bg-red-50 p-5 text-red-800">Request could not be loaded.</div>
    );
  const item = request.data;
  const events = history.data ?? item.events ?? [];
  const selectedTechnician = technicians.data?.find((technician) => technician.id === technicianId);
  const confirmDescription =
    confirmAction === 'TRIAGE'
      ? `${item.reference} will become available for technician assignment.`
      : confirmAction === 'ASSIGN'
        ? `Assign ${item.reference} to ${selectedTechnician?.fullName ?? 'the selected technician'}? Priority: ${item.priority}. Due: ${new Date(item.dueAt).toLocaleString()}.`
        : confirmAction === 'REASSIGN'
          ? `Reassign ${item.reference} from ${item.assignedTechnician?.fullName ?? 'the current technician'} to ${selectedTechnician?.fullName ?? 'the selected technician'}?`
          : confirmAction === 'RESOLVE'
            ? `Resolve ${item.reference} using the resolution notes you entered?`
            : `Close ${item.reference}? It will become read-only. The assigned technician is ${item.assignedTechnician?.fullName ?? 'not assigned'} and the resolution notes will be retained.`;
  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <Link className="text-sm text-blue-700 hover:underline" to="/requests">
        ← Requests
      </Link>
      <div>
        <p className="text-sm text-slate-500">{item.reference}</p>
        <h1 className="mt-2 text-3xl font-semibold">{item.title ?? 'Service request'}</h1>
        <div className="mt-3 flex flex-wrap items-center gap-2">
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
          <div className="mt-4 flex flex-wrap items-center gap-3">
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
                  setConfirmAction('TRIAGE');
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
        {user?.role === 'COORDINATOR' &&
          (item.status === 'TRIAGED' || item.status === 'ASSIGNED') && (
            <div className="mt-4 rounded-lg border border-indigo-100 bg-indigo-50 p-4">
              <h2 className="font-semibold text-indigo-950">
                {item.status === 'TRIAGED' ? 'Assign technician' : 'Reassign technician'}
              </h2>
              <p className="mt-1 text-sm text-indigo-800">
                Select an active technician for {item.reference}.
              </p>
              <div className="mt-3 flex flex-col gap-3 sm:flex-row">
                <select
                  aria-label="Eligible technician"
                  className="rounded-md border border-indigo-200 bg-white p-2 text-sm"
                  value={technicianId}
                  onChange={(event) => setTechnicianId(event.target.value)}
                >
                  <option value="">Select technician</option>
                  {technicians.data?.map((technician) => (
                    <option key={technician.id} value={technician.id}>
                      {technician.fullName}
                    </option>
                  ))}
                </select>
                <Button
                  disabled={!technicianId || assignment.isPending || technicians.isPending}
                  onClick={() =>
                    setConfirmAction(item.status === 'TRIAGED' ? 'ASSIGN' : 'REASSIGN')
                  }
                >
                  {assignment.isPending
                    ? 'Saving…'
                    : item.status === 'TRIAGED'
                      ? 'Assign'
                      : 'Reassign'}
                </Button>
              </div>
              {technicians.isError && (
                <p className="mt-2 text-sm text-red-700">
                  Eligible technicians could not be loaded.
                </p>
              )}
              {technicians.isSuccess && technicians.data.length === 0 && (
                <p className="mt-2 text-sm text-amber-800">No active technicians are available.</p>
              )}
              {assignment.isError && (
                <p className="mt-2 text-sm text-red-700">
                  {assignment.error.message}. Refresh and try again.
                </p>
              )}
            </div>
          )}
        {user?.role === 'TECHNICIAN' &&
          item.status === 'ASSIGNED' &&
          item.assignedTechnicianId === user.id && (
            <div className="mt-4 rounded-lg border border-amber-100 bg-amber-50 p-4">
              <h2 className="font-semibold text-amber-950">Technician work</h2>
              <p className="mt-1 text-sm text-amber-800">
                Assigned to {item.assignedTechnician?.fullName ?? 'you'}.
              </p>
              <textarea
                aria-label="Progress or resolution notes"
                className="mt-3 min-h-24 w-full rounded-md border border-amber-200 bg-white p-2 text-sm"
                placeholder="Enter progress or resolution notes"
                value={workNote}
                onChange={(event) => setWorkNote(event.target.value)}
              />
              <div className="mt-3 flex flex-wrap gap-3">
                <Button
                  disabled={!workNote.trim() || workMutation.isPending}
                  onClick={() =>
                    workMutation.mutate({
                      action: 'PROGRESS',
                      version: item.version,
                      note: workNote,
                    })
                  }
                >
                  Add progress
                </Button>
                <Button
                  disabled={!workNote.trim() || workMutation.isPending}
                  className="bg-emerald-600 hover:bg-emerald-700"
                  onClick={() => setConfirmAction('RESOLVE')}
                >
                  Resolve request
                </Button>
              </div>
              {workMutation.isError && (
                <p className="mt-2 text-sm text-red-700">
                  {workMutation.error.message}. Refresh and try again.
                </p>
              )}
            </div>
          )}
        {user?.role === 'COORDINATOR' && item.status === 'RESOLVED' && (
          <div className="mt-4 rounded-lg border border-emerald-100 bg-emerald-50 p-4">
            <h2 className="font-semibold text-emerald-950">Resolution ready for closure</h2>
            <p className="mt-1 text-sm text-emerald-800">{item.resolutionNotes}</p>
            <Button
              className="mt-3 bg-slate-700 hover:bg-slate-800"
              disabled={workMutation.isPending}
              onClick={() => setConfirmAction('CLOSE')}
            >
              Close request
            </Button>
          </div>
        )}
      </div>
      <section className="motion-reveal is-visible rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <dl className="grid gap-x-8 gap-y-5 text-sm sm:grid-cols-2 lg:grid-cols-4">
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
      <section
        className="motion-reveal is-visible rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
        aria-labelledby="activity-heading"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 id="activity-heading" className="text-xl font-semibold">
            Activity history
          </h2>
          {history.isError && (
            <button
              className="text-sm font-medium text-blue-700 hover:underline"
              onClick={() => history.refetch()}
            >
              Retry
            </button>
          )}
        </div>
        {history.isPending && <p className="mt-4 text-sm text-slate-500">Loading activity…</p>}
        {history.isError && (
          <p className="mt-4 text-sm text-red-700">Activity history could not be loaded.</p>
        )}
        {history.isSuccess && events.length === 0 && (
          <p className="mt-4 text-sm text-slate-500">No activity recorded yet.</p>
        )}
        {events.length > 0 && (
          <ol className="timeline-list mt-5 space-y-5">
            {events.map((event) => {
              const Icon = eventIcon(event.type);
              return (
                <li
                  key={`${event.type}-${event.occurredAt}-${event.actor?.fullName ?? ''}`}
                  className="relative flex gap-3"
                >
                  <div
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-600"
                    aria-hidden="true"
                  >
                    <Icon size={16} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-slate-900">{eventDescription(event)}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {event.actor?.role ?? 'STAFF'} · {new Date(event.occurredAt).toLocaleString()}
                    </p>
                    {event.note && (
                      <p className="mt-2 whitespace-pre-wrap break-words rounded-md bg-slate-50 p-3 text-sm text-slate-700">
                        {event.note}
                      </p>
                    )}
                    {(event.previousStatus || event.newStatus) && (
                      <p className="mt-2 text-xs text-slate-500">
                        {event.previousStatus ?? '—'} → {event.newStatus ?? '—'}
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>
      <ConfirmDialog
        open={Boolean(confirmAction)}
        title={
          confirmAction === 'TRIAGE'
            ? 'Triage request?'
            : confirmAction === 'ASSIGN'
              ? 'Assign technician?'
              : confirmAction === 'REASSIGN'
                ? 'Reassign technician?'
                : confirmAction === 'RESOLVE'
                  ? 'Resolve request?'
                  : 'Close request?'
        }
        description={confirmDescription}
        confirmLabel={
          confirmAction === 'TRIAGE'
            ? 'Triage request'
            : confirmAction === 'ASSIGN'
              ? 'Assign technician'
              : confirmAction === 'REASSIGN'
                ? 'Reassign technician'
                : confirmAction === 'RESOLVE'
                  ? 'Resolve request'
                  : 'Close request'
        }
        pending={triage.isPending || assignment.isPending || workMutation.isPending}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          if (confirmAction === 'TRIAGE') triage.mutate();
          if (confirmAction === 'ASSIGN' || confirmAction === 'REASSIGN') assignment.mutate();
          if (confirmAction === 'RESOLVE')
            workMutation.mutate({
              action: 'RESOLVE',
              version: item.version,
              resolutionNotes: workNote,
            });
          if (confirmAction === 'CLOSE')
            workMutation.mutate({ action: 'CLOSE', version: item.version });
          setConfirmAction(null);
        }}
      />
    </div>
  );
}
