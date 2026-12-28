import {
  Activity,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/auth/AuthProvider';
import { ConfirmDialog } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';

const navigation = [
  { label: 'Overview', icon: LayoutDashboard, current: true },
  { label: 'Customers', icon: Users, current: false },
  { label: 'Service requests', icon: ClipboardList, current: false },
];

type AppShellProps = { children?: ReactNode };
export function AppShell({ children }: AppShellProps) {
  const { user, logout, isLoggingOut } = useAuth();
  const notify = useToast();
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const navRef = useRef<HTMLElement>(null);
  const itemRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const [indicator, setIndicator] = useState({ top: 0, height: 0 });
  useLayoutEffect(() => {
    const active = Object.values(itemRefs.current).find((item) => item?.dataset.current === 'true');
    if (active && navRef.current) {
      setIndicator({ top: active.offsetTop, height: active.offsetHeight });
    }
  }, [location.pathname, open]);
  async function confirmLogout() {
    setLogoutError('');
    try {
      await logout();
      setLogoutOpen(false);
      notify('You have been logged out successfully.');
      navigate('/login', { replace: true });
    } catch (error) {
      setLogoutError(
        error instanceof Error ? error.message : 'Unable to log out. Please try again.',
      );
    }
  }
  return (
    <div className="min-h-screen bg-[#f5f9ff] text-[#102a43]">
      <header className="sticky top-0 z-30 flex h-[4.75rem] items-center justify-between border-b border-[#dfeaf5] bg-white/90 px-4 shadow-[0_4px_20px_rgb(16_42_67_/_0.04)] backdrop-blur-xl lg:px-8">
        <div className="flex items-center gap-3">
          <button
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            aria-label="Open navigation"
            onClick={() => setOpen(true)}
          >
            <Menu size={20} />
          </button>
          <div className="flex items-center gap-2 font-bold tracking-tight text-[#102a43]">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-blue-600 text-white shadow-lg shadow-blue-600/25">
              <Activity size={18} />
            </span>
            <span>
              Service<span className="text-blue-600">Desk</span>
            </span>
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
          <div className="relative">
            <button
              onClick={() => setAccountOpen((current) => !current)}
              className="grid h-10 w-10 place-items-center rounded-full bg-blue-600 text-xs font-bold text-white ring-4 ring-blue-50"
              aria-label="Sign out"
              aria-expanded={accountOpen}
            >
              {user?.fullName.slice(0, 2).toUpperCase()}
            </button>
            {accountOpen && (
              <div className="menu-enter absolute right-0 top-12 z-40 w-64 rounded-xl border border-slate-200 bg-white p-3 shadow-xl">
                <div className="border-b border-slate-100 px-2 pb-3">
                  <p className="font-semibold text-slate-900">{user?.fullName}</p>
                  <p className="mt-1 truncate text-xs text-slate-500">{user?.email}</p>
                  <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-blue-700">
                    {user?.role}
                  </p>
                </div>
                <button
                  className="mt-2 flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-50"
                  onClick={() => {
                    setAccountOpen(false);
                    setLogoutOpen(true);
                  }}
                >
                  <LogOut size={16} /> Log out
                </button>
              </div>
            )}
          </div>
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
          className={`${open ? 'translate-x-0' : '-translate-x-full'} fixed inset-y-[4.75rem] left-0 z-20 w-72 border-r border-[#dfeaf5] bg-white p-4 shadow-xl shadow-slate-900/5 transition-transform lg:static lg:w-64 lg:translate-x-0 lg:shadow-none`}
        >
          <div className="mb-4 flex justify-end lg:hidden">
            <button aria-label="Close navigation" onClick={() => setOpen(false)}>
              <X size={20} />
            </button>
          </div>
          <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Workspace
          </p>
          <nav ref={navRef} className="relative space-y-1">
            <span
              className="pointer-events-none absolute left-0 z-10 w-1 rounded-r-full bg-blue-600 transition-[top,height] duration-300 ease-out"
              style={{ top: indicator.top, height: indicator.height }}
              aria-hidden="true"
            />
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
                  ref={(element) => {
                    itemRefs.current[label] = element;
                  }}
                  data-current={current}
                  className={`group flex items-center gap-3 rounded-xl border-l-2 border-transparent px-3 py-3 text-sm font-semibold transition ${current ? 'bg-blue-50 text-blue-700 shadow-sm shadow-blue-100' : 'text-[#52667a] hover:border-blue-200 hover:bg-blue-50/60 hover:text-blue-700'}`}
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
        <main className="min-w-0 flex-1 p-4 sm:p-7 lg:p-9">
          <div key={location.pathname} className="page-transition">
            {children ?? <Outlet />}
          </div>
        </main>
      </div>
      <ConfirmDialog
        open={logoutOpen}
        title="Log out of ServiceDesk?"
        description="Are you sure you want to log out of your account? Any unsaved form changes will remain protected until you choose an action."
        confirmLabel="Log out"
        onCancel={() => {
          if (!isLoggingOut) {
            setLogoutError('');
            setLogoutOpen(false);
          }
        }}
        onConfirm={() => void confirmLogout()}
        pending={isLoggingOut}
      />
      {logoutError && logoutOpen && (
        <div
          className="fixed bottom-4 left-4 z-[61] max-w-sm rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 shadow-xl"
          role="alert"
        >
          {logoutError}
        </div>
      )}
    </div>
  );
}
