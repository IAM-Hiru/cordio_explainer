/**
 * Centralized theme tokens, chart styling, and user-friendly clinical copy formatters.
 */

export const THEME_TOKENS = {
  light: {
    pageBg: '#f8fafc',
    secondaryBg: '#f1f5f9',
    cardBg: '#ffffff',
    cardBorder: '#e2e8f0',
    textPrimary: '#0a192f',
    textSecondary: '#475569',
    accent: '#0891b2',
    accentSoft: '#ecfeff',
  },
  dark: {
    pageBg: '#050d1a',
    secondaryBg: '#0a192f',
    cardBg: '#0f2744',
    cardBorder: '#1e3a5f',
    textPrimary: '#f8fafc',
    textSecondary: '#cbd5e1',
    accent: '#22d3ee',
    accentSoft: '#083344',
  },
};

export function getChartTheme(isDark) {
  return {
    gridStroke: isDark ? '#1e3a5f' : '#e2e8f0',
    axisStroke: isDark ? '#94a3b8' : '#475569',
    tickFill: isDark ? '#cbd5e1' : '#334155',
    legendColor: isDark ? '#e2e8f0' : '#0f172a',
    tooltipStyle: {
      backgroundColor: isDark ? '#0a192f' : '#ffffff',
      borderColor: isDark ? '#1e3a5f' : '#cbd5e1',
      borderRadius: '12px',
      color: isDark ? '#f8fafc' : '#0a192f',
      fontSize: '12px',
      boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.25)',
    },
    positiveRiskBar: isDark ? '#fb7185' : '#e11d48',
    protectiveBar: isDark ? '#22d3ee' : '#0891b2',
    primaryBar: isDark ? '#38bdf8' : '#0a192f',
    secondaryBar: isDark ? '#22d3ee' : '#0891b2',
  };
}

export const FRIENDLY_FEATURE_LABELS = {
  age_years: 'Age',
  gender_male: 'Biological Sex',
  height: 'Height',
  weight: 'Weight',
  bmi: 'Body Mass Index (BMI)',
  ap_hi: 'Systolic Blood Pressure',
  ap_lo: 'Diastolic Blood Pressure',
  pulse_pressure: 'Pulse Pressure',
  map_bp: 'Mean Arterial Pressure',
  cholesterol: 'Cholesterol Level',
  gluc: 'Blood Glucose Level',
  smoke: 'Smoking Habit',
  alco: 'Alcohol Intake',
  active: 'Physical Activity',
};

export function formatFriendlyFeatureName(featureKey, fallbackLabel = '') {
  return FRIENDLY_FEATURE_LABELS[featureKey] || fallbackLabel || featureKey;
}

export function formatFriendlyFactorExplanation(contribution) {
  const label = formatFriendlyFeatureName(contribution.feature, contribution.label);
  const val = contribution.formatted_value;
  const impact = contribution.shap_value;
  const isRiskIncreasing = impact > 0;
  const magnitude = Math.abs(impact);
  const strength = magnitude >= 0.25 ? 'notably' : magnitude >= 0.08 ? 'moderately' : 'gently';

  if (isRiskIncreasing) {
    return `${label} (${val}) ${strength} contributed toward a higher estimated cardiovascular risk score.`;
  }
  return `${label} (${val}) ${strength} contributed toward a lower estimated cardiovascular risk score.`;
}

export function formatFriendlyRiskCategory(record) {
  if (!record) return 'Pending Assessment';
  if (record.risk_tier === 'Elevated') return 'Elevated Cardiovascular Risk Profile';
  if (record.risk_tier === 'Moderate') return 'Moderate Cardiovascular Risk Profile';
  return 'Lower Cardiovascular Risk Profile';
}

export function formatFriendlyAssessmentSummary(record) {
  const contributions = record?.shap_explanation?.contributions || [];
  const topIncreasing = contributions
    .filter((c) => c.shap_value > 0)
    .slice(0, 3)
    .map((c) => `${formatFriendlyFeatureName(c.feature, c.label)} (${c.formatted_value})`);
  const topDecreasing = contributions
    .filter((c) => c.shap_value < 0)
    .slice(0, 2)
    .map((c) => `${formatFriendlyFeatureName(c.feature, c.label)} (${c.formatted_value})`);

  const parts = [];
  if (topIncreasing.length > 0) {
    parts.push(`Key health factors raising your estimated risk profile: ${topIncreasing.join(', ')}.`);
  }
  if (topDecreasing.length > 0) {
    parts.push(`Key health factors helping lower your estimated risk profile: ${topDecreasing.join(', ')}.`);
  }
  parts.push(
    'This summary reflects general health pattern associations rather than a medical diagnosis.'
  );
  return parts.join(' ');
}
