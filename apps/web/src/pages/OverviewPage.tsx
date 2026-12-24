import { AlertCircle, CheckCircle2, Clock3, RefreshCw } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { getHealth } from '@/lib/api';

export function OverviewPage() {
  const health = useQuery({
    queryKey: ['health'],
    queryFn: ({ signal }) => getHealth(signal),
    retry: false,
  });
  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-8">
        <p className="mb-2 text-sm font-medium text-blue-600">Workspace overview</p>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">
          Good morning
        </h1>
        <p className="mt-2 text-slate-500">
          Monitor ServiceDesk availability and continue your work from one place.
        </p>
      </div>
      {health.isPending && (
        <StatusCard
          icon={<Clock3 className="text-blue-600" />}
          title="Checking API availability"
          message="Connecting to the ServiceDesk backend…"
        />
      )}
      {health.isError && (
        <StatusCard
          icon={<AlertCircle className="text-amber-600" />}
          title="Backend unavailable"
          message="The API could not be reached. Start the backend and retry the check."
          action={
            <Button onClick={() => health.refetch()}>
              <RefreshCw size={16} className="mr-2 inline" />
              Retry connection
            </Button>
          }
        />
      )}
      {health.isSuccess && (
        <StatusCard
          icon={<CheckCircle2 className="text-emerald-600" />}
          title="Backend available"
          message={`Connected to ${health.data.service}. Last checked ${new Date(health.data.timestamp).toLocaleTimeString()}.`}
          action={
            <Button className="bg-slate-700 hover:bg-slate-800" onClick={() => health.refetch()}>
              <RefreshCw size={16} className="mr-2 inline" />
              Check again
            </Button>
          }
        />
      )}
      <section className="mt-6 rounded-xl border border-dashed border-slate-300 bg-white p-6">
        <h2 className="font-semibold text-slate-900">Your workspace is ready</h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
          Customer records, service locations and request workflows will appear here as they are
          added in the next implementation stages.
        </p>
      </section>
    </div>
  );
}

function StatusCard({
  icon,
  title,
  message,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  message: string;
  action?: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-4">
          <div className="rounded-lg bg-slate-50 p-3">{icon}</div>
          <div>
            <h2 className="font-semibold text-slate-900">{title}</h2>
            <p className="mt-1 text-sm text-slate-500">{message}</p>
          </div>
        </div>
        {action}
      </div>
    </section>
  );
}
