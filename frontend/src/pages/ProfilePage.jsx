import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardPlus, Eye, FileDown, LogIn, LogOut, User } from 'lucide-react';
import { cardioApi, extractApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatFriendlyRiskCategory } from '../theme/themeConfig';
import { DisclaimerBanner, ErrorAlert, LoadingSpinner } from '../components/DisclaimerBanner';

export default function ProfilePage() {
  const { user, logout } = useAuth();
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    cardioApi
      .getHistory({ limit: 25, mine_only: true })
      .then((res) => setHistory(res.records || []))
      .catch((err) => setError(extractApiError(err, 'Unable to load assessment history.')))
      .finally(() => setLoading(false));
  }, []);

  const handleDownload = async (id) => {
    try {
      const blob = await cardioApi.downloadPdfBlob(id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cardioexplain_health_report_${id.slice(0, 8)}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(extractApiError(err, 'Could not download PDF report.'));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 dark:text-white">Profile &amp; History</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Manage your account details and review your past cardiovascular health assessments.
          </p>
        </div>
        <Link
          to="/assess"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-semibold transition"
        >
          <ClipboardPlus className="h-4 w-4" />
          New Health Assessment
        </Link>
      </div>

      {/* Account Card */}
      <div className="card-surface p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="h-14 w-14 rounded-2xl bg-cyan-50 dark:bg-cyan-500/15 border border-cyan-200 dark:border-cyan-500/30 flex items-center justify-center text-cyan-700 dark:text-cyan-300">
            <User className="h-7 w-7" />
          </div>
          {user ? (
            <div>
              <h2 className="text-lg font-bold text-navy-900 dark:text-white">{user.full_name}</h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">{user.email}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Member since {user.created_at ? user.created_at.slice(0, 10) : 'Active'}
              </p>
            </div>
          ) : (
            <div>
              <h2 className="text-lg font-bold text-navy-900 dark:text-white">Guest Session</h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Sign in or register to save assessments to your personal profile.
              </p>
            </div>
          )}
        </div>

        <div className="flex gap-2">
          {user ? (
            <button
              onClick={logout}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-navy-700 hover:bg-slate-100 dark:hover:bg-navy-800 text-slate-700 dark:text-slate-200 text-sm font-semibold transition"
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </button>
          ) : (
            <Link
              to="/auth"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-navy-900 dark:bg-cyan-500 hover:bg-navy-800 dark:hover:bg-cyan-400 text-white dark:text-navy-950 text-sm font-semibold transition"
            >
              <LogIn className="h-4 w-4" />
              Sign In / Register
            </Link>
          )}
        </div>
      </div>

      <ErrorAlert message={error} />

      {/* Personal Assessment History */}
      <div className="card-surface overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-navy-700 flex items-center justify-between">
          <h2 className="text-base font-bold text-navy-900 dark:text-white">
            Recent Health Assessments
          </h2>
          <Link
            to="/history"
            className="text-xs font-semibold text-cyan-700 dark:text-cyan-400 hover:underline"
          >
            Open Full Filterable History →
          </Link>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading saved assessments..." />
        ) : history.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            No assessments saved yet. Complete a Health Assessment to view your records here.
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-navy-700">
            {history.slice(0, 10).map((rec) => (
              <div
                key={rec.id}
                className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-navy-800/40 transition"
              >
                <div>
                  <p className="text-sm font-semibold text-navy-900 dark:text-white">
                    {(rec.patient_name || rec.inputs?.patient_name)
                      ? `${rec.patient_name || rec.inputs?.patient_name} — `
                      : ''}
                    {formatFriendlyRiskCategory(rec)}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {rec.created_at ? new Date(rec.created_at).toLocaleString() : ''} · Blood Pressure{' '}
                    {rec.inputs?.ap_hi}/{rec.inputs?.ap_lo} mmHg ·{' '}
                    {rec.is_calibrated && rec.probability !== null
                      ? `Estimated Score ${(rec.probability * 100).toFixed(1)}%`
                      : rec.risk_tier}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    to={`/results/${rec.id}`}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-cyan-50 dark:bg-cyan-500/15 text-cyan-800 dark:text-cyan-300 text-xs font-semibold"
                  >
                    <Eye className="h-3.5 w-3.5" /> View
                  </Link>
                  <button
                    onClick={() => handleDownload(rec.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-navy-900 dark:bg-cyan-500 text-white dark:text-navy-950 text-xs font-semibold"
                  >
                    <FileDown className="h-3.5 w-3.5" /> PDF
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <DisclaimerBanner compact />
    </div>
  );
}
