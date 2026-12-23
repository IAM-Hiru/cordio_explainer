import React from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  ClipboardPlus,
  FileDown,
  HeartPulse,
  LayoutDashboard,
  Lightbulb,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { DisclaimerBanner } from '../components/DisclaimerBanner';

export default function LandingPage() {
  return (
    <div className="space-y-10 pb-10">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-white via-cyan-50/80 to-sky-100 dark:from-navy-900 dark:via-navy-850 dark:to-navy-800 text-navy-900 dark:text-white p-8 sm:p-12 shadow-lg border border-cyan-200/80 dark:border-navy-700/60 transition-colors duration-200">
        <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-cyan-400/20 blur-3xl pointer-events-none" />
        <div className="relative z-10 max-w-3xl space-y-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-cyan-100 dark:bg-cyan-400/15 border border-cyan-300 dark:border-cyan-300/30 text-cyan-800 dark:text-cyan-200 text-xs font-semibold">
            <HeartPulse className="h-4 w-4" />
            Personalized Cardiovascular Health Assessment
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight text-navy-900 dark:text-white">
            CardioExplain <span className="text-cyan-600 dark:text-cyan-300">AI</span>
          </h1>
          <p className="text-base sm:text-lg text-slate-700 dark:text-slate-200 leading-relaxed">
            Understand your cardiovascular health profile in minutes. Complete a guided health
            assessment, receive an estimated risk score with clear explanations of your most
            important health factors, and download a clean summary report for your records.
          </p>

          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              to="/assess"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-navy-900 dark:bg-cyan-400 hover:bg-navy-800 dark:hover:bg-cyan-300 text-white dark:text-navy-950 font-bold text-sm transition shadow-md"
            >
              <ClipboardPlus className="h-4 w-4 text-cyan-300 dark:text-navy-950" />
              Start Health Assessment
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white dark:bg-white/10 hover:bg-slate-100 dark:hover:bg-white/15 border border-slate-300 dark:border-white/20 text-navy-900 dark:text-white font-semibold text-sm transition"
            >
              <LayoutDashboard className="h-4 w-4 text-cyan-600 dark:text-cyan-300" />
              Open Dashboard
            </Link>
            <Link
              to="/auth"
              className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-cyan-600 dark:bg-navy-700/70 hover:bg-cyan-500 dark:hover:bg-navy-700 text-white font-medium text-sm transition"
            >
              Sign In / Create Account
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-cyan-200 dark:border-white/15 text-xs">
            <div>
              <span className="text-slate-500 dark:text-slate-300 block">Assessment Time</span>
              <span className="font-semibold text-navy-900 dark:text-white">Under 2 Minutes</span>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-300 block">Key Health Inputs</span>
              <span className="font-semibold text-navy-900 dark:text-white">Vitals &amp; Lifestyle</span>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-300 block">Personal Guidance</span>
              <span className="font-semibold text-cyan-700 dark:text-cyan-300">Clear Factor Breakdown</span>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-300 block">Report Export</span>
              <span className="font-semibold text-navy-900 dark:text-white">Printable PDF Summary</span>
            </div>
          </div>
        </div>
      </section>

      <DisclaimerBanner />

      {/* User-Friendly Capabilities */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-2xl font-bold text-navy-900 dark:text-white">
              How CardioExplain AI Supports Your Heart Health
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              Designed for clarity, privacy, and actionable wellness conversations with your doctor.
            </p>
          </div>
          <Link
            to="/insights"
            className="text-sm font-semibold text-cyan-700 dark:text-cyan-400 hover:underline"
          >
            Explore Health Insights →
          </Link>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[
            {
              icon: ClipboardPlus,
              title: 'Guided Health Assessment',
              desc: 'Enter everyday measurements—such as age, height, weight, blood pressure, cholesterol, glucose, and lifestyle habits—with built-in safety checks.',
              to: '/assess',
              cta: 'Begin Assessment',
            },
            {
              icon: Sparkles,
              title: 'Understanding Your Results',
              desc: 'See your estimated risk category and risk score paired with clear visual highlights showing which health factors mattered most.',
              to: '/results',
              cta: 'View My Results',
            },
            {
              icon: Lightbulb,
              title: 'Important Health Factors',
              desc: 'Explore how blood pressure, cholesterol, blood sugar, BMI, and daily activity connect to overall cardiovascular wellness.',
              to: '/insights',
              cta: 'Explore Health Insights',
            },
            {
              icon: Activity,
              title: 'Track Changes Over Time',
              desc: 'Review past assessments in one place so you can monitor how blood pressure or lifestyle adjustments influence your risk profile.',
              to: '/profile',
              cta: 'View Assessment History',
            },
            {
              icon: FileDown,
              title: 'Downloadable Health Reports',
              desc: 'Export a clean, easy-to-read PDF report containing your inputs, estimated risk score, and top contributing factors to share with a clinician.',
              to: '/reports',
              cta: 'Go to My Reports',
            },
            {
              icon: ShieldCheck,
              title: 'Transparent Wellness Framing',
              desc: 'Results are presented as supportive health awareness—never as a diagnosis—with practical guidance on when to seek medical advice.',
              to: '/settings',
              cta: 'Customize Appearance',
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                className="card-surface p-6 flex flex-col justify-between hover:border-cyan-400/70 dark:hover:border-cyan-400/60 transition"
              >
                <div>
                  <div className="h-11 w-11 rounded-xl bg-cyan-50 dark:bg-cyan-500/15 border border-cyan-100 dark:border-cyan-500/30 flex items-center justify-center text-cyan-700 dark:text-cyan-300 mb-4">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-bold text-navy-900 dark:text-white text-lg">{card.title}</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
                    {card.desc}
                  </p>
                </div>
                <Link
                  to={card.to}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-cyan-700 dark:text-cyan-400 hover:underline mt-5"
                >
                  {card.cta} <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            );
          })}
        </div>
      </section>

      {/* Simple 4-Step Flow */}
      <section className="card-surface p-7">
        <h2 className="text-xl font-bold text-navy-900 dark:text-white mb-4">
          Your Assessment Journey
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            '1. Enter your blood pressure, body measurements, cholesterol, glucose, and activity habits.',
            '2. Review live BMI and pulse pressure checks as you complete your health profile.',
            '3. Receive your Cardiovascular Health Assessment with personalized factor explanations.',
            '4. Save your assessment or download a printable PDF summary for your next checkup.',
          ].map((step, i) => (
            <div key={i} className="card-muted p-4 flex items-start gap-2.5">
              <CheckCircle2 className="h-5 w-5 text-cyan-600 dark:text-cyan-400 shrink-0 mt-0.5" />
              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                {step}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
