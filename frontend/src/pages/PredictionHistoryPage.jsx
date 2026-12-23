import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardPlus, Eye, FileDown, History, Search } from 'lucide-react';
import { cardioApi, extractApiError } from '../api/client';
import { formatFriendlyRiskCategory } from '../theme/themeConfig';
import { ErrorAlert, LoadingSpinner } from '../components/DisclaimerBanner';

export default function PredictionHistoryPage() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tierFilter, setTierFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    cardioApi
      .getHistory({ limit: 100, mine_only: true })
      .then((data) => setRecords(data.records || []))
      .catch((err) => setError(extractApiError(err, 'Unable to load assessment history.')))
      .finally(() => setLoading(false));
  }, []);

  const filtered = records.filter((r) => {
    const matchesTier = tierFilter === 'ALL' || r.risk_tier === tierFilter;
    const label = formatFriendlyRiskCategory(r);
    const pName = r.patient_name || r.inputs?.patient_name || '';
    const text = `${pName} ${label} ${r.risk_tier} ${r.created_at || ''}`.toLowerCase();
    const matchesSearch = !searchTerm || text.includes(searchTerm.toLowerCase());
    return matchesTier && matchesSearch;
  });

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
      setError(extractApiError(err, 'Unable to download PDF report.'));
    }
  };

  if (loading) return <LoadingSpinner label="Loading your past assessments..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 dark:text-white flex items-center gap-2">
            <History className="h-6 w-6 text-cyan-600 dark:text-cyan-400" />
            Assessment History
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {records.length} saved cardiovascular health assessments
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

      <ErrorAlert message={error} />

      <div className="card-surface p-4 flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by risk category or date..."
            className="input-field pl-10 py-2"
          />
        </div>
        <div className="flex gap-2 w-full sm:w-auto">
          {['ALL', 'Low', 'Moderate', 'Elevated'].map((tier) => (
            <button
              key={tier}
              onClick={() => setTierFilter(tier)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                tierFilter === tier
                  ? 'bg-navy-900 dark:bg-cyan-500 text-white dark:text-navy-950'
                  : 'bg-slate-100 dark:bg-navy-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-navy-700'
              }`}
            >
              {tier === 'ALL' ? 'All' : tier}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card-surface p-10 text-center space-y-3">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            No saved health assessments match your current filter.
          </p>
          <Link
            to="/assess"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-navy-900 dark:bg-cyan-500 text-white dark:text-navy-950 text-xs font-semibold"
          >
            Start Your First Assessment
          </Link>
        </div>
      ) : (
        <div className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 dark:bg-navy-900/80 text-slate-600 dark:text-slate-300 text-xs uppercase border-b border-slate-200 dark:border-navy-700">
                <tr>
                  <th className="px-5 py-3">Date &amp; Time</th>
                  <th className="px-4 py-3">Patient</th>
                  <th className="px-4 py-3">Vitals Summary</th>
                  <th className="px-4 py-3">Assessment</th>
                  <th className="px-4 py-3">Estimated Risk Score</th>
                  <th className="px-4 py-3">Risk Category</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-navy-700">
                {filtered.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/70 dark:hover:bg-navy-800/50 transition">
                    <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {rec.created_at ? new Date(rec.created_at).toLocaleString() : 'Recent'}
                    </td>
                    <td className="px-4 py-3.5 text-xs font-semibold text-navy-900 dark:text-white">
                      {rec.patient_name || rec.inputs?.patient_name || '—'}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-700 dark:text-slate-200">
                      Age {Math.round(rec.inputs?.age_years || (rec.inputs?.age || 0) / 365.25)} yrs · BP{' '}
                      {rec.inputs?.ap_hi}/{rec.inputs?.ap_lo} mmHg
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-navy-900 dark:text-white text-xs">
                      {formatFriendlyRiskCategory(rec)}
                    </td>
                    <td className="px-4 py-3.5 font-medium text-xs text-cyan-700 dark:text-cyan-300">
                      {rec.is_calibrated && rec.probability !== null
                        ? `${(rec.probability * 100).toFixed(1)}%`
                        : '—'}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                          rec.risk_tier === 'Elevated'
                            ? 'bg-red-100 dark:bg-red-500/20 text-red-800 dark:text-red-300'
                            : rec.risk_tier === 'Moderate'
                            ? 'bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300'
                            : 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300'
                        }`}
                      >
                        {rec.risk_tier}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap space-x-2">
                      <Link
                        to={`/results/${rec.id}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-cyan-50 dark:bg-cyan-500/15 text-cyan-800 dark:text-cyan-300 hover:bg-cyan-100 dark:hover:bg-cyan-500/25 text-xs font-semibold"
                      >
                        <Eye className="h-3.5 w-3.5" /> View
                      </Link>
                      <button
                        onClick={() => handleDownload(rec.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-navy-900 dark:bg-cyan-500 text-white dark:text-navy-950 hover:bg-navy-800 dark:hover:bg-cyan-400 text-xs font-semibold"
                      >
                        <FileDown className="h-3.5 w-3.5" /> PDF
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
