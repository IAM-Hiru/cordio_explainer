import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  ClipboardPlus,
  FileText,
  HeartPulse,
  Home,
  LayoutDashboard,
  Lightbulb,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  User,
  Wrench,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

const PRIMARY_NAV_ITEMS = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/assess', label: 'Health Assessment', icon: ClipboardPlus },
  { to: '/results', label: 'My Results', icon: Sparkles },
  { to: '/insights', label: 'Health Insights', icon: Lightbulb },
  { to: '/reports', label: 'My Reports', icon: FileText },
  { to: '/profile', label: 'Profile', icon: User },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export default function Layout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, logout } = useAuth();
  const { isDark, toggleTheme, developerMode } = useTheme();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/auth');
  };

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-navy-950 text-slate-900 dark:text-slate-100 transition-colors duration-200">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white dark:bg-navy-900 border-r border-slate-200 dark:border-navy-700/70 z-30 transition-colors duration-200">
        <div className="px-5 py-5 border-b border-slate-200 dark:border-navy-700/70 flex items-center gap-3">
          <Link to="/" className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-md shadow-cyan-500/20">
              <HeartPulse className="h-6 w-6 text-white" />
            </div>
            <div>
              <span className="font-bold text-base tracking-tight text-navy-900 dark:text-white block leading-none">
                CardioExplain AI
              </span>
              <span className="text-[11px] text-cyan-700 dark:text-cyan-300 font-medium">
                Heart Health Platform
              </span>
            </div>
          </Link>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Main Navigation">
          {PRIMARY_NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={Boolean(end)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors duration-150 ${
                  isActive
                    ? 'bg-cyan-50 dark:bg-cyan-500/15 text-cyan-800 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-500/30 font-semibold'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-navy-800 hover:text-navy-900 dark:hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              {label}
            </NavLink>
          ))}

          {developerMode && (
            <div className="pt-4 mt-4 border-t border-slate-200 dark:border-navy-700/70 space-y-1">
              <span className="px-3.5 text-[10px] uppercase tracking-wider font-bold text-slate-400 dark:text-slate-500 block">
                Developer Section
              </span>
              <NavLink
                to="/models"
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2 rounded-xl text-xs font-medium transition ${
                    isActive
                      ? 'bg-cyan-50 dark:bg-cyan-500/15 text-cyan-800 dark:text-cyan-300'
                      : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-navy-800'
                  }`
                }
              >
                <Wrench className="h-3.5 w-3.5 shrink-0" />
                System Evaluation
              </NavLink>
              <NavLink
                to="/about"
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2 rounded-xl text-xs font-medium transition ${
                    isActive
                      ? 'bg-cyan-50 dark:bg-cyan-500/15 text-cyan-800 dark:text-cyan-300'
                      : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-navy-800'
                  }`
                }
              >
                <Wrench className="h-3.5 w-3.5 shrink-0" />
                Technical Docs &amp; Data
              </NavLink>
            </div>
          )}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-navy-700/70 space-y-3">
          {user ? (
            <div className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-xl bg-slate-100 dark:bg-navy-800/90">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-navy-900 dark:text-white truncate">
                  {user.full_name}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {user.email}
                </p>
              </div>
              <button
                onClick={handleLogout}
                title="Sign Out"
                className="p-2 rounded-lg text-slate-500 dark:text-slate-300 hover:text-navy-900 dark:hover:text-white hover:bg-white dark:hover:bg-navy-700 transition"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <Link
              to="/auth"
              className="flex items-center justify-center gap-2 w-full py-2.5 px-3 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-semibold transition shadow-sm"
            >
              <LogIn className="h-4 w-4" />
              Sign In / Register
            </Link>
          )}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-72 max-w-full bg-white dark:bg-navy-900 text-slate-900 dark:text-white flex flex-col z-50 border-r border-slate-200 dark:border-navy-700">
            <div className="p-4 flex items-center justify-between border-b border-slate-200 dark:border-navy-700">
              <div className="flex items-center gap-2.5">
                <HeartPulse className="h-5 w-5 text-cyan-600 dark:text-cyan-400" />
                <span className="font-bold text-base">CardioExplain AI</span>
              </div>
              <button
                onClick={() => setMobileOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-navy-800"
                aria-label="Close navigation menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {PRIMARY_NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={Boolean(end)}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium ${
                      isActive
                        ? 'bg-cyan-50 dark:bg-cyan-500/20 text-cyan-800 dark:text-cyan-300 font-semibold'
                        : 'text-slate-600 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-navy-800'
                    }`
                  }
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </NavLink>
              ))}
              {!user && (
                <NavLink
                  to="/auth"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-cyan-700 dark:text-cyan-300 hover:bg-slate-100 dark:hover:bg-navy-800"
                >
                  <LogIn className="h-4 w-4" />
                  Sign In / Register
                </NavLink>
              )}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 bg-white/90 dark:bg-navy-900/90 backdrop-blur border-b border-slate-200 dark:border-navy-700/70 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between transition-colors duration-200">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-navy-800"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
              <ShieldCheck className="h-4 w-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
              <span className="hidden sm:inline">
                CardioExplain AI · Preventive Cardiovascular Health Assessment
              </span>
              <span className="sm:hidden font-semibold text-navy-900 dark:text-white">
                CardioExplain AI
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-700 bg-slate-100/80 dark:bg-navy-800 hover:bg-slate-200/80 dark:hover:bg-navy-700 text-slate-700 dark:text-cyan-300 text-xs font-semibold transition-colors duration-200"
            >
              {isDark ? (
                <>
                  <Sun className="h-4 w-4 text-amber-400" />
                  <span className="hidden sm:inline">Light Mode</span>
                </>
              ) : (
                <>
                  <Moon className="h-4 w-4 text-navy-900" />
                  <span className="hidden sm:inline">Dark Mode</span>
                </>
              )}
            </button>

            <Link
              to="/assess"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-navy-900 dark:bg-cyan-500 hover:bg-navy-800 dark:hover:bg-cyan-400 text-white dark:text-navy-950 text-xs sm:text-sm font-semibold transition shadow-sm"
            >
              <ClipboardPlus className="h-4 w-4 text-cyan-400 dark:text-navy-950" />
              <span>Health Assessment</span>
            </Link>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>

        <footer className="border-t border-slate-200 dark:border-navy-700/70 bg-white dark:bg-navy-900 px-4 sm:px-8 py-4 text-xs text-slate-500 dark:text-slate-400 flex flex-col sm:flex-row items-center justify-between gap-2 transition-colors duration-200">
          <span>
            CardioExplain AI · Cardiovascular Health Risk Assessment Platform
          </span>
          <span className="text-amber-700 dark:text-amber-400 font-medium">
            Informational &amp; wellness awareness only. Not a medical diagnosis.
          </span>
        </footer>
      </div>
    </div>
  );
}
