import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Lightbulb, SlidersHorizontal } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { cardioApi, extractApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  formatFriendlyFactorExplanation,
  formatFriendlyFeatureName,
  getChartTheme,
} from '../theme/themeConfig';
import { DisclaimerBanner, ErrorAlert, LoadingSpinner } from '../components/DisclaimerBanner';
import { INITIAL_ASSESSMENT_FORM, buildApiPayload } from '../utils/validation';

export default function ExplainabilityPage() {
  const { latestPrediction } = useAuth();
  const { isDark } = useTheme();
  const chart = getChartTheme(isDark);

  const [globalData, setGlobalData] = useState(null);
  const [localExp, setLocalExp] = useState(latestPrediction?.shap_explanation || null);
  const [simForm, setSimForm] = useState(INITIAL_ASSESSMENT_FORM);
  const [loading, setLoading] = useState(true);
  const [simulating, setSimulating] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    cardioApi
      .getFeatureImportance()
      .then((data) => setGlobalData(data))
      .catch((err) => setError(extractApiError(err, 'Unable to load health insights.')))
      .finally(() => setLoading(false));
  }, []);

  const runLiveInsight = async (e) => {
    e.preventDefault();
    setError('');
    setSimulating(true);
    try {
      const payload = buildApiPayload(simForm, { isSyntheticDemo: true, saveToHistory: false });
      const res = await cardioApi.explain(payload);
      setLocalExp(res.local_explanation);
    } catch (err) {
      setError(extractApiError(err, 'Unable to calculate factor insights. Check your inputs.'));
    } finally {
      setSimulating(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading Health Insights..." />;

  const rawImportance = globalData?.global_importance || [];
  const maxImp = Math.max(...rawImportance.map((item) => item.mean_abs_shap || 0), 0.0001);
  const friendlyImportance = rawImportance.map((item) => ({
    feature: item.feature,
    label: formatFriendlyFeatureName(item.feature, item.label),
    relativeScore: Number(((item.mean_abs_shap / maxImp) * 100).toFixed(1)),
  }));

  const topSummaryFeatures = (globalData?.beeswarm_summary || []).slice(0, 8);
  const scatterPoints = [];
  topSummaryFeatures.forEach((featObj, rowIdx) => {
    const friendlyLabel = formatFriendlyFeatureName(featObj.feature, featObj.label);
    featObj.points.forEach((pt) => {
      scatterPoints.push({
        impactScore: Number((pt.shap_value * 100).toFixed(1)),
        feature_index: topSummaryFeatures.length - rowIdx,
        feature_label: friendlyLabel,
        feature_value: pt.feature_value,
        normalized_value: pt.normalized_value,
      });
    });
  });

  const localChartData = (localExp?.contributions || []).slice(0, 8).map((c) => ({
    name: formatFriendlyFeatureName(c.feature, c.label),
    impact: Number((c.shap_value * 100).toFixed(1)),
    formatted_value: c.formatted_value,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 dark:text-white">
            Health Insights &amp; Important Health Factors
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
            See which everyday vitals and habits carry the strongest overall influence on heart health assessments.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-cyan-50 dark:bg-cyan-500/15 border border-cyan-200 dark:border-cyan-500/30 text-cyan-800 dark:text-cyan-300 text-xs font-semibold">
          <Lightbulb className="h-4 w-4" />
          Understanding Your Results
        </div>
      </div>

      <ErrorAlert message={error} />

      {/* Interactive Charts Row */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="card-surface p-6">
          <h2 className="text-base font-bold text-navy-900 dark:text-white mb-1">
            Important Health Factors (Overall Ranking)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Relative impact of each health factor across typical cardiovascular profiles.
          </p>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={friendlyImportance} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={chart.gridStroke} />
                <XAxis
                  type="number"
                  domain={[0, 100]}
                  unit="%"
                  tick={{ fontSize: 11, fill: chart.tickFill }}
                  stroke={chart.axisStroke}
                />
                <YAxis
                  dataKey="label"
                  type="category"
                  width={160}
                  tick={{ fontSize: 11, fill: chart.tickFill }}
                  stroke={chart.axisStroke}
                />
                <Tooltip
                  contentStyle={chart.tooltipStyle}
                  formatter={(v) => [`${v}% relative importance`, 'Health Factor']}
                />
                <Bar dataKey="relativeScore" fill={chart.secondaryBar} radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card-surface p-6">
          <h2 className="text-base font-bold text-navy-900 dark:text-white mb-1">
            How Measurement Levels Shift Estimated Risk
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Cyan dots reflect lower readings; coral dots reflect higher readings across key factors.
          </p>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ left: 10, right: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={chart.gridStroke} />
                <XAxis
                  type="number"
                  dataKey="impactScore"
                  name="Risk Shift"
                  tick={{ fontSize: 11, fill: chart.tickFill }}
                  stroke={chart.axisStroke}
                />
                <YAxis
                  type="number"
                  dataKey="feature_index"
                  domain={[0.5, topSummaryFeatures.length + 0.5]}
                  ticks={topSummaryFeatures.map((_, i) => topSummaryFeatures.length - i)}
                  tickFormatter={(idx) => {
                    const f = topSummaryFeatures[topSummaryFeatures.length - idx];
                    if (!f) return '';
                    const lbl = formatFriendlyFeatureName(f.feature, f.label);
                    return lbl.length > 20 ? `${lbl.slice(0, 18)}…` : lbl;
                  }}
                  width={150}
                  tick={{ fontSize: 10, fill: chart.tickFill }}
                  stroke={chart.axisStroke}
                />
                <ZAxis range={[28, 28]} />
                <ReferenceLine x={0} stroke={chart.axisStroke} />
                <Tooltip
                  contentStyle={chart.tooltipStyle}
                  cursor={{ strokeDasharray: '3 3' }}
                  formatter={(_, __, item) => [
                    `Shift: ${item.payload.impactScore > 0 ? '+' : ''}${item.payload.impactScore} (Reading: ${item.payload.feature_value})`,
                    item.payload.feature_label,
                  ]}
                />
                <Scatter data={scatterPoints}>
                  {scatterPoints.map((pt, i) => (
                    <Cell
                      key={i}
                      fill={
                        pt.normalized_value >= 0.6
                          ? chart.positiveRiskBar
                          : pt.normalized_value >= 0.3
                          ? '#94A3B8'
                          : chart.protectiveBar
                      }
                      fillOpacity={0.8}
                    />
                  ))}
                </Scatter>
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Interactive Personal Factor Simulator */}
      <div className="card-surface p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 dark:border-navy-700 pb-3">
          <div>
            <h2 className="text-base font-bold text-navy-900 dark:text-white flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
              Interactive Health Factor Explorer
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Adjust age, blood pressure, weight, or cholesterol below to see how each factor influences your assessment.
            </p>
          </div>
          <Link
            to="/assess"
            className="text-xs font-semibold text-cyan-700 dark:text-cyan-400 hover:underline"
          >
            Complete full Health Assessment →
          </Link>
        </div>

        <form onSubmit={runLiveInsight} className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 items-end">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Age (yrs)
            </label>
            <input
              type="number"
              min="18"
              max="110"
              value={simForm.age_years}
              onChange={(e) => setSimForm({ ...simForm, age_years: e.target.value })}
              className="input-field py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Systolic BP
            </label>
            <input
              type="number"
              min="60"
              max="260"
              value={simForm.ap_hi}
              onChange={(e) => setSimForm({ ...simForm, ap_hi: e.target.value })}
              className="input-field py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Diastolic BP
            </label>
            <input
              type="number"
              min="30"
              max="180"
              value={simForm.ap_lo}
              onChange={(e) => setSimForm({ ...simForm, ap_lo: e.target.value })}
              className="input-field py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Weight (kg)
            </label>
            <input
              type="number"
              min="30"
              max="250"
              value={simForm.weight}
              onChange={(e) => setSimForm({ ...simForm, weight: e.target.value })}
              className="input-field py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Cholesterol
            </label>
            <select
              value={simForm.cholesterol}
              onChange={(e) => setSimForm({ ...simForm, cholesterol: e.target.value })}
              className="input-field py-2 text-xs"
            >
              <option value="1">Normal</option>
              <option value="2">Above Normal</option>
              <option value="3">Well Above Normal</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={simulating}
            className="py-2.5 px-4 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-60 text-white text-xs font-bold transition"
          >
            {simulating ? 'Updating...' : 'Explore Factors'}
          </button>
        </form>

        {localExp ? (
          <div className="grid lg:grid-cols-2 gap-6 pt-2">
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={localChartData} layout="vertical" margin={{ left: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={chart.gridStroke} />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 11, fill: chart.tickFill }}
                    stroke={chart.axisStroke}
                  />
                  <YAxis
                    dataKey="name"
                    type="category"
                    width={150}
                    tick={{ fontSize: 11, fill: chart.tickFill }}
                    stroke={chart.axisStroke}
                  />
                  <Tooltip
                    contentStyle={chart.tooltipStyle}
                    formatter={(val, _, item) => [
                      `${val > 0 ? '+' : ''}${val} points (${item.payload.formatted_value})`,
                      'Impact',
                    ]}
                  />
                  <ReferenceLine x={0} stroke={chart.axisStroke} />
                  <Bar dataKey="impact" radius={[4, 4, 4, 4]}>
                    {localChartData.map((entry, idx) => (
                      <Cell
                        key={idx}
                        fill={entry.impact >= 0 ? chart.positiveRiskBar : chart.protectiveBar}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {(localExp.contributions || []).slice(0, 7).map((c) => {
                const pos = c.shap_value >= 0;
                return (
                  <div
                    key={c.feature}
                    className="card-muted p-3 flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-navy-900 dark:text-white">
                        {formatFriendlyFeatureName(c.feature, c.label)}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400 ml-1.5">
                        ({c.formatted_value})
                      </span>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                        {formatFriendlyFactorExplanation(c)}
                      </p>
                    </div>
                    <span
                      className={`font-bold shrink-0 px-2.5 py-1 rounded-lg ${
                        pos
                          ? 'bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300'
                          : 'bg-cyan-100 dark:bg-cyan-500/20 text-cyan-800 dark:text-cyan-300'
                      }`}
                    >
                      {pos ? 'Higher' : 'Lower'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Click &ldquo;Explore Factors&rdquo; above or complete a Health Assessment to inspect personal factor impacts.
          </p>
        )}
      </div>

      <DisclaimerBanner compact />
    </div>
  );
}
