import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { HeartPulse, Lock, LogIn, Mail, User, UserPlus } from 'lucide-react';
import { cardioApi, extractApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { ErrorAlert } from '../components/DisclaimerBanner';

export default function AuthPage() {
  const [mode, setMode] = useState('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { user, setAuthSession, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTarget = location.state?.from || '/dashboard';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (mode === 'register' && fullName.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!email.includes('@') || !email.includes('.')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      const data =
        mode === 'register'
          ? await cardioApi.register({ full_name: fullName, email, password })
          : await cardioApi.login({ email, password });
      setAuthSession(data);
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      setError(extractApiError(err, 'Unable to sign in. Please verify your details.'));
    } finally {
      setLoading(false);
    }
  };

  if (user) {
    return (
      <div className="max-w-lg mx-auto card-surface p-8 space-y-5">
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-2xl bg-cyan-50 dark:bg-cyan-500/15 border border-cyan-200 dark:border-cyan-500/30 flex items-center justify-center text-cyan-700 dark:text-cyan-300">
            <User className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-navy-900 dark:text-white">Signed In</h1>
            <p className="text-sm text-slate-600 dark:text-slate-300">{user.email}</p>
          </div>
        </div>
        <div className="card-muted p-4 text-sm space-y-1.5">
          <p>
            <span className="font-semibold">Name:</span> {user.full_name}
          </p>
          <p>
            <span className="font-semibold">Member Since:</span>{' '}
            {user.created_at ? user.created_at.slice(0, 10) : 'Active'}
          </p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => navigate('/assess')}
            className="flex-1 py-2.5 px-4 rounded-xl bg-navy-900 dark:bg-cyan-500 hover:bg-navy-800 dark:hover:bg-cyan-400 text-white dark:text-navy-950 text-sm font-semibold transition"
          >
            Start Health Assessment
          </button>
          <button
            onClick={logout}
            className="py-2.5 px-4 rounded-xl border border-slate-300 dark:border-navy-700 hover:bg-slate-100 dark:hover:bg-navy-800 text-slate-700 dark:text-slate-200 text-sm font-semibold transition"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto space-y-5 py-4">
      <div className="card-surface overflow-hidden">
        <div className="bg-gradient-to-r from-cyan-50 to-sky-100 dark:from-navy-900 dark:to-navy-800 text-navy-900 dark:text-white p-6 border-b border-cyan-200 dark:border-navy-700 transition-colors duration-200">
          <div className="flex items-center gap-2.5 mb-1">
            <HeartPulse className="h-5 w-5 text-cyan-600 dark:text-cyan-400" />
            <span className="text-xs font-semibold uppercase tracking-wider text-cyan-700 dark:text-cyan-300">
              CardioExplain AI
            </span>
          </div>
          <h1 className="text-2xl font-bold">
            {mode === 'login' ? 'Welcome Back' : 'Create Your Health Account'}
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
            Save your health assessments, track progress, and access downloadable reports anytime.
          </p>
        </div>

        <div className="p-6 space-y-5">
          <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 dark:bg-navy-900 rounded-xl border border-slate-200 dark:border-navy-700">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`py-2 rounded-lg text-sm font-semibold transition ${
                mode === 'login'
                  ? 'bg-white dark:bg-navy-800 text-navy-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`py-2 rounded-lg text-sm font-semibold transition ${
                mode === 'register'
                  ? 'bg-white dark:bg-navy-800 text-navy-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Register
            </button>
          </div>

          <ErrorAlert message={error} />

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                  Full Name
                </label>
                <div className="relative">
                  <User className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Alex Morgan"
                    className="input-field pl-11"
                    required
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="input-field pl-11"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                Password (min 6 characters)
              </label>
              <div className="relative">
                <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="input-field pl-11"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition shadow-sm"
            >
              {mode === 'login' ? <LogIn className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
              {loading
                ? 'Please wait...'
                : mode === 'login'
                ? 'Sign In'
                : 'Create Account'}
            </button>
          </form>

          <div className="pt-3 border-t border-slate-200 dark:border-navy-700 text-center">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Sign in or create an account to keep your health assessments and PDF reports private.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
