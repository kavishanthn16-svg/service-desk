import { Activity, ClipboardList, LayoutDashboard, Menu, Settings, Users, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/auth/AuthProvider';

const navigation = [
  { label: 'Overview', icon: LayoutDashboard, current: true },
  { label: 'Customers', icon: Users, current: false },
  { label: 'Service requests', icon: ClipboardList, current: false },
];

type AppShellProps = { children?: ReactNode };
export function AppShell({ children }: AppShellProps) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-screen bg-[#f4f7fb] text-slate-900">
      <header className="sticky top-0 z-30 flex h-[4.5rem] items-center justify-between border-b border-slate-200/80 bg-white/95 px-4 shadow-[0_1px_12px_rgb(15_23_42_/_0.04)] backdrop-blur lg:px-8">
        <div className="flex items-center gap-3">
          <button
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            aria-label="Open navigation"
            onClick={() => setOpen(true)}
          >
            <Menu size={20} />
          </button>
          <div className="flex items-center gap-2 font-semibold tracking-tight">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-600 text-white shadow-sm shadow-blue-600/25">
              <Activity size={18} />
            </span>
            <span>ServiceDesk</span>
          </div>
        </div>
        <div className="flex items-center gap-3 text-sm text-slate-500">
          <span className="hidden border-r border-slate-200 pr-3 text-xs font-medium uppercase tracking-wider text-slate-400 sm:block">
            Internal operations
          </span>
          <div className="hidden text-right sm:block">
            <p className="font-medium text-slate-700">{user?.fullName}</p>
            <p className="text-xs uppercase tracking-wide text-slate-400">{user?.role}</p>
          </div>
          <button
            onClick={() => void logout()}
            className="h-9 w-9 rounded-full bg-blue-50 text-center text-xs font-bold text-blue-700 ring-4 ring-slate-50"
            aria-label="Sign out"
          >
            {user?.fullName.slice(0, 2).toUpperCase()}
          </button>
        </div>
      </header>
      <div className="flex min-h-[calc(100vh-4.5rem)]">
        {open && (
          <button
            className="fixed inset-0 z-10 bg-slate-900/20 lg:hidden"
            aria-label="Close navigation"
            onClick={() => setOpen(false)}
          />
        )}
        <aside
          className={`${open ? 'translate-x-0' : '-translate-x-full'} fixed inset-y-[4.5rem] left-0 z-20 w-72 border-r border-slate-200/80 bg-white p-5 shadow-xl shadow-slate-900/5 transition-transform lg:static lg:translate-x-0 lg:shadow-none`}
        >
          <div className="mb-4 flex justify-end lg:hidden">
            <button aria-label="Close navigation" onClick={() => setOpen(false)}>
              <X size={20} />
            </button>
          </div>
          <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Workspace
          </p>
          <nav className="space-y-1">
            {navigation.map(({ label, icon: Icon }) => {
              const href =
                label === 'Customers'
                  ? '/customers'
                  : label === 'Service requests'
                    ? '/requests'
                    : '/';
              const current =
                label === 'Customers'
                  ? location.pathname.startsWith('/customers')
                  : label === 'Service requests'
                    ? location.pathname.startsWith('/requests')
                    : location.pathname === '/';
              return (
                <Link
                  key={label}
                  to={href}
                  className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium ${current ? 'bg-blue-50 text-blue-700 shadow-sm shadow-blue-100' : 'text-slate-600 hover:bg-slate-50'}`}
                  onClick={() => setOpen(false)}
                >
                  <Icon size={18} />
                  {label}
                  {!current && label === 'Overview' && (
                    <span className="ml-auto text-xs text-slate-400">Soon</span>
                  )}
                </Link>
              );
            })}
          </nav>
          <div className="mt-8 border-t border-slate-100 pt-4">
            <a
              href="#"
              className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-slate-600"
            >
              <Settings size={18} />
              Settings<span className="ml-auto text-xs text-slate-400">Soon</span>
            </a>
          </div>
        </aside>
        <main className="min-w-0 flex-1 p-4 sm:p-7 lg:p-9">{children ?? <Outlet />}</main>
      </div>
    </div>
  );
}
