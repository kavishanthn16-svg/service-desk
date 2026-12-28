import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Clock4,
  Plus,
  RefreshCw,
  Users,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { useAuth } from '@/auth/AuthProvider';
import { Button } from '@/components/ui/button';
import { AnimatedNumber, Reveal } from '@/components/ui/motion';
import { getHealth, getRequests } from '@/lib/api';

export function OverviewPage() {
  const { user } = useAuth();
  const health = useQuery({
    queryKey: ['health'],
    queryFn: ({ signal }) => getHealth(signal),
    retry: false,
  });
  const requests = useQuery({
    queryKey: ['requests', 'overview'],
    queryFn: () => getRequests({ pageSize: 5 }),
    retry: false,
  });
  const firstName = user?.fullName.split(' ')[0] ?? 'there';
  const counts = requests.data?.counts;
  return (
    <div className="ui-page">
      <section className="relative min-h-[205px] overflow-hidden rounded-[1.75rem] bg-[#0b4c93] px-6 py-7 text-white shadow-xl shadow-blue-900/10 sm:px-9 sm:py-9">
        <div
          className="image-enter absolute inset-0 bg-[linear-gradient(90deg,rgb(8_52_105_/_0.94),rgb(13_86_165_/_0.75),rgb(12_72_137_/_0.18)),url('/images/dashboard-technician.png')] bg-cover bg-center"
          aria-hidden="true"
        />
        <div className="relative max-w-xl">
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-blue-100">
            Workspace overview
          </p>
          <h1 className="text-3xl font-bold tracking-[-0.04em] sm:text-4xl">
            Good morning, {firstName}
          </h1>
          <p className="mt-3 max-w-md text-sm leading-6 text-blue-50/90">
            Here’s an overview of your service activity and the work that needs your attention.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              to="/requests"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-blue-700 shadow-lg hover:bg-blue-50"
            >
              <ClipboardList size={16} />
              View service queue
            </Link>
            {user?.role === 'INTAKE' && (
              <Link
                to="/requests/new"
                className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-4 py-2.5 text-sm font-bold text-white backdrop-blur hover:bg-white/20"
              >
                <Plus size={16} />
                New request
              </Link>
            )}
          </div>
        </div>
      </section>
      <section className="ui-card grid overflow-hidden sm:grid-cols-2 xl:grid-cols-[1.15fr_1fr_1fr_1fr]">
        <SummaryCard
          label="Total requests"
          value={counts?.total}
          icon={<ClipboardList />}
          tone="blue"
          href="/requests"
        />
        <SummaryCard
          label="New"
          value={counts?.NEW}
          icon={<Clock4 />}
          tone="slate"
          href="/requests?status=NEW"
        />
        <SummaryCard
          label="Assigned"
          value={counts?.ASSIGNED}
          icon={<Users />}
          tone="indigo"
          href="/requests?status=ASSIGNED"
        />
        <SummaryCard
          label="Overdue"
          value={counts?.overdue}
          icon={<AlertCircle />}
          tone="red"
          href="/requests?overdue=true"
        />
      </section>
      <Reveal className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(19rem,0.65fr)]">
        <div className="ui-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#eaf1f7] px-5 py-4">
            <div>
              <p className="ui-eyebrow">Operational view</p>
              <h2 className="mt-1 text-lg font-bold text-[#102a43]">Recent service requests</h2>
            </div>
            <Link to="/requests" className="text-sm font-bold text-blue-600 hover:text-blue-800">
              View all
            </Link>
          </div>
          {requests.data?.items?.length ? (
            <div className="divide-y divide-slate-100">
              {requests.data.items.map((item) => (
                <Link
                  key={item.id}
                  to={`/requests/${item.id}`}
                  className="flex items-center justify-between gap-4 px-5 py-4 transition hover:bg-blue-50/50"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[#102a43]">
                      {item.title ?? 'Service request'}
                    </p>
                    <p className="mt-1 text-xs text-[#52667a]">
                      {item.reference} · {item.customer?.name ?? 'Customer'}
                    </p>
                  </div>
                  <StatusPill status={item.status} />
                </Link>
              ))}
            </div>
          ) : (
            <p className="p-6 text-sm text-slate-500">
              No recent requests are available for your workspace.
            </p>
          )}
        </div>
        <div className="ui-card p-5">
          <p className="ui-eyebrow">System status</p>
          <h2 className="mt-1 text-lg font-bold text-[#102a43]">ServiceDesk health</h2>
          <div className="mt-5">
            {health.isPending && (
              <StatusCard
                icon={<Clock3 className="text-blue-600" />}
                title="Checking availability"
                message="Connecting to the backend…"
              />
            )}
            {health.isError && (
              <StatusCard
                icon={<AlertCircle className="text-amber-600" />}
                title="Backend unavailable"
                message="The API could not be reached."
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
                message={`Last checked ${new Date(health.data.timestamp).toLocaleTimeString()}.`}
                action={
                  <Button
                    className="bg-slate-700 hover:bg-slate-800"
                    onClick={() => health.refetch()}
                  >
                    <RefreshCw size={16} className="mr-2 inline" />
                    Check again
                  </Button>
                }
              />
            )}
          </div>
        </div>
      </Reveal>
    </div>
  );
}

function SummaryCard({
  label,
  value,
  icon,
  tone,
  href,
}: {
  label: string;
  value?: number;
  icon: React.ReactNode;
  tone: 'blue' | 'slate' | 'indigo' | 'red';
  href: string;
}) {
  const tones = {
    blue: 'bg-blue-50 text-blue-600',
    slate: 'bg-slate-100 text-slate-600',
    indigo: 'bg-indigo-50 text-indigo-600',
    red: 'bg-red-50 text-red-600',
  };
  return (
    <Link
      to={href}
      className="group border-r border-b border-[#dfeaf5] p-5 transition duration-200 hover:bg-blue-50/30 xl:last:border-r-0"
    >
      <div className="flex items-start justify-between">
        <span className={`rounded-xl p-2.5 ${tones[tone]}`}>{icon}</span>
        <span className="text-slate-300 transition group-hover:text-blue-500">↗</span>
      </div>
      <p className="mt-5 text-sm font-semibold text-[#52667a]">{label}</p>
      <p className="mt-1 text-3xl font-bold tracking-tight text-[#102a43]">
        <AnimatedNumber value={value} />
      </p>
    </Link>
  );
}
function StatusPill({ status }: { status: string }) {
  return (
    <span className="shrink-0 rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-blue-700">
      {status}
    </span>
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
    <section className="rounded-2xl border border-[#dfeaf5] bg-white p-4 shadow-sm">
      <div className="flex flex-col gap-4">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-slate-50 p-2.5">{icon}</div>
          <div>
            <h2 className="text-sm font-bold text-[#102a43]">{title}</h2>
            <p className="mt-1 text-xs leading-5 text-[#52667a]">{message}</p>
          </div>
        </div>
        {action}
      </div>
    </section>
  );
}
