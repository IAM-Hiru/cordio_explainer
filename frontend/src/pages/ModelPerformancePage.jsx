import React, { useEffect, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Award, CheckCircle2 } from 'lucide-react';
import { cardioApi, extractApiError } from '../api/client';
import { useTheme } from '../context/ThemeContext';
import { getChartTheme } from '../theme/themeConfig';
import { DisclaimerBanner, ErrorAlert, LoadingSpinner } from '../components/DisclaimerBanner';

const MODEL_COLORS = {
  'Logistic Regression': '#94A3B8',
  'Random Forest': '#10B981',
  XGBoost: '#06B6D4',
  'Support Vector Machine': '#F59E0B',
};

export default function ModelPerformancePage() {
  const { isDark } = useTheme();
  const chart = getChartTheme(isDark);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    cardioApi
      .getModelMetrics()
      .then((data) => setReport(data))
      .catch((err) => setError(extractApiError(err, 'Failed to load model comparison.')))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner label="Loading system evaluation metrics..." />;
  if (error) return <ErrorAlert message={error} />;
  if (!report) return null;

  const models = Object.values(report.models || {});
  const selectedName = report.selected_model?.name;

  const rocSampleLen = models[0]?.test_metrics?.roc_curve?.length || 0;
  const combinedRoc = [];
  for (let i = 0; i < rocSampleLen; i++) {
    const row = { baseline: Number((i / Math.max(rocSampleLen - 1, 1)).toFixed(3)) };
    models.forEach((m) => {
      const pt = m.test_metrics?.roc_curve?.[i];
      if (pt) {
        row[`${m.name}_fpr`] = pt.fpr;
        row[m.name] = pt.tpr;
      }
    });
    combinedRoc.push(row);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="text-[11px] uppercase tracking-wider font-bold text-cyan-700 dark:text-cyan-400">
            Developer &amp; Admin Evaluation View
          </span>
          <h1 className="text-2xl font-bold text-navy-900 dark:text-white">
            System Evaluation &amp; Model Benchmarks
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            5-fold Stratified Cross-Validation on training split + genuine untouched holdout test evaluation.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-cyan-50 dark:bg-cyan-500/15 border border-cyan-200 dark:border-cyan-500/30 text-cyan-900 dark:text-cyan-300 text-xs font-bold">
          <Award className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
          Winner: {selectedName}
        </div>
      </div>

      <div className="rounded-xl bg-navy-900 dark:bg-navy-800 border border-navy-700 text-white p-4 text-xs sm:text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <span>
          <strong>Selection Criterion:</strong> {report.selected_model?.selection_criterion}
        </span>
        <span className="text-cyan-300 font-medium">{report.selected_model?.calibration_note}</span>
      </div>

      <div className="card-surface overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-navy-700">
          <h2 className="text-base font-bold text-navy-900 dark:text-white">
            Untouched Holdout Test Set Comparison
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 dark:bg-navy-900 text-slate-600 dark:text-slate-300 text-xs uppercase border-b border-slate-200 dark:border-navy-700">
              <tr>
                <th className="px-5 py-3">Algorithm</th>
                <th className="px-4 py-3">CV ROC-AUC</th>
                <th className="px-4 py-3">Test Accuracy</th>
                <th className="px-4 py-3">Precision</th>
                <th className="px-4 py-3">Recall</th>
                <th className="px-4 py-3">F1-Score</th>
                <th className="px-4 py-3">Test ROC-AUC</th>
                <th className="px-4 py-3">Brier Score</th>
                <th className="px-4 py-3">ECE</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-navy-700">
              {models.map((m) => {
                const tm = m.test_metrics || {};
                const isWinner = m.name === selectedName;
                return (
                  <tr
                    key={m.name}
                    className={
                      isWinner ? 'bg-cyan-50/60 dark:bg-cyan-500/10 font-semibold' : ''
                    }
                  >
                    <td className="px-5 py-3.5 flex items-center gap-2 text-navy-900 dark:text-white">
                      {isWinner && <CheckCircle2 className="h-4 w-4 text-cyan-600 dark:text-cyan-400 shrink-0" />}
                      {m.name}
                    </td>
                    <td className="px-4 py-3.5">
                      {m.cv_metrics?.roc_auc?.mean?.toFixed(4)} ± {m.cv_metrics?.roc_auc?.std?.toFixed(4)}
                    </td>
                    <td className="px-4 py-3.5">{(tm.accuracy * 100).toFixed(2)}%</td>
                    <td className="px-4 py-3.5">{(tm.precision * 100).toFixed(2)}%</td>
                    <td className="px-4 py-3.5">{(tm.recall * 100).toFixed(2)}%</td>
                    <td className="px-4 py-3.5">{(tm.f1_score * 100).toFixed(2)}%</td>
                    <td className="px-4 py-3.5 text-cyan-700 dark:text-cyan-300 font-bold">
                      {tm.roc_auc?.toFixed(4)}
                    </td>
                    <td className="px-4 py-3.5">{tm.brier_score?.toFixed(4)}</td>
                    <td className="px-4 py-3.5">{tm.ece?.toFixed(4)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="card-surface p-6">
          <h2 className="text-base font-bold text-navy-900 dark:text-white mb-1">
            ROC Curve Comparison (All 4 Models)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            True Positive Rate vs False Positive Rate across threshold cutoffs.
          </p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={combinedRoc}>
                <CartesianGrid strokeDasharray="3 3" stroke={chart.gridStroke} />
                <XAxis dataKey="baseline" tick={{ fontSize: 11, fill: chart.tickFill }} stroke={chart.axisStroke} />
                <YAxis domain={[0, 1]} tick={{ fontSize: 11, fill: chart.tickFill }} stroke={chart.axisStroke} />
                <Tooltip contentStyle={chart.tooltipStyle} />
                <Legend wrapperStyle={{ color: chart.legendColor, fontSize: '12px' }} />
                {models.map((m) => (
                  <Line
                    key={m.name}
                    type="monotone"
                    dataKey={m.name}
                    stroke={MODEL_COLORS[m.name] || '#0891B2'}
                    strokeWidth={m.name === selectedName ? 3 : 2}
                    dot={false}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card-surface p-6">
          <h2 className="text-base font-bold text-navy-900 dark:text-white mb-1">
            Probability Calibration Reliability ({selectedName})
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Observed positive rate vs predicted probability across 10 quantile bins.
          </p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={report.selected_model?.test_metrics?.calibration_curve || []}>
                <CartesianGrid strokeDasharray="3 3" stroke={chart.gridStroke} />
                <XAxis dataKey="mean_predicted_prob" type="number" domain={[0, 1]} tick={{ fontSize: 11, fill: chart.tickFill }} stroke={chart.axisStroke} />
                <YAxis domain={[0, 1]} tick={{ fontSize: 11, fill: chart.tickFill }} stroke={chart.axisStroke} />
                <Tooltip contentStyle={chart.tooltipStyle} />
                <Legend wrapperStyle={{ color: chart.legendColor, fontSize: '12px' }} />
                <Line
                  type="monotone"
                  dataKey="fraction_of_positives"
                  name="Observed Fraction Positive"
                  stroke={chart.secondaryBar}
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                />
                <Line
                  type="linear"
                  dataKey="mean_predicted_prob"
                  name="Ideal Calibration (y=x)"
                  stroke="#94A3B8"
                  strokeDasharray="4 4"
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {models.map((m) => {
          const cm = m.test_metrics?.confusion_matrix || {};
          return (
            <div key={m.name} className="card-surface p-4 space-y-3">
              <h3 className="text-sm font-bold text-navy-900 dark:text-white truncate">{m.name}</h3>
              <div className="grid grid-cols-2 gap-2 text-center text-xs">
                <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 text-emerald-900 dark:text-emerald-200">
                  <span className="block text-[10px] font-semibold">TN</span>
                  <strong>{cm.tn?.toLocaleString()}</strong>
                </div>
                <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-500/15 text-amber-900 dark:text-amber-200">
                  <span className="block text-[10px] font-semibold">FP</span>
                  <strong>{cm.fp?.toLocaleString()}</strong>
                </div>
                <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-500/15 text-rose-900 dark:text-rose-200">
                  <span className="block text-[10px] font-semibold">FN</span>
                  <strong>{cm.fn?.toLocaleString()}</strong>
                </div>
                <div className="p-2.5 rounded-lg bg-cyan-50 dark:bg-cyan-500/15 text-navy-900 dark:text-cyan-200">
                  <span className="block text-[10px] font-semibold">TP</span>
                  <strong>{cm.tp?.toLocaleString()}</strong>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <DisclaimerBanner compact />
    </div>
  );
}
