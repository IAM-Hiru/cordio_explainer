/**
 * Client-side validation matching the exact Kaggle Cardiovascular Disease dataset schema and bounds.
 */

export const INITIAL_ASSESSMENT_FORM = {
  patient_name: '',
  age_years: '54',
  gender: '2',
  height: '170',
  weight: '76',
  ap_hi: '128',
  ap_lo: '82',
  cholesterol: '1',
  gluc: '1',
  smoke: '0',
  alco: '0',
  active: '1',
};

export const SYNTHETIC_DEMO_PROFILES = [
  {
    name: 'Synthetic Demo: Elevated Cardiovascular Risk Profile',
    is_synthetic_demo: true,
    values: {
      patient_name: 'Sample Profile A',
      age_years: '63',
      gender: '2',
      height: '172',
      weight: '94',
      ap_hi: '162',
      ap_lo: '98',
      cholesterol: '3',
      gluc: '2',
      smoke: '1',
      alco: '1',
      active: '0',
    },
  },
  {
    name: 'Synthetic Demo: Lower Cardiovascular Risk Profile',
    is_synthetic_demo: true,
    values: {
      patient_name: 'Sample Profile B',
      age_years: '41',
      gender: '1',
      height: '165',
      weight: '60',
      ap_hi: '112',
      ap_lo: '72',
      cholesterol: '1',
      gluc: '1',
      smoke: '0',
      alco: '0',
      active: '1',
    },
  },
];

export function validateAssessmentForm(form) {
  const errors = {};

  if (form.patient_name && String(form.patient_name).trim().length > 120) {
    errors.patient_name = 'Patient name must be 120 characters or fewer.';
  }

  const ageYears = Number(form.age_years);
  if (!Number.isFinite(ageYears) || ageYears < 18 || ageYears > 110) {
    errors.age_years = 'Age must be between 18 and 110 years.';
  }

  const gender = Number(form.gender);
  if (![1, 2].includes(gender)) {
    errors.gender = 'Select Female (1) or Male (2).';
  }

  const height = Number(form.height);
  if (!Number.isFinite(height) || height < 100 || height > 250) {
    errors.height = 'Height must be between 100 and 250 cm.';
  }

  const weight = Number(form.weight);
  if (!Number.isFinite(weight) || weight < 30 || weight > 250) {
    errors.weight = 'Weight must be between 30 and 250 kg.';
  }

  const apHi = Number(form.ap_hi);
  if (!Number.isInteger(apHi) || apHi < 60 || apHi > 260) {
    errors.ap_hi = 'Systolic BP must be a whole number between 60 and 260 mmHg.';
  }

  const apLo = Number(form.ap_lo);
  if (!Number.isInteger(apLo) || apLo < 30 || apLo > 180) {
    errors.ap_lo = 'Diastolic BP must be a whole number between 30 and 180 mmHg.';
  }

  if (Number.isFinite(apHi) && Number.isFinite(apLo)) {
    if (apHi <= apLo) {
      errors.ap_hi = 'Systolic BP must be greater than Diastolic BP.';
      errors.ap_lo = 'Diastolic BP must be lower than Systolic BP.';
    } else if (apHi - apLo < 10) {
      errors.ap_hi = 'Pulse pressure (Systolic - Diastolic) must be at least 10 mmHg.';
    }
  }

  const cholesterol = Number(form.cholesterol);
  if (![1, 2, 3].includes(cholesterol)) {
    errors.cholesterol = 'Cholesterol tier must be 1, 2, or 3.';
  }

  const gluc = Number(form.gluc);
  if (![1, 2, 3].includes(gluc)) {
    errors.gluc = 'Glucose tier must be 1, 2, or 3.';
  }

  for (const binField of ['smoke', 'alco', 'active']) {
    const val = Number(form[binField]);
    if (![0, 1].includes(val)) {
      errors[binField] = 'Value must be 0 (No) or 1 (Yes).';
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

export function buildApiPayload(form, options = {}) {
  const trimmedName = form.patient_name ? String(form.patient_name).trim() : '';
  return {
    patient_name: trimmedName || null,
    age_years: Number(form.age_years),
    gender: Number(form.gender),
    height: Number(form.height),
    weight: Number(form.weight),
    ap_hi: Math.round(Number(form.ap_hi)),
    ap_lo: Math.round(Number(form.ap_lo)),
    cholesterol: Number(form.cholesterol),
    gluc: Number(form.gluc),
    smoke: Number(form.smoke),
    alco: Number(form.alco),
    active: Number(form.active),
    is_synthetic_demo: Boolean(options.isSyntheticDemo),
    save_to_history: options.saveToHistory !== undefined ? Boolean(options.saveToHistory) : true,
  };
}

export function computeBmiAndPulse(form) {
  const h = Number(form.height);
  const w = Number(form.weight);
  const hi = Number(form.ap_hi);
  const lo = Number(form.ap_lo);

  const bmi = h >= 100 && h <= 250 && w >= 30 && w <= 250 ? w / Math.pow(h / 100, 2) : null;
  const pulsePressure = Number.isFinite(hi) && Number.isFinite(lo) && hi > lo ? hi - lo : null;
  return {
    bmi: bmi ? Number(bmi.toFixed(1)) : null,
    pulsePressure: pulsePressure !== null ? Math.round(pulsePressure) : null,
  };
}
