import { APP_VERSION_LABEL } from '../config/appVersion';
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock, Eye, EyeOff, Loader2, CheckCircle2, AlertCircle, ArrowLeft } from 'lucide-react';
import { APP_BACKGROUND_STYLE } from '../config/background';
import { AuthCardHeader } from '../components/auth/AuthCardHeader';
import { apiFetch } from '../utils/api';

// Password must be at least 8 characters, contain upper, lower, number and special char
const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^a-zA-Z\d]).{8,}$/;

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string; confirm?: string }>({});
  const currentYear = new Date().getFullYear();

  const validate = () => {
    const errs: typeof fieldErrors = {};
    if (!email.trim()) {
      errs.email = 'Please enter your email address.';
    } else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      errs.email = 'Enter a valid email address.';
    }
    if (!newPassword) {
      errs.password = 'Please choose a new password.';
    } else if (!PASSWORD_REGEX.test(newPassword)) {
      errs.password = 'Password must be at least 8 characters, include upper‑case, lower‑case, number and special character.';
    }
    if (confirmPassword !== newPassword) {
      errs.confirm = 'Passwords do not match.';
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!validate()) return;
    setIsLoading(true);
    try {
      const res = await apiFetch('/api/auth/reset-password-direct', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), newPassword, confirmPassword }),
      });
      if (res.status === 429) {
        const data = await res.json().catch(() => ({}));
        setError(data.message || 'Too many requests. Please try again later.');
        return;
      }
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.message || 'Failed to reset password.');
        return;
      }
      setSent(true);
      setTimeout(() => navigate('/login'), 2000);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Something went wrong. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div style={APP_BACKGROUND_STYLE} className="min-h-[100dvh] flex flex-col justify-between p-3 sm:p-5 overflow-x-hidden">
      <div className="w-full h-1 sm:h-2" />

      <div className="flex-1 flex items-center justify-center py-2 sm:py-3 z-10">
        <div className="w-[90%] sm:w-[470px] edl-glass-card !rounded-[32px] px-6 sm:px-10 pt-9 pb-8 shadow-2xl animate-in fade-in zoom-in-95 duration-300">
          <AuthCardHeader />

          <div className="mb-4 text-center">
            <h2 className="text-base sm:text-lg font-bold text-[#1a1a1a]">Forgot Password?</h2>
            <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">
              Enter your registered email and choose a new password.
            </p>
          </div>

          {error && (
            <div role="alert" className="mb-2.5 p-2.5 bg-red-50/95 border border-red-200/80 text-red-700 text-xs rounded-xl flex items-start gap-2 shadow-sm animate-in fade-in duration-200">
              <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" aria-hidden="true" />
              <span className="leading-snug">{error}</span>
            </div>
          )}

          {sent ? (
            <div className="space-y-3 text-center">
              <div className="p-3 bg-green-50/95 border border-green-200/80 rounded-xl flex items-start gap-2 shadow-sm">
                <CheckCircle2 className="w-4 h-4 text-green-600 flex-shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-xs sm:text-sm font-semibold text-green-800">Password reset successful!</p>
                  <p className="text-xs text-green-700 mt-0.5">Redirecting to sign‑in…</p>
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3" noValidate>
              {/* Email */}
              <div className="space-y-1">
                <label htmlFor="fp-email" className="block text-xs font-bold text-slate-800">Email Address</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Mail className="w-4 h-4 text-slate-500" aria-hidden="true" />
                  </div>
                  <input
                    id="fp-email"
                    type="email"
                    autoComplete="email"
                    required
                    placeholder="Enter your registered email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    className="w-full h-[38px] sm:h-10 pl-9 pr-3 bg-white/95 text-slate-900 placeholder:text-slate-400 text-[13px] rounded-xl border border-slate-200/80 shadow-sm focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] focus:border-transparent transition-all"
                  />
                </div>
                {fieldErrors.email && <p className="mt-1 text-xs text-red-600">{fieldErrors.email}</p>}
              </div>

              {/* New Password */}
              <div className="space-y-1">
                <label htmlFor="fp-newpwd" className="block text-xs font-bold text-slate-800">New Password</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Lock className="w-4 h-4 text-slate-500" aria-hidden="true" />
                  </div>
                  <input
                    id="fp-newpwd"
                    type={showPass ? 'text' : 'password'}
                    required
                    placeholder="Choose a new password"
                    value={newPassword}
                    onChange={e => setNewPassword(e.target.value)}
                    className="w-full h-[38px] sm:h-10 pl-9 pr-10 bg-white/95 text-slate-900 placeholder:text-slate-400 text-[13px] rounded-xl border border-slate-200/80 shadow-sm focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] focus:border-transparent transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-500"
                  >
                    {showPass ? <EyeOff className="w-4 h-4 text-slate-500" aria-hidden="true" /> : <Eye className="w-4 h-4 text-slate-500" aria-hidden="true" />}
                  </button>
                </div>
                {fieldErrors.password && <p className="mt-1 text-xs text-red-600">{fieldErrors.password}</p>}
                <p className="mt-0.5 text-[11px] text-slate-500">At least 8 characters, one uppercase, one lowercase, a number and a special symbol.</p>
              </div>

              {/* Confirm Password */}
              <div className="space-y-1">
                <label htmlFor="fp-confirm" className="block text-xs font-bold text-slate-800">Confirm New Password</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Lock className="w-4 h-4 text-slate-500" aria-hidden="true" />
                  </div>
                  <input
                    id="fp-confirm"
                    type={showConfirm ? 'text' : 'password'}
                    required
                    placeholder="Re‑enter new password"
                    value={confirmPassword}
                    onChange={e => setConfirmPassword(e.target.value)}
                    className="w-full h-[38px] sm:h-10 pl-9 pr-10 bg-white/95 text-slate-900 placeholder:text-slate-400 text-[13px] rounded-xl border border-slate-200/80 shadow-sm focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] focus:border-transparent transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm(!showConfirm)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-500"
                  >
                    {showConfirm ? <EyeOff className="w-4 h-4 text-slate-500" aria-hidden="true" /> : <Eye className="w-4 h-4 text-slate-500" aria-hidden="true" />}
                  </button>
                </div>
                {fieldErrors.confirm && <p className="mt-1 text-xs text-red-600">{fieldErrors.confirm}</p>}
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full h-[38px] sm:h-10 rounded-full text-white font-bold text-[13px] sm:text-sm flex items-center justify-center gap-2 shadow-lg hover:shadow-xl active:scale-[0.99] disabled:opacity-70 disabled:cursor-not-allowed transition-all focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#8B0A2B]"
                style={{ background: 'linear-gradient(135deg, #8B0A2B 0%, #A50D32 100%)' }}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Resetting…</span>
                  </>
                ) : (
                  <span>Reset Password</span>
                )}
              </button>

              <Link
                to="/login"
                className="flex items-center justify-center gap-1.5 w-full text-xs font-medium text-slate-600 hover:text-slate-900 hover:underline focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] rounded py-1 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                Back to Sign In
              </Link>
            </form>
          )}
        </div>
      </div>

      <footer className="w-full text-center py-2 sm:py-3 z-10">
        <p className="text-[11px] sm:text-xs text-white font-medium tracking-wide drop-shadow" style={{ textShadow: '0 2px 6px rgba(0,0,0,0.65)' }}>
          &copy; {currentYear} Electricity Distribution Lanka (Pvt) Ltd. All rights reserved. &nbsp;|&nbsp; {APP_VERSION_LABEL}
        </p>
      </footer>
    </div>
  );
}
