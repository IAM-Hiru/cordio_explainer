import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, ClipboardPlus, HeartPulse, Sparkles } from 'lucide-react';
import { cardioApi, extractApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { DisclaimerBanner, ErrorAlert } from '../components/DisclaimerBanner';
import {
  INITIAL_ASSESSMENT_FORM,
  SYNTHETIC_DEMO_PROFILES,
  buildApiPayload,
  computeBmiAndPulse,
  validateAssessmentForm,
} from '../utils/validation';

export default function HealthAssessmentPage() {
  const [form, setForm] = useState(INITIAL_ASSESSMENT_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [isSyntheticDemo, setIsSyntheticDemo] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState('');
  const { setLatestPrediction } = useAuth();
  const navigate = useNavigate();

  const { bmi, pulsePressure } = computeBmiAndPulse(form);

  const handleChange = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
    setIsSyntheticDemo(false);
  };

  const loadSampleProfile = (profile) => {
    setForm(profile.values);
    setFieldErrors({});
    setApiError('');
    setIsSyntheticDemo(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError('');
    const { isValid, errors } = validateAssessmentForm(form);
    if (!isValid) {
      setFieldErrors(errors);
      return;
    }

    setSubmitting(true);
    try {
      const payload = buildApiPayload(form, {
        isSyntheticDemo,
        saveToHistory: true,
      });
      const result = await cardioApi.predict(payload);
      setLatestPrediction(result);
      navigate(result.id ? `/results/${result.id}` : '/results');
    } catch (err) {
      setApiError(extractApiError(err, 'Unable to complete your assessment. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 dark:text-white">
            Cardiovascular Health Assessment
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Enter your current measurements and lifestyle habits to receive your personalized health risk overview.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {SYNTHETIC_DEMO_PROFILES.map((profile, idx) => (
            <button
              key={profile.name}
              type="button"
              onClick={() => loadSampleProfile(profile)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-cyan-300 dark:border-cyan-500/40 bg-cyan-50 dark:bg-cyan-500/15 hover:bg-cyan-100 dark:hover:bg-cyan-500/25 text-cyan-900 dark:text-cyan-200 text-xs font-semibold transition"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {idx === 0 ? 'Try Elevated Example' : 'Try Lower-Risk Example'}
            </button>
          ))}
        </div>
      </div>

      {isSyntheticDemo && (
        <div className="rounded-xl border border-amber-300/80 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2.5">
          <Sparkles className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
          <span>
            <strong>Sample Profile Loaded:</strong> Pre-filled with illustrative example values so you
            can preview how the assessment works. Replace with your own measurements anytime.
          </span>
        </div>
      )}

      <ErrorAlert message={apiError} />

      <form onSubmit={handleSubmit} className="card-surface p-6 sm:p-8 space-y-8" noValidate>
        {/* Group 1 */}
        <div>
          <h2 className="text-base font-bold text-navy-900 dark:text-white border-b border-slate-200 dark:border-navy-700 pb-2 mb-4">
            1. Personal &amp; Body Measurements
          </h2>
          <div className="mb-5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
              Patient Name <span className="text-slate-400 font-normal">(optional, shown on results &amp; PDF report)</span>
            </label>
            <input
              type="text"
              maxLength={120}
              value={form.patient_name || ''}
              onChange={(e) => handleChange('patient_name', e.target.value)}
              placeholder="e.g., Arjun Kumar"
              className="input-field max-w-md"
            />
            {fieldErrors.patient_name && (
              <p className="text-xs text-red-600 dark:text-red-400 mt-1 flex items-center gap-1">
                <AlertCircle className="h-3.5 w-3.5" /> {fieldErrors.patient_name}
              </p>
            )}
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                Age (years) <span className="text-slate-400">[18–110]</span>
              </label>
              <input
                type="number"
                step="1"
                value={form.age_years}
                onChange={(e) => handleChange('age_years', e.target.value)}
                className="input-field"
              />
              {fieldErrors.age_years && (
                <p className="text-xs text-red-600 dark:text-red-400 mt-1 flex items-center gap-1">
                  <AlertCircle className="h-3.5 w-3.5" /> {fieldErrors.age_years}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                Biological Sex
              </label>
              <select
                value={form.gender}
                onChange={(e) => handleChange('gender', e.target.value)}
                className="input-field"
              >
                <option value="1">Female</option>
                <option value="2">Male</option>
              </select>
              {fieldErrors.gender && (
                <p className="text-xs text-red-600 dark:text-red-400 mt-1">{fieldErrors.gender}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                Height (cm) <span className="text-slate-400">[100–250]</span>
              </label>
              <input
                type="number"
                step="1"
                value={form.height}
                onChange={(e) => handleChange('height', e.target.value)}
                className="input-field"
              />
              {fieldErrors.height && (
                <p className="text-xs text-red-600 dark:text-red-400 mt-1">{fieldErrors.height}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                Weight (kg) <span className="text-slate-400">[30–250]</span>
              </label>
              <input
                type="number"
                step="0.5"
                value={form.weight}
                onChange={(e) => handleChange('weight', e.target.value)}
                className="input-field"
              />
              {fieldErrors.weight && (
                <p className="text-xs text-red-600 dark:text-red-400 mt-1">{fieldErrors.weight}</p>
              )}
            </div>
          </div>
        </div>

        {/* Group 2 */}
        <div>
          <h2 className="text-base font-bold text-navy-900 dark:text-white border-b border-slate-200 dark:border-navy-700 pb-2 mb-4">
            2. Blood Pressure &amp; Lab Indicators
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                Systolic Blood Pressure (mmHg)
              </label>
              <input
                type="number"
                step="1"
                value={form.ap_hi}
                onChange={(e) => handleChange('ap_hi', e.target.value)}
                className="input-field"
              />
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Top number (60–260 mmHg)
              </span>
              {fieldErrors.ap_hi && (
                <p className="text-xs text-red-600 dark:text-red-400 mt-1">{fieldErrors.ap_hi}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                Diastolic Blood Pressure (mmHg)
              </label>
              <input
                type="number"
                step="1"
                value={form.ap_lo}
                onChange={(e) => handleChange('ap_lo', e.target.value)}
                className="input-field"
              />
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Bottom number (30–180 mmHg)
              </span>
              {fieldErrors.ap_lo && (
                <p className="text-xs text-red-600 dark:text-red-400 mt-1">{fieldErrors.ap_lo}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                Cholesterol Level
              </label>
              <select
                value={form.cholesterol}
                onChange={(e) => handleChange('cholesterol', e.target.value)}
                className="input-field"
              >
                <option value="1">Normal</option>
                <option value="2">Above Normal</option>
                <option value="3">Well Above Normal</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                Blood Glucose Level
              </label>
              <select
                value={form.gluc}
                onChange={(e) => handleChange('gluc', e.target.value)}
                className="input-field"
              >
                <option value="1">Normal</option>
                <option value="2">Above Normal</option>
                <option value="3">Well Above Normal</option>
              </select>
            </div>
          </div>

          <div className="mt-4 grid sm:grid-cols-2 gap-3 card-muted p-3.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-300 font-medium">
                Calculated Body Mass Index (BMI):
              </span>
              <span className="font-bold text-navy-900 dark:text-cyan-300">
                {bmi !== null ? `${bmi} kg/m²` : '—'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-300 font-medium">
                Calculated Pulse Pressure:
              </span>
              <span className="font-bold text-navy-900 dark:text-cyan-300">
                {pulsePressure !== null ? `${pulsePressure} mmHg` : '—'}
              </span>
            </div>
          </div>
        </div>

        {/* Group 3 */}
        <div>
          <h2 className="text-base font-bold text-navy-900 dark:text-white border-b border-slate-200 dark:border-navy-700 pb-2 mb-4">
            3. Daily Lifestyle Habits
          </h2>
          <div className="grid sm:grid-cols-3 gap-5">
            {[
              { key: 'smoke', label: 'Smoking Status', yesLabel: 'Yes — Current Smoker', noLabel: 'No — Non-smoker' },
              { key: 'alco', label: 'Alcohol Consumption', yesLabel: 'Yes — Regular Intake', noLabel: 'No — Little or None' },
              { key: 'active', label: 'Physical Activity', yesLabel: 'Yes — Physically Active', noLabel: 'No — Mostly Sedentary' },
            ].map((item) => (
              <div key={item.key}>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                  {item.label}
                </label>
                <select
                  value={form[item.key]}
                  onChange={(e) => handleChange(item.key, e.target.value)}
                  className="input-field"
                >
                  <option value="0">{item.noLabel}</option>
                  <option value="1">{item.yesLabel}</option>
                </select>
              </div>
            ))}
          </div>
        </div>

        <div className="pt-3 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-slate-200 dark:border-navy-700">
          <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <HeartPulse className="h-4 w-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
            Your results include an estimated risk category and clear factor-by-factor explanations.
          </p>
          <button
            type="submit"
            disabled={submitting}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl bg-navy-900 dark:bg-cyan-500 hover:bg-navy-800 dark:hover:bg-cyan-400 disabled:opacity-60 text-white dark:text-navy-950 font-bold text-sm transition shadow-md"
          >
            <ClipboardPlus className="h-4 w-4 text-cyan-400 dark:text-navy-950" />
            {submitting ? 'Analyzing Health Profile...' : 'View My Health Assessment'}
          </button>
        </div>
      </form>

      <DisclaimerBanner compact />
    </div>
  );
}
