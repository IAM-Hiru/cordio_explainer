import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ClipboardPlus, Eye, FileDown, FileText, X } from 'lucide-react';
import { cardioApi, extractApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatFriendlyRiskCategory } from '../theme/themeConfig';
import { DisclaimerBanner, ErrorAlert, LoadingSpinner } from '../components/DisclaimerBanner';

export default function ReportsPage() {
  const { latestPrediction } = useAuth();
  const [history, setHistory] = useState([]);
  const [savedReports, setSavedReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [downloadingId, setDownloadingId] = useState('');
  const [previewRecord, setPreviewRecord] = useState(null);
  const [error, setError] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      const [histRes, repRes] = await Promise.all([
        cardioApi.getHistory({ limit: 30, mine_only: true }),
        cardioApi.getReports(),
      ]);
      setHistory(histRes.records || []);
      setSavedReports(repRes.reports || []);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load your health reports.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const downloadPdf = async (predictionId) => {
    setDownloadingId(predictionId);
    setError('');
    try {
      const blob = await cardioApi.downloadPdfBlob(predictionId);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cardioexplain_health_report_${predictionId.slice(0, 8)}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      loadData();
    } catch (err) {
      setError(extractApiError(err, 'Could not generate PDF report.'));
    } finally {
      setDownloadingId('');
    }
  };

  if (loading) return <LoadingSpinner label="Loading your health reports..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 dark:text-white flex items-center gap-2">
            <FileText className="h-6 w-6 text-cyan-600 dark:text-cyan-400" />
            My Health Reports
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Preview and download printable PDF summaries of your cardiovascular health assessments.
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

      {/* Report Contents Overview */}
      <div className="card-surface p-6">
        <h2 className="text-sm font-bold text-navy-900 dark:text-white mb-3">
          What Every PDF Health Report Includes
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs text-slate-700 dark:text-slate-200">
          {[
            'Submitted Vitals, BMI & Lifestyle Habits',
            'Estimated Risk Category',
            'Estimated Risk Score',
            'Important Health Factors Summary',
            'Visual Factor Breakdown Chart',
            'Date & Time of Assessment',
            'Guidance on Talking With a Doctor',
            'Health Awareness Notice',
          ].map((item) => (
            <div key={item} className="card-muted flex items-center gap-2 p-2.5">
              <CheckCircle2 className="h-4 w-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
              <span>{item}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Latest Assessment Quick Card */}
      {latestPrediction?.id && (
        <div className="rounded-2xl bg-gradient-to-r from-cyan-50 to-sky-100 dark:from-navy-800 dark:to-navy-900 border border-cyan-200 dark:border-navy-700 text-navy-900 dark:text-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors duration-200">
          <div>
            <span className="text-xs font-semibold text-cyan-700 dark:text-cyan-300 uppercase">
              Most Recent Assessment Ready
            </span>
            <h3 className="text-lg font-bold mt-1">
              {(latestPrediction.patient_name || latestPrediction.inputs?.patient_name)
                ? `${latestPrediction.patient_name || latestPrediction.inputs?.patient_name} — `
                : ''}
              {formatFriendlyRiskCategory(latestPrediction)}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              Risk Category: {latestPrediction.risk_tier}
              {latestPrediction.is_calibrated && latestPrediction.probability !== null
                ? ` · Estimated Score: ${(latestPrediction.probability * 100).toFixed(1)}%`
                : ''}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setPreviewRecord(latestPrediction)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white dark:bg-white/10 hover:bg-slate-100 dark:hover:bg-white/20 border border-slate-300 dark:border-white/15 text-navy-900 dark:text-white font-semibold text-xs transition"
            >
              <Eye className="h-4 w-4" />
              Preview Summary
            </button>
            <button
              onClick={() => downloadPdf(latestPrediction.id)}
              disabled={downloadingId === latestPrediction.id}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-navy-900 dark:bg-cyan-400 hover:bg-navy-800 dark:hover:bg-cyan-300 text-white dark:text-navy-950 font-bold text-xs transition"
            >
              <FileDown className="h-4 w-4" />
              {downloadingId === latestPrediction.id ? 'Preparing...' : 'Download PDF'}
            </button>
          </div>
        </div>
      )}

      {/* Saved Assessments List */}
      <div className="card-surface p-6 space-y-4">
        <h2 className="text-base font-bold text-navy-900 dark:text-white">
          Available Health Assessments
        </h2>
        {history.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            No saved assessments yet. Complete a Health Assessment to generate your report.
          </p>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-navy-700">
            {history.map((item) => (
              <div
                key={item.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-semibold text-navy-900 dark:text-white">
                    {(item.patient_name || item.inputs?.patient_name)
                      ? `${item.patient_name || item.inputs?.patient_name} — `
                      : ''}
                    {formatFriendlyRiskCategory(item)}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {item.created_at ? new Date(item.created_at).toLocaleString() : ''} · BP{' '}
                    {item.inputs?.ap_hi}/{item.inputs?.ap_lo} mmHg ·{' '}
                    {item.is_calibrated && item.probability !== null
                      ? `Score ${(item.probability * 100).toFixed(1)}%`
                      : item.risk_tier}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setPreviewRecord(item)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-navy-700 hover:bg-slate-100 dark:hover:bg-navy-800 text-slate-700 dark:text-slate-200 text-xs font-semibold transition"
                  >
                    <Eye className="h-3.5 w-3.5" /> Preview
                  </button>
                  <button
                    onClick={() => downloadPdf(item.id)}
                    disabled={downloadingId === item.id}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-navy-900 dark:bg-cyan-500 hover:bg-navy-800 dark:hover:bg-cyan-400 disabled:opacity-60 text-white dark:text-navy-950 text-xs font-semibold transition"
                  >
                    <FileDown className="h-3.5 w-3.5 text-cyan-400 dark:text-navy-950" />
                    {downloadingId === item.id ? 'Preparing...' : 'Download PDF'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {savedReports.length > 0 && (
        <div className="card-surface p-6 space-y-3">
          <h2 className="text-base font-bold text-navy-900 dark:text-white">
            Recently Downloaded Reports
          </h2>
          <div className="divide-y divide-slate-200 dark:divide-navy-700 text-xs">
            {savedReports.map((r) => (
              <div key={r.id} className="py-2.5 flex items-center justify-between">
                <span className="font-medium text-slate-800 dark:text-slate-200">{r.file_name}</span>
                <span className="text-slate-500 dark:text-slate-400">
                  {r.created_at ? new Date(r.created_at).toLocaleString() : ''}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Theme-Aware PDF Preview Modal */}
      {previewRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="card-surface max-w-xl w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-navy-700 pb-3">
              <h3 className="text-base font-bold text-navy-900 dark:text-white">
                Health Report Summary Preview
              </h3>
              <button
                onClick={() => setPreviewRecord(null)}
                className="p-1.5 rounded-lg text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-navy-800"
                aria-label="Close preview"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="card-muted p-4 space-y-2 text-xs">
              {(previewRecord.patient_name || previewRecord.inputs?.patient_name) && (
                <p>
                  <strong>Patient Name:</strong>{' '}
                  {previewRecord.patient_name || previewRecord.inputs?.patient_name}
                </p>
              )}
              <p>
                <strong>Assessment:</strong> {formatFriendlyRiskCategory(previewRecord)}
              </p>
              <p>
                <strong>Estimated Risk Score:</strong>{' '}
                {previewRecord.is_calibrated && previewRecord.probability !== null
                  ? `${(previewRecord.probability * 100).toFixed(1)}%`
                  : previewRecord.risk_tier}
              </p>
              <p>
                <strong>Blood Pressure:</strong> {previewRecord.inputs?.ap_hi}/
                {previewRecord.inputs?.ap_lo} mmHg
              </p>
              <p>
                <strong>Age / Weight / Height:</strong>{' '}
                {Math.round(previewRecord.inputs?.age_years || (previewRecord.inputs?.age || 0) / 365.25)} yrs ·{' '}
                {previewRecord.inputs?.weight} kg · {previewRecord.inputs?.height} cm
              </p>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setPreviewRecord(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-navy-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Close
              </button>
              <button
                onClick={() => {
                  downloadPdf(previewRecord.id);
                  setPreviewRecord(null);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold"
              >
                <FileDown className="h-3.5 w-3.5" />
                Download PDF
              </button>
            </div>
          </div>
        </div>
      )}

      <DisclaimerBanner compact />
    </div>
  );
}
