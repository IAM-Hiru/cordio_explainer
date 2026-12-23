import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  ClipboardPlus,
  FileText,
  HeartPulse,
  Lightbulb,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { cardioApi, extractApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  formatFriendlyFeatureName,
  formatFriendlyRiskCategory,
  getChartTheme,
} from '../theme/themeConfig';
import { DisclaimerBanner, ErrorAlert, LoadingSpinner } from '../components/DisclaimerBanner';

export default function DashboardPage() {
  const { latestPrediction, user } = useAuth();
  const { isDark } = useTheme();
  const chart = getChartTheme(isDark);

  const [history, setHistory] = useState([]);
  const [featureData, setFeatureData] = useState([]);
  const [edaSummary, setEdaSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      cardioApi.getHistory({ limit: 25, mine_only: true }),
      cardioApi.getFeatureImportance(),
      cardioApi.getModelMetrics(),
    ])
      .then(([histRes, fiRes, metricsRes]) => {
        setHistory(histRes.records || []);
        setFeatureData(fiRes.global_importance || []);
        setEdaSummary(metricsRes.eda || null);
      })
      .catch((err) => setError(extractApiError(err, 'Unable to load dashboard insights.')))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner label="Preparing your cardiovascular health dashboard..." />;
  if (error) return <ErrorAlert message={error} />;

  const activeRecord = latestPrediction || history[0] || null;
  const topFactor = featureData[0]
    ? formatFriendlyFeatureName(featureData[0].feature, featureData[0].label)
    : 'Systolic Blood Pressure';

  const maxImportance = Math.max(...featureData.map((f) => f.mean_abs_shap || 0), 0.0001);
  const importantFactorsChart = featureData.slice(0, 8).map((item) => ({
    name: formatFriendlyFeatureName(item.feature, item.label),
    influencePct: Number(((item.mean_abs_shap / maxImportance) * 100).toFixed(1)),
  }));

  const riskTierCounts = {
    Low: history.filter((h) => h.risk_tier === 'Low').length,
    Moderate: history.filter((h) => h.risk_tier === 'Moderate').length,
    Elevated: history.filter((h) => h.risk_tier === 'Elevated').length,
  };
  const tierPieData = [
    { name: 'Lower Risk', value: riskTierCounts.Low, color: '#10B981' },
    { name: 'Moderate Risk', value: riskTierCounts.Moderate, color: '#F59E0B' },
    { name: 'Elevated Risk', value: riskTierCounts.Elevated, color: '#E11D48' },
  ].filter((d) => d.value > 0);

  const lifestylePatterns = (edaSummary?.lifestyle_rates || []).map((item) => ({
    factor: item.factor,
    'With Factor (%)': item.cardio_rate_yes_pct,
    'Without Factor (%)': item.cardio_rate_no_pct,
  }));

  const ageTrends = (edaSummary?.age_distribution || []).map((row) => {
    const total = Math.max(row.total || 1, 1);
    return {
      age_group: row.age_group,
      elevatedPct: Number(((row.cardio / total) * 100).toFixed(1)),
      lowerPct: Number(((row.no_cardio / total) * 100).toFixed(1)),
    };
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 dark:text-white">
            {user ? `Welcome, ${user.full_name}` : 'Cardiovascular Health Dashboard'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
            Track your health assessments, review key cardiovascular factors, and access your reports.
          </p>
        </div>
        <Link
          to="/assess"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-semibold transition shadow-sm"
        >
          <ClipboardPlus className="h-4 w-4" />
          New Health Assessment
        </Link>
      </div>

      {/* User-Friendly KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-surface p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Latest Risk Category</span>
            <HeartPulse className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
          </div>
          <p className="text-lg font-bold text-navy-900 dark:text-white mt-2">
            {activeRecord ? activeRecord.risk_tier : 'Not Yet Assessed'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {activeRecord ? formatFriendlyRiskCategory(activeRecord) : 'Complete an assessment to view'}
          </p>
        </div>

        <div className="card-surface p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Estimated Risk Score</span>
            <TrendingUp className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
          </div>
          <p className="text-2xl font-extrabold text-cyan-700 dark:text-cyan-300 mt-2">
            {activeRecord?.is_calibrated && activeRecord?.probability !== null
              ? `${(activeRecord.probability * 100).toFixed(1)}%`
              : '—'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {activeRecord ? 'From your most recent assessment' : 'Run assessment to estimate'}
          </p>
        </div>

        <div className="card-surface p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Saved Assessments</span>
            <Activity className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
          </div>
          <p className="text-2xl font-extrabold text-navy-900 dark:text-white mt-2">
            {history.length}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Available in My Reports &amp; Profile
          </p>
        </div>

        <div className="card-surface p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Top Health Factor</span>
            <Lightbulb className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
          </div>
          <p className="text-lg font-bold text-navy-900 dark:text-white mt-2 truncate">
            {topFactor}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Highest overall wellness influence
          </p>
        </div>
      </div>

      {/* Charts Row 1 */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="card-surface p-6">
          <h2 className="text-base font-bold text-navy-900 dark:text-white mb-1">
            Important Health Factors
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Relative influence of everyday health measurements on cardiovascular risk assessment.
          </p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={importantFactorsChart} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={chart.gridStroke} />
                <XAxis
                  type="number"
                  domain={[0, 100]}
                  tick={{ fontSize: 11, fill: chart.tickFill }}
                  stroke={chart.axisStroke}
                  unit="%"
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
                  formatter={(v) => [`${v}% relative influence`, 'Importance']}
                />
                <Bar dataKey="influencePct" fill={chart.secondaryBar} radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card-surface p-6">
          <h2 className="text-base font-bold text-navy-900 dark:text-white mb-1">
            Cardiovascular Risk Patterns by Age Group
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            General population proportion of elevated vs lower cardiovascular risk profiles by age.
          </p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ageTrends}>
                <CartesianGrid strokeDasharray="3 3" stroke={chart.gridStroke} />
                <XAxis dataKey="age_group" tick={{ fontSize: 11, fill: chart.tickFill }} stroke={chart.axisStroke} />
                <YAxis tick={{ fontSize: 11, fill: chart.tickFill }} stroke={chart.axisStroke} unit="%" />
                <Tooltip contentStyle={chart.tooltipStyle} />
                <Legend wrapperStyle={{ color: chart.legendColor, fontSize: '12px' }} />
                <Bar dataKey="lowerPct" name="Lower Risk Profile (%)" fill={chart.protectiveBar} radius={[4, 4, 0, 0]} />
                <Bar dataKey="elevatedPct" name="Elevated Risk Profile (%)" fill={chart.primaryBar} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="card-surface p-6">
          <h2 className="text-base font-bold text-navy-900 dark:text-white mb-1">
            Your Assessment Risk Distribution
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Breakdown of saved cardiovascular health assessments by risk category.
          </p>
          {tierPieData.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={tierPieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={88}
                    paddingAngle={4}
                  >
                    {tierPieData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={chart.tooltipStyle} />
                  <Legend wrapperStyle={{ color: chart.legendColor, fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex flex-col items-center justify-center text-center gap-3">
              <ShieldCheck className="h-10 w-10 text-cyan-600 dark:text-cyan-400" />
              <p className="text-sm text-slate-600 dark:text-slate-300 max-w-xs">
                No assessments saved yet. Complete your first Health Assessment to see your personal summary.
              </p>
              <Link
                to="/assess"
                className="px-4 py-2 rounded-xl bg-navy-900 dark:bg-cyan-500 text-white dark:text-navy-950 text-xs font-semibold"
              >
                Start Health Assessment
              </Link>
            </div>
          )}
        </div>

        <div className="card-surface p-6">
          <h2 className="text-base font-bold text-navy-900 dark:text-white mb-1">
            Lifestyle Habits &amp; Heart Risk Trends
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Observed cardiovascular risk rate across daily lifestyle factors.
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={lifestylePatterns}>
                <CartesianGrid strokeDasharray="3 3" stroke={chart.gridStroke} />
                <XAxis dataKey="factor" tick={{ fontSize: 11, fill: chart.tickFill }} stroke={chart.axisStroke} />
                <YAxis tick={{ fontSize: 11, fill: chart.tickFill }} stroke={chart.axisStroke} unit="%" />
                <Tooltip contentStyle={chart.tooltipStyle} />
                <Legend wrapperStyle={{ color: chart.legendColor, fontSize: '12px' }} />
                <Bar dataKey="With Factor (%)" fill={chart.positiveRiskBar} radius={[4, 4, 0, 0]} />
                <Bar dataKey="Without Factor (%)" fill={chart.protectiveBar} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid sm:grid-cols-3 gap-4">
        <Link to="/results" className="card-surface p-5 hover:border-cyan-400 transition flex items-center gap-3.5">
          <HeartPulse className="h-8 w-8 text-cyan-600 dark:text-cyan-400 shrink-0" />
          <div>
            <p className="font-bold text-sm text-navy-900 dark:text-white">My Results</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Review your latest assessment</p>
          </div>
        </Link>
        <Link to="/insights" className="card-surface p-5 hover:border-cyan-400 transition flex items-center gap-3.5">
          <Lightbulb className="h-8 w-8 text-cyan-600 dark:text-cyan-400 shrink-0" />
          <div>
            <p className="font-bold text-sm text-navy-900 dark:text-white">Health Insights</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Explore interactive factor impacts</p>
          </div>
        </Link>
        <Link to="/reports" className="card-surface p-5 hover:border-cyan-400 transition flex items-center gap-3.5">
          <FileText className="h-8 w-8 text-cyan-600 dark:text-cyan-400 shrink-0" />
          <div>
            <p className="font-bold text-sm text-navy-900 dark:text-white">My Reports</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Download printable PDF summaries</p>
          </div>
        </Link>
      </div>

      <DisclaimerBanner compact />
    </div>
  );
}
