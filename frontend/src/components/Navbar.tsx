import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Moon,
  PlusCircle,
  Shield,
  Sun,
  User,
} from 'lucide-react';
import { useAuth } from '../utils/auth';
import { useTheme } from '../context/ThemeContext';

export default function Navbar() {
  const { isAuthenticated, user, logout } = useAuth();
  const { dark, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  if (!isAuthenticated) return null;

  const links = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/add-investment', label: 'Add Asset', icon: PlusCircle },
    { to: '/import', label: 'Smart Import', icon: FileSpreadsheet },
    { to: '/reports', label: 'Analytics', icon: BarChart3 },
    { to: '/profile', label: 'Profile', icon: User },
    ...(user?.role === 'ROLE_ADMIN' ? [{ to: '/admin', label: 'Admin', icon: Shield }] : []),
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/85 backdrop-blur dark:border-slate-800 dark:bg-slate-900/85">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <Link
          to="/dashboard"
          className="flex items-center gap-2.5 font-bold text-slate-900 dark:text-white"
        >
          <img
            src="/images/fincz-logo-black.png"
            alt="Fincz-Track"
            className="h-8 w-auto dark:hidden"
          />
          <img
            src="/images/fincz-logo-white.png"
            alt="Fincz-Track"
            className="hidden h-8 w-auto dark:block"
          />
          <span className="text-lg tracking-tight">Track</span>
          <span className="hidden rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300 sm:inline-block">
            AI-Native
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {links.map(({ to, label, icon: Icon }) => {
            const active = location.pathname === to;
            return (
              <Link
                key={to}
                to={to}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  active
                    ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <span className="hidden text-xs text-slate-500 dark:text-slate-400 lg:inline">
            {user?.email}
          </span>
          <button
            onClick={toggleTheme}
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            aria-label="Toggle theme"
          >
            {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button
            onClick={() => {
              logout();
              void navigate('/login');
            }}
            className="flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </div>
    </header>
  );
}
