import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_ASSESSMENT_FORM,
  SYNTHETIC_DEMO_PROFILES,
  buildApiPayload,
  computeBmiAndPulse,
  validateAssessmentForm,
} from '../src/utils/validation.js';
import {
  formatFriendlyFactorExplanation,
  formatFriendlyFeatureName,
  formatFriendlyRiskCategory,
  getChartTheme,
} from '../src/theme/themeConfig.js';

test('default assessment form validates cleanly', () => {
  const res = validateAssessmentForm(INITIAL_ASSESSMENT_FORM);
  assert.equal(res.isValid, true);
  assert.deepEqual(res.errors, {});
});

test('rejects systolic BP <= diastolic BP and impossible age', () => {
  const bad = {
    ...INITIAL_ASSESSMENT_FORM,
    age_years: '12',
    ap_hi: '90',
    ap_lo: '110',
  };
  const res = validateAssessmentForm(bad);
  assert.equal(res.isValid, false);
  assert.ok(res.errors.age_years);
  assert.ok(res.errors.ap_hi);
  assert.ok(res.errors.ap_lo);
});

test('synthetic demo profiles are explicitly tagged as synthetic', () => {
  for (const profile of SYNTHETIC_DEMO_PROFILES) {
    assert.equal(profile.is_synthetic_demo, true);
    const validation = validateAssessmentForm(profile.values);
    assert.equal(validation.isValid, true);
    const payload = buildApiPayload(profile.values, { isSyntheticDemo: true });
    assert.equal(payload.is_synthetic_demo, true);
  }
});

test('computes BMI and pulse pressure deterministically', () => {
  const { bmi, pulsePressure } = computeBmiAndPulse({
    height: '180',
    weight: '81',
    ap_hi: '130',
    ap_lo: '80',
  });
  assert.equal(bmi, 25);
  assert.equal(pulsePressure, 50);
});

test('theme helpers hide technical jargon and support light/dark charts', () => {
  assert.equal(formatFriendlyFeatureName('ap_hi'), 'Systolic Blood Pressure');
  assert.equal(formatFriendlyRiskCategory({ risk_tier: 'Elevated' }), 'Elevated Cardiovascular Risk Profile');
  const explanation = formatFriendlyFactorExplanation({
    feature: 'ap_hi',
    formatted_value: '160 mmHg',
    shap_value: 0.42,
  });
  assert.equal(explanation.toLowerCase().includes('shap'), false);
  assert.equal(explanation.toLowerCase().includes('xgboost'), false);

  const lightChart = getChartTheme(false);
  const darkChart = getChartTheme(true);
  assert.notEqual(lightChart.tooltipStyle.backgroundColor, darkChart.tooltipStyle.backgroundColor);
  assert.notEqual(lightChart.tickFill, darkChart.tickFill);
  const payload = buildApiPayload({ ...INITIAL_ASSESSMENT_FORM, patient_name: '  Arjun Kumar  ' });
  assert.equal(payload.patient_name, 'Arjun Kumar');
});
