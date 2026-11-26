import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Eye, EyeOff, Loader2, CheckCircle2, XCircle,
  AlertCircle, ArrowLeft, KeyRound
} from 'lucide-react';
import { APP_BACKGROUND_STYLE } from '../config/background';
import { AuthCardHeader } from '../components/auth/AuthCardHeader';
import { apiFetch } from '../utils/api';

/* ── Password rule checklist ─────────────────────────────────────────────── */
interface Rule { label: string; test: (pw: string) => boolean }
const RULES: Rule[] = [
  { label: 'At least 8 characters',       test: pw => pw.length >= 8 },
  { label: 'Uppercase letter (A–Z)',       test: pw => /[A-Z]/.test(pw) },
  { label: 'Lowercase letter (a–z)',       test: pw => /[a-z]/.test(pw) },
  { label: 'Number (0–9)',                 test: pw => /\d/.test(pw) },
  { label: 'Special character (!@#$…)',    test: pw => /[^a-zA-Z\d]/.test(pw) },
];

function StrengthMeter({ password }: { password: string }) {
  const passed = RULES.filter(r => r.test(password)).length;
  const pct    = Math.round((passed / RULES.length) * 100);
  const color  =
    passed <= 1 ? '#dc2626' :
    passed <= 2 ? '#ea580c' :
    passed <= 3 ? '#ca8a04' :
    passed <= 4 ? '#16a34a' :
                  '#15803d';
  const label  =
    passed <= 1 ? 'Weak' :
    passed <= 2 ? 'Fair' :
    passed <= 3 ? 'Good' :
    passed <= 4 ? 'Strong' :
                  'Very Strong';

  return (
    <div className="space-y-1.5">
      <div className="flex justify-between text-xs text-slate-500">
        <span>Strength</span>
        <span style={{ color }} className="font-semibold">{password ? label : '—'}</span>
      </div>
      <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{ width: `${password ? pct : 0}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}

export function ResetPasswordPage() {
  const [params]   = useSearchParams();
  const navigate   = useNavigate();

  const rawToken   = params.get('token')  || '';
  const email      = params.get('email')  || '';

  const [validating, setValidating]     = useState(true);
  const [linkValid,  setLinkValid]      = useState(false);
  const [newPw,      setNewPw]          = useState('');
  const [confirmPw,  setConfirmPw]      = useState('');
  const [showNew,    setShowNew]        = useState(false);
  const [showConfirm,setShowConfirm]    = useState(false);
  const [isLoading,  setIsLoading]      = useState(false);
  const [error,      setError]          = useState('');
  const [success,    setSuccess]        = useState(false);

  const currentYear = new Date().getFullYear();

  /* ── Validate the link on mount ── */
  const validate = useCallback(async () => {
    setValidating(true);
    try {
      const res = await apiFetch(
        `/api/auth/reset-password/validate?token=${encodeURIComponent(rawToken)}&email=${encodeURIComponent(email)}`
      );
      const data = await res.json().catch(() => ({ valid: false }));
      setLinkValid(Boolean(data.valid));
    } catch {
      setLinkValid(false);
    } finally {
      setValidating(false);
    }
  }, [rawToken, email]);

  useEffect(() => {
    if (!rawToken || !email) { setValidating(false); setLinkValid(false); return; }
    validate();
  }, [validate]);

  /* ── Computed helpers ── */
  const rulesPassed  = RULES.filter(r => r.test(newPw)).length;
  const passwordOk   = rulesPassed === RULES.length;
  const confirmOk    = newPw === confirmPw && confirmPw.length > 0;
  const canSubmit    = passwordOk && confirmOk;

  /* ── Submit ── */
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!canSubmit) return;
    setIsLoading(true);
    try {
      const res = await apiFetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          token: rawToken,
          newPassword: newPw,
          confirmPassword: confirmPw,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || 'Password reset failed. Please try again.');
        return;
      }
      setSuccess(true);
      setTimeout(() => navigate('/login?reset=success', { replace: true }), 2500);
    } catch (err: any) {
      setError(err?.message || 'Something went wrong. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  /* ─────────────────── render helpers ─────────────────── */
  const Card = ({ children }: { children: React.ReactNode }) => (
    <div
      style={APP_BACKGROUND_STYLE}
      className="min-h-screen flex flex-col justify-between p-4 sm:p-6 md:p-8 overflow-x-hidden"
    >
      <div className="w-full h-2 sm:h-4" />
      <div className="flex-1 flex items-center justify-center py-6 sm:py-10 z-10 w-full">
        <div className="w-[92%] sm:w-full max-w-[480px] edl-glass-card p-6 sm:p-10 shadow-2xl animate-in fade-in zoom-in-95 duration-300">
          <AuthCardHeader />
          {children}
        </div>
      </div>
      <footer className="w-full text-center py-3 z-10">
        <p
          className="text-xs sm:text-sm text-white font-medium tracking-wide drop-shadow"
          style={{ textShadow: '0 2px 6px rgba(0,0,0,0.65)' }}
        >
          &copy; {currentYear} Electricity Distribution Lanka (Pvt) Ltd. All rights reserved.
        </p>
      </footer>
    </div>
  );

  /* Loading while validating */
  if (validating) {
    return (
      <Card>
        <div className="flex flex-col items-center gap-3 py-8 text-slate-600">
          <Loader2 className="w-8 h-8 animate-spin text-[#8B0A2B]" />
          <p className="text-sm">Validating your reset link…</p>
        </div>
      </Card>
    );
  }

  /* Invalid / expired link */
  if (!linkValid) {
    return (
      <Card>
        <div className="flex flex-col items-center gap-4 py-6 text-center">
          <div className="p-3 bg-red-50 rounded-full">
            <XCircle className="w-8 h-8 text-red-500" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Link invalid or expired</h2>
            <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
              This password-reset link has already been used, has expired (30 minutes),
              or is invalid. Please request a new one.
            </p>
          </div>
          <Link
            to="/forgot-password"
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full text-white text-sm font-semibold shadow focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#8B0A2B] transition-all"
            style={{ background: 'linear-gradient(135deg, #8B0A2B 0%, #A50D32 100%)' }}
          >
            Request a new link
          </Link>
          <Link
            to="/login"
            className="flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800 hover:underline focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] rounded"
          >
            <ArrowLeft className="w-4 h-4" />Back to Sign In
          </Link>
        </div>
      </Card>
    );
  }

  /* Success */
  if (success) {
    return (
      <Card>
        <div className="flex flex-col items-center gap-4 py-6 text-center">
          <div className="p-3 bg-green-50 rounded-full">
            <CheckCircle2 className="w-8 h-8 text-green-600" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Password reset!</h2>
            <p className="mt-1.5 text-sm text-slate-600">
              You can now sign in with your new password. Redirecting…
            </p>
          </div>
        </div>
      </Card>
    );
  }

  /* Reset form */
  return (
    <Card>
      <div className="mb-5">
        <h2 className="text-xl sm:text-2xl font-bold text-[#1a1a1a] text-center">Set new password</h2>
        <p className="mt-1 text-sm text-slate-600 text-center">
          for <span className="font-medium">{email}</span>
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-4 p-3.5 bg-red-50/95 border border-red-200/80 text-red-700 text-xs sm:text-sm rounded-xl flex items-start gap-2.5 shadow-sm"
        >
          <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" aria-hidden="true" />
          <span className="leading-snug">{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6" noValidate>
        {/* New Password */}
        <div className="space-y-1.5">
          <label htmlFor="rp-new" className="block text-sm sm:text-base font-bold text-slate-800">New Password</label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 sm:pl-4 flex items-center pointer-events-none">
              <KeyRound className="w-5 h-5 sm:w-[22px] sm:h-[22px] text-slate-500" aria-hidden="true" />
            </div>
            <input
              id="rp-new"
              type={showNew ? 'text' : 'password'}
              autoComplete="new-password"
              required
              autoFocus
              placeholder="Enter new password"
              value={newPw}
              onChange={e => setNewPw(e.target.value)}
              className="w-full h-12 sm:h-14 pl-11 sm:pl-12 pr-11 sm:pr-12 bg-white/95 text-slate-900 placeholder:text-slate-400 text-sm sm:text-base rounded-[14px] border border-slate-200/80 shadow-sm focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] focus:border-transparent transition-all"
            />
            <button
              type="button"
              onClick={() => setShowNew(v => !v)}
              aria-label={showNew ? 'Hide password' : 'Show password'}
              className="absolute inset-y-0 right-0 pr-3.5 sm:pr-4 flex items-center text-slate-400 hover:text-slate-600 focus:outline-none transition-colors"
            >
              {showNew ? <EyeOff className="w-5 h-5 sm:w-[22px] sm:h-[22px]" /> : <Eye className="w-5 h-5 sm:w-[22px] sm:h-[22px]" />}
            </button>
          </div>
        </div>

        {/* Strength meter + rules */}
        {newPw && (
          <div className="space-y-2.5">
            <StrengthMeter password={newPw} />
            <ul className="grid grid-cols-1 gap-y-1 text-xs sm:text-sm">
              {RULES.map(rule => {
                const ok = rule.test(newPw);
                return (
                  <li key={rule.label} className={`flex items-center gap-1.5 ${ok ? 'text-green-700' : 'text-slate-500'}`}>
                    {ok
                      ? <CheckCircle2 className="w-3.5 h-3.5 text-green-600 flex-shrink-0" />
                      : <XCircle      className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                    }
                    {rule.label}
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {/* Confirm Password */}
        <div className="space-y-1.5">
          <label htmlFor="rp-confirm" className="block text-sm sm:text-base font-bold text-slate-800">Confirm New Password</label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 sm:pl-4 flex items-center pointer-events-none">
              <KeyRound className="w-5 h-5 sm:w-[22px] sm:h-[22px] text-slate-500" aria-hidden="true" />
            </div>
            <input
              id="rp-confirm"
              type={showConfirm ? 'text' : 'password'}
              autoComplete="new-password"
              required
              placeholder="Repeat new password"
              value={confirmPw}
              onChange={e => setConfirmPw(e.target.value)}
              className={`w-full h-12 sm:h-14 pl-11 sm:pl-12 pr-11 sm:pr-12 bg-white/95 text-slate-900 placeholder:text-slate-400 text-sm sm:text-base rounded-[14px] border shadow-sm focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] focus:border-transparent transition-all ${
                confirmPw && !confirmOk ? 'border-red-300' : 'border-slate-200/80'
              }`}
            />
            <button
              type="button"
              onClick={() => setShowConfirm(v => !v)}
              aria-label={showConfirm ? 'Hide password' : 'Show password'}
              className="absolute inset-y-0 right-0 pr-3.5 sm:pr-4 flex items-center text-slate-400 hover:text-slate-600 focus:outline-none transition-colors"
            >
              {showConfirm ? <EyeOff className="w-5 h-5 sm:w-[22px] sm:h-[22px]" /> : <Eye className="w-5 h-5 sm:w-[22px] sm:h-[22px]" />}
            </button>
          </div>
          {confirmPw && !confirmOk && (
            <p className="text-xs sm:text-sm text-red-600">Passwords do not match.</p>
          )}
        </div>

        {/* Submit */}
        <button
          type="submit"
          disabled={isLoading || !canSubmit}
          className="w-full h-12 sm:h-14 rounded-full text-white font-bold text-base sm:text-lg flex items-center justify-center gap-2.5 shadow-lg shadow-[#8B0A2B]/25 hover:shadow-xl hover:shadow-[#8B0A2B]/35 active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed transition-all focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#8B0A2B]"
          style={{ background: 'linear-gradient(135deg, #8B0A2B 0%, #A50D32 100%)' }}
        >
          {isLoading
            ? <><Loader2 className="w-5 h-5 sm:w-6 sm:h-6 animate-spin" /><span>Resetting…</span></>
            : <span>Reset Password</span>
          }
        </button>

        <Link
          to="/login"
          className="flex items-center justify-center gap-1.5 w-full text-sm sm:text-base font-medium text-slate-600 hover:text-slate-900 hover:underline focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] rounded py-1 transition-colors"
        >
          <ArrowLeft className="w-4 h-4 sm:w-5 sm:h-5" />Back to Sign In
        </Link>
      </form>
    </Card>
  );
}

export default ResetPasswordPage;
