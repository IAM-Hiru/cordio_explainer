import React from 'react';
import { AlertCircle, AlertTriangle, Loader2 } from 'lucide-react';

export function DisclaimerBanner({ compact = false }) {
  return (
    <div
      className={`rounded-xl border border-amber-300/80 dark:border-amber-500/40 bg-amber-50/90 dark:bg-amber-950/40 text-amber-950 dark:text-amber-100 transition-colors duration-200 ${
        compact ? 'px-4 py-2.5 text-xs' : 'p-4 text-sm'
      } flex items-start gap-3`}
      role="note"
      aria-label="Health Information Notice"
    >
      <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
      <div>
        <span className="font-semibold">Important Health Notice: </span>
        This platform provides cardiovascular health risk awareness for educational and informational
        purposes only. Its assessments are not a medical diagnosis and should not replace
        professional medical advice. A lower estimated risk score does not guarantee a healthy
        heart—please consult a qualified healthcare professional for personalized care.
      </div>
    </div>
  );
}

export function LoadingSpinner({ label = 'Loading your health insights...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 gap-3 text-slate-600 dark:text-slate-300">
      <Loader2 className="h-8 w-8 animate-spin text-cyan-600 dark:text-cyan-400" />
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}

export function ErrorAlert({ message }) {
  if (!message) return null;
  return (
    <div className="rounded-xl border border-red-200 dark:border-red-500/40 bg-red-50 dark:bg-red-950/40 p-4 text-sm text-red-800 dark:text-red-200 flex items-start gap-3">
      <AlertCircle className="h-5 w-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
      <div>{message}</div>
    </div>
  );
}
