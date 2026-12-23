import React from 'react';
import { Link } from 'react-router-dom';
import { Check, Moon, Settings, ShieldCheck, Sun, Wrench } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

export default function SettingsPage() {
  const { theme, setTheme, developerMode, setDeveloperMode } = useTheme();

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900 dark:text-white flex items-center gap-2">
          <Settings className="h-6 w-6 text-cyan-600 dark:text-cyan-400" />
          Settings &amp; Preferences
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
          Customize your visual theme and workspace preferences.
        </p>
      </div>

      {/* Appearance Theme Selection */}
      <div className="card-surface p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-navy-900 dark:text-white">
            Appearance Theme
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Your selection is saved automatically across sessions and updates every page, form, and chart.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => setTheme('light')}
            className={`text-left rounded-2xl p-5 border-2 transition ${
              theme === 'light'
                ? 'border-cyan-600 bg-cyan-50/50 dark:bg-cyan-500/10'
                : 'border-slate-200 dark:border-navy-700 hover:border-cyan-400'
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="h-10 w-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-amber-500 shadow-sm">
                <Sun className="h-5 w-5" />
              </div>
              {theme === 'light' && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-cyan-600 text-white text-[11px] font-bold">
                  <Check className="h-3 w-3" /> Active
                </span>
              )}
            </div>
            <p className="font-bold text-navy-900 dark:text-white text-sm">Light Mode</p>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
              Clean white surfaces, soft slate cards, dark navy typography, and crisp cyan accents.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setTheme('dark')}
            className={`text-left rounded-2xl p-5 border-2 transition ${
              theme === 'dark'
                ? 'border-cyan-400 bg-navy-800/80'
                : 'border-slate-200 dark:border-navy-700 hover:border-cyan-400'
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="h-10 w-10 rounded-xl bg-navy-950 border border-navy-700 flex items-center justify-center text-cyan-400 shadow-sm">
                <Moon className="h-5 w-5" />
              </div>
              {theme === 'dark' && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-cyan-500 text-navy-950 text-[11px] font-bold">
                  <Check className="h-3 w-3" /> Active
                </span>
              )}
            </div>
            <p className="font-bold text-navy-900 dark:text-white text-sm">Dark Mode</p>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
              Deep navy backgrounds, dark blue surfaces, bright white text, and high-contrast cyan charts.
            </p>
          </button>
        </div>
      </div>

      {/* Privacy & Health Notice */}
      <div className="card-surface p-6 space-y-3">
        <div className="flex items-center gap-2 text-cyan-700 dark:text-cyan-400 font-bold text-sm">
          <ShieldCheck className="h-5 w-5" />
          Health Assessment Guidance
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          CardioExplain AI provides informational cardiovascular risk assessments and general
          wellness insights. Assessments do not replace clinical testing or professional medical advice.
        </p>
      </div>

      {/* Optional Developer / Admin Toggle (off by default) */}
      <div className="card-surface p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-navy-900 dark:text-white flex items-center gap-2">
              <Wrench className="h-4 w-4 text-slate-500 dark:text-slate-400" />
              Developer &amp; System Evaluation Access
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Optional diagnostic views for project evaluators and administrators. Disabled by default for standard users.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={developerMode}
            onClick={() => setDeveloperMode(!developerMode)}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
              developerMode ? 'bg-cyan-600' : 'bg-slate-300 dark:bg-navy-700'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
                developerMode ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {developerMode && (
          <div className="pt-3 border-t border-slate-200 dark:border-navy-700 flex flex-wrap gap-3 text-xs">
            <Link
              to="/models"
              className="px-3.5 py-2 rounded-xl bg-navy-900 dark:bg-cyan-500 text-white dark:text-navy-950 font-semibold"
            >
              Open System Evaluation
            </Link>
            <Link
              to="/about"
              className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-navy-700 text-slate-700 dark:text-slate-200 font-semibold"
            >
              Open Technical Docs &amp; Data Explorer
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
