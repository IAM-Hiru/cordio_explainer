import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowDownRight,
  ArrowUpRight,
  ClipboardPlus,
  FileDown,
  HeartHandshake,
  Lightbulb,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { cardioApi, extractApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  formatFriendlyAssessmentSummary,
  formatFriendlyFactorExplanation,
  formatFriendlyFeatureName,
  formatFriendlyRiskCategory,
  getChartTheme,
} from '../theme/themeConfig';
import { DisclaimerBanner, ErrorAlert, LoadingSpinner } from '../components/DisclaimerBanner';

export default function PredictionResultsPage() {
  const { id } = useParams();
  const { latestPrediction, setLatestPrediction } = useAuth();
  const { isDark } = useTheme();
  const chart = getChartTheme(isDark);

  const [record, setRecord] = useState(() => (!id ? latestPrediction : null));
  const [loading, setLoading] = useState(Boolean(id));
  const [error, setError] = useState('');
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  useEffect(() => {
    if (id) {
      setLoading(true);
      cardioApi
        .getPredictionById(id)
        .then((data) => {
          setRecord(data);
          setLatestPrediction(data);
        })
        .catch((err) => setError(extractApiError(err, 'Unable to load assessment result.')))
        .finally(() => setLoading(false));
    } else if (latestPrediction) {
      setRecord(latestPrediction);
    }
  }, [id]);

  const handleDownloadPdf = async () => {
    if (!record?.id) return;
    setDownloadingPdf(true);
    try {
      const blob = await cardioApi.downloadPdfBlob(record.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cardioexplain_health_report_${record.id.slice(0, 8)}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(extractApiError(err, 'PDF download failed.'));
    } finally {
      setDownloadingPdf(false);
    }
  };

  if (loading) return <LoadingSpinner label="Preparing your Cardiovascular Health Assessment..." />;
  if (error) return <ErrorAlert message={error} />;

  if (!record) {
    return (
      <div className="card-surface p-10 text-center space-y-4 max-w-xl mx-auto">
        <h1 className="text-xl font-bold text-navy-900 dark:text-white">
          No Assessment Selected Yet
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Complete a Health Assessment or open a saved assessment from your Profile to view your
          personalized risk summary and factor breakdown.
        </p>
        <div className="flex justify-center gap-3">
          <Link
            to="/assess"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-semibold"
          >
            <ClipboardPlus className="h-4 w-4" />
            Start Assessment
          </Link>
          <Link
            to="/profile"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-slate-300 dark:border-navy-700 text-slate-700 dark:text-slate-200 text-sm font-semibold"
          >
            View Saved Assessments
          </Link>
        </div>
      </div>
    );
  }

  const shapExp = record.shap_explanation || {};
  const contribs = shapExp.contributions || [];
  const chartData = contribs.slice(0, 10).map((c) => ({
    name: formatFriendlyFeatureName(c.feature, c.label),
    impact: Number((c.shap_value * 100).toFixed(1)),
    value: c.formatted_value,
  }));

  const isHigh = record.risk_tier === 'Elevated';
  const isMod = record.risk_tier === 'Moderate';
  const tierBadgeClass = isHigh
    ? 'bg-red-100 dark:bg-red-500/20 text-red-800 dark:text-red-300 border-red-200 dark:border-red-500/40'
    : isMod
    ? 'bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-500/40'
    : 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/40';

  const friendlySummary = formatFriendlyAssessmentSummary(record);
  const friendlyCategory = formatFriendlyRiskCategory(record);
  const patientName = record.patient_name || record.inputs?.patient_name;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 dark:text-white">
            Cardiovascular Health Assessment
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {patientName ? (
              <>
                Patient: <strong className="text-navy-900 dark:text-white">{patientName}</strong> ·{' '}
              </>
            ) : null}
            {record.created_at
              ? `Completed on ${new Date(record.created_at).toLocaleString()}`
              : 'Current Assessment'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {record.id && (
            <button
              onClick={handleDownloadPdf}
              disabled={downloadingPdf}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-navy-900 dark:bg-cyan-500 hover:bg-navy-800 dark:hover:bg-cyan-400 disabled:opacity-60 text-white dark:text-navy-950 text-sm font-semibold transition"
            >
              <FileDown className="h-4 w-4 text-cyan-400 dark:text-navy-950" />
              {downloadingPdf ? 'Preparing PDF...' : 'Download Health Report'}
            </button>
          )}
          <Link
            to="/insights"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-cyan-600 dark:border-cyan-400 text-cyan-700 dark:text-cyan-300 hover:bg-cyan-50 dark:hover:bg-cyan-500/10 text-sm font-semibold transition"
          >
            <Lightbulb className="h-4 w-4" />
            Explore Health Insights
          </Link>
        </div>
      </div>

      {record.is_synthetic_demo && (
        <div className="rounded-xl border border-amber-300/80 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-950/40 px-4 py-2.5 text-xs text-amber-900 dark:text-amber-200 font-medium">
          Illustrative Sample Profile — Generated from example inputs for preview purposes.
        </div>
      )}

      <DisclaimerBanner />

      {/* Top Assessment Result Cards */}
      <div className="grid md:grid-cols-3 gap-5">
        <div className="card-surface p-6 md:col-span-2 flex flex-col justify-between space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Estimated Risk Category
            </span>
            <span className={`px-3 py-1 rounded-full text-xs font-bold border ${tierBadgeClass}`}>
              {record.risk_tier} Risk
            </span>
          </div>
          <p className="text-xl sm:text-2xl font-extrabold text-navy-900 dark:text-white">
            {friendlyCategory}
          </p>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {friendlySummary}
          </p>
          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 pt-2 border-t border-slate-200 dark:border-navy-700">
            <ShieldCheck className="h-4 w-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
            A lower estimated risk score is encouraging, but it does not guarantee a healthy heart.
          </div>
        </div>

        <div className="rounded-2xl bg-gradient-to-br from-cyan-50 to-sky-100 dark:from-navy-800 dark:to-navy-900 border border-cyan-200 dark:border-navy-700 text-navy-900 dark:text-white p-6 flex flex-col justify-between transition-colors duration-200">
          <span className="text-xs uppercase tracking-wider text-cyan-700 dark:text-cyan-300 font-semibold">
            Estimated Risk Score
          </span>
          {record.is_calibrated && record.probability !== null ? (
            <>
              <div className="my-4">
                <p className="text-4xl font-extrabold text-cyan-700 dark:text-cyan-300">
                  {(record.probability * 100).toFixed(1)}%
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                  Estimated likelihood based on your submitted health factors
                </p>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed border-t border-cyan-200 dark:border-white/15 pt-3">
                Use this score as a helpful starting point for preventive wellness discussions—not as a diagnosis.
              </p>
            </>
          ) : (
            <div className="my-4">
              <p className="text-lg font-bold">{record.risk_tier} Risk Profile</p>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                Review the contributing health factors below to understand this assessment.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Understanding Your Results: Interactive Chart & Ranked Factors */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="card-surface p-6">
          <h2 className="text-base font-bold text-navy-900 dark:text-white mb-1">
            Understanding Your Results: Important Health Factors
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Bars extending right (coral) pushed your estimated risk score higher; bars extending left (cyan) helped lower it.
          </p>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={chart.gridStroke} />
                <XAxis
                  type="number"
                  tick={{ fontSize: 11, fill: chart.tickFill }}
                  stroke={chart.axisStroke}
                />
                <YAxis
                  dataKey="name"
                  type="category"
                  width={155}
                  tick={{ fontSize: 11, fill: chart.tickFill }}
                  stroke={chart.axisStroke}
                />
                <Tooltip
                  contentStyle={chart.tooltipStyle}
                  formatter={(val, _, item) => [
                    `${val > 0 ? '+' : ''}${val} relative points (${item.payload.value})`,
                    'Factor Impact',
                  ]}
                />
                <ReferenceLine x={0} stroke={chart.axisStroke} />
                <Bar dataKey="impact" radius={[4, 4, 4, 4]}>
                  {chartData.map((entry, index) => (
                    <Cell
                      key={index}
                      fill={entry.impact >= 0 ? chart.positiveRiskBar : chart.protectiveBar}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* General Health Awareness & Next Steps */}
        <div className="card-surface p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-cyan-50 dark:bg-cyan-500/15 flex items-center justify-center text-cyan-700 dark:text-cyan-300">
                <Stethoscope className="h-5 w-5" />
              </div>
              <h2 className="text-base font-bold text-navy-900 dark:text-white">
                Guidance &amp; Heart Health Awareness
              </h2>
            </div>

            <div className="card-muted p-4 space-y-2 text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
              <p className="font-semibold text-navy-900 dark:text-white">
                When to Consult a Healthcare Professional
              </p>
              <p>
                {isHigh
                  ? 'Because your assessment reflects an Elevated Risk category, consider scheduling a routine checkup with a physician or cardiologist to review your blood pressure, cholesterol, and glucose readings in full clinical context.'
                  : isMod
                  ? 'Your assessment reflects a Moderate Risk category. Sharing your blood pressure and lab trends at your next primary care visit can help you plan preventive steps early.'
                  : 'Even with a Lower Risk profile, routine preventive screenings and blood pressure checks remain essential—this assessment cannot detect all heart conditions.'}
              </p>
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <HeartHandshake className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
                General Cardiovascular Wellness Habits
              </p>
              <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300 list-disc pl-4">
                <li>Monitor resting blood pressure regularly and keep a simple log for medical visits.</li>
                <li>Aim for balanced, heart-healthy nutrition rich in fiber, vegetables, and lean proteins.</li>
                <li>Incorporate consistent physical activity as approved by your healthcare provider.</li>
                <li>Seek medical support if you experience chest discomfort, shortness of breath, or dizziness.</li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* Plain-Language Factor Breakdown */}
      <div className="card-surface p-6">
        <h2 className="text-base font-bold text-navy-900 dark:text-white mb-4">
          How Each Health Factor Influenced Your Assessment
        </h2>
        <div className="divide-y divide-slate-200 dark:divide-navy-700">
          {contribs.slice(0, 8).map((c) => {
            const pos = c.shap_value >= 0;
            return (
              <div
                key={c.feature}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="flex items-start gap-2.5">
                  {pos ? (
                    <ArrowUpRight className="h-5 w-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  ) : (
                    <ArrowDownRight className="h-5 w-5 text-cyan-600 dark:text-cyan-400 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <p className="text-sm font-semibold text-navy-900 dark:text-white">
                      {formatFriendlyFeatureName(c.feature, c.label)}:{' '}
                      <span className="text-slate-600 dark:text-slate-300 font-normal">
                        {c.formatted_value}
                      </span>
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                      {formatFriendlyFactorExplanation(c)}
                    </p>
                  </div>
                </div>
                <span
                  className={`self-start sm:self-center px-3 py-1 rounded-lg text-xs font-bold shrink-0 ${
                    pos
                      ? 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300'
                      : 'bg-cyan-50 dark:bg-cyan-500/15 text-cyan-800 dark:text-cyan-300'
                  }`}
                >
                  {pos ? 'Raises Risk' : 'Lowers Risk'}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
