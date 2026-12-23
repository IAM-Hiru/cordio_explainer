import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, Database, FileSpreadsheet, UploadCloud } from 'lucide-react';
import { cardioApi, extractApiError } from '../api/client';
import { useTheme } from '../context/ThemeContext';
import { getChartTheme } from '../theme/themeConfig';
import { DisclaimerBanner, ErrorAlert, LoadingSpinner } from '../components/DisclaimerBanner';

export default function AboutProjectPage() {
  const { isDark } = useTheme();
  const chart = getChartTheme(isDark);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [uploadResult, setUploadResult] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  useEffect(() => {
    cardioApi
      .getModelMetrics()
      .then((data) => setReport(data))
      .catch((err) => setError(extractApiError(err, 'Failed to load dataset documentation.')))
      .finally(() => setLoading(false));
  }, []);

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    setUploading(true);
    try {
      const res = await cardioApi.uploadDataset(file);
      setUploadResult(res);
    } catch (err) {
      setUploadError(extractApiError(err, 'CSV upload & validation failed.'));
    } finally {
      setUploading(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading developer dataset documentation..." />;
  if (error) return <ErrorAlert message={error} />;
  if (!report) return null;

  const primary = report.dataset_info || {};
  const secondary = report.secondary_dataset || {};
  const eda = report.eda || {};
  const cleaning = eda.cleaning_report || {};

  return (
    <div className="space-y-8">
      <div>
        <span className="text-[11px] uppercase tracking-wider font-bold text-cyan-700 dark:text-cyan-400">
          Developer &amp; Admin Documentation View
        </span>
        <h1 className="text-2xl font-bold text-navy-900 dark:text-white">
          Technical Dataset Documentation &amp; CSV EDA Explorer
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
          Transparent documentation of datasets, cleaning rules, limitations, and interactive CSV inspection.
        </p>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="card-surface p-6 space-y-4">
          <div className="flex items-center gap-2 text-cyan-700 dark:text-cyan-400 font-bold text-sm">
            <Database className="h-5 w-5" />
            Primary Training Dataset
          </div>
          <h2 className="text-lg font-bold text-navy-900 dark:text-white">{primary.name}</h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {primary.target_meaning}
          </p>
          <div className="grid grid-cols-2 gap-3 text-xs card-muted p-4">
            <div><span className="text-slate-500 dark:text-slate-400 block">Raw Records</span><strong>{cleaning.raw_rows?.toLocaleString()}</strong></div>
            <div><span className="text-slate-500 dark:text-slate-400 block">Cleaned Records</span><strong>{cleaning.cleaned_rows?.toLocaleString()}</strong></div>
            <div><span className="text-slate-500 dark:text-slate-400 block">Duplicates Removed</span><strong>{cleaning.duplicate_rows_removed}</strong></div>
            <div><span className="text-slate-500 dark:text-slate-400 block">Invalid BP Outliers</span><strong>{cleaning.invalid_bp_rows_removed}</strong></div>
          </div>
          <div>
            <h3 className="text-xs font-bold text-navy-900 dark:text-white uppercase mb-2">
              Documented Limitations
            </h3>
            <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 list-disc pl-4">
              {(primary.limitations || []).map((lim, i) => (
                <li key={i}>{lim}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="card-surface p-6 space-y-4">
          <div className="flex items-center gap-2 text-navy-800 dark:text-cyan-300 font-bold text-sm">
            <FileSpreadsheet className="h-5 w-5 text-cyan-600 dark:text-cyan-400" />
            Secondary Research Dataset
          </div>
          <h2 className="text-lg font-bold text-navy-900 dark:text-white">
            {secondary.info?.name || 'UCI Heart Disease'}
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {secondary.info?.purpose}
          </p>
          <div className="grid grid-cols-2 gap-3 text-xs card-muted p-4">
            <div><span className="text-slate-500 dark:text-slate-400 block">Cleveland Records</span><strong>{secondary.records}</strong></div>
            <div><span className="text-slate-500 dark:text-slate-400 block">Mean Age</span><strong>{secondary.mean_age_years} yrs</strong></div>
            <div><span className="text-slate-500 dark:text-slate-400 block">Positive Rate</span><strong>{secondary.positive_rate_pct}%</strong></div>
            <div><span className="text-slate-500 dark:text-slate-400 block">Missing Cells (`?`)</span><strong>{secondary.missing_values}</strong></div>
          </div>
          <div>
            <h3 className="text-xs font-bold text-navy-900 dark:text-white uppercase mb-2">
              Schema &amp; Research Notes
            </h3>
            <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 list-disc pl-4">
              {(secondary.info?.limitations || []).map((lim, i) => (
                <li key={i}>{lim}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="card-surface p-6">
          <h2 className="text-base font-bold text-navy-900 dark:text-white mb-1">
            Cholesterol Tier vs CVD Status
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Distribution across Normal, Above Normal, and Well Above Normal.
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={eda.cholesterol_distribution || []}>
                <CartesianGrid strokeDasharray="3 3" stroke={chart.gridStroke} />
                <XAxis dataKey="level" tick={{ fontSize: 12, fill: chart.tickFill }} stroke={chart.axisStroke} />
                <YAxis tick={{ fontSize: 11, fill: chart.tickFill }} stroke={chart.axisStroke} />
                <Tooltip contentStyle={chart.tooltipStyle} />
                <Legend wrapperStyle={{ color: chart.legendColor, fontSize: '12px' }} />
                <Bar dataKey="no_cardio" name="No CVD (0)" fill={chart.protectiveBar} radius={[4, 4, 0, 0]} />
                <Bar dataKey="cardio" name="CVD (1)" fill={chart.primaryBar} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card-surface p-6">
          <h2 className="text-base font-bold text-navy-900 dark:text-white mb-1">
            Feature Correlation with `cardio`
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Pearson correlation across engineered and dataset features.
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={(eda.target_correlations || []).slice(0, 8)} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={chart.gridStroke} />
                <XAxis type="number" tick={{ fontSize: 11, fill: chart.tickFill }} stroke={chart.axisStroke} />
                <YAxis dataKey="label" type="category" width={155} tick={{ fontSize: 10, fill: chart.tickFill }} stroke={chart.axisStroke} />
                <Tooltip contentStyle={chart.tooltipStyle} />
                <Bar dataKey="correlation" name="Correlation" fill={chart.secondaryBar} radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="card-surface p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-navy-900 dark:text-white flex items-center gap-2">
              <UploadCloud className="h-5 w-5 text-cyan-600 dark:text-cyan-400" />
              Upload CSV Dataset for Automated Validation &amp; EDA
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
              Auto-detects delimiters, validates columns and data types, removes duplicates and invalid BP outliers, and computes EDA.
            </p>
          </div>
          <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-navy-900 dark:bg-cyan-500 hover:bg-navy-800 dark:hover:bg-cyan-400 text-white dark:text-navy-950 text-xs font-semibold transition shrink-0">
            <UploadCloud className="h-4 w-4 text-cyan-400 dark:text-navy-950" />
            {uploading ? 'Analyzing CSV...' : 'Select .CSV File'}
            <input type="file" accept=".csv" onChange={handleFileUpload} className="hidden" disabled={uploading} />
          </label>
        </div>

        <ErrorAlert message={uploadError} />

        {uploadResult && (
          <div className="space-y-4 pt-2 border-t border-slate-200 dark:border-navy-700">
            <div className="rounded-xl bg-cyan-50 dark:bg-cyan-500/15 border border-cyan-200 dark:border-cyan-500/30 p-3 text-xs text-cyan-900 dark:text-cyan-200 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-cyan-700 dark:text-cyan-400 shrink-0 mt-0.5" />
              <span>
                <strong>{uploadResult.filename}</strong> analyzed (delimiter:{' '}
                <code>{uploadResult.eda?.schema?.detected_delimiter}</code>). {uploadResult.isolation_notice}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
              <div className="p-3 card-muted">
                <span className="text-slate-500 dark:text-slate-400 block">Raw Rows</span>
                <strong className="text-base">{uploadResult.eda?.cleaning_report?.raw_rows}</strong>
              </div>
              <div className="p-3 card-muted">
                <span className="text-slate-500 dark:text-slate-400 block">Cleaned Rows</span>
                <strong className="text-base text-cyan-700 dark:text-cyan-300">{uploadResult.eda?.cleaning_report?.cleaned_rows}</strong>
              </div>
              <div className="p-3 card-muted">
                <span className="text-slate-500 dark:text-slate-400 block">Duplicates</span>
                <strong className="text-base">{uploadResult.eda?.cleaning_report?.duplicate_rows_removed}</strong>
              </div>
              <div className="p-3 card-muted">
                <span className="text-slate-500 dark:text-slate-400 block">Invalid BP</span>
                <strong className="text-base">{uploadResult.eda?.cleaning_report?.invalid_bp_rows_removed}</strong>
              </div>
              <div className="p-3 card-muted">
                <span className="text-slate-500 dark:text-slate-400 block">Missing Cells</span>
                <strong className="text-base">{uploadResult.eda?.cleaning_report?.total_missing_cells}</strong>
              </div>
            </div>
          </div>
        )}
      </div>

      <DisclaimerBanner />
    </div>
  );
}
