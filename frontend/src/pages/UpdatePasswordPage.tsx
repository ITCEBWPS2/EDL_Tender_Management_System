import { APP_VERSION_LABEL } from '../config/appVersion';
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { APP_BACKGROUND_STYLE } from '../config/background';
import { AuthCardHeader } from '../components/auth/AuthCardHeader';
import { apiFetch } from '../utils/api';

// Password must be at least 8 chars, uppercase, lowercase, number, special char
const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^a-zA-Z\d]).{8,}$/;

export function UpdatePasswordPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    current?: string;
    password?: string;
    confirm?: string;
  }>({});
  const currentYear = new Date().getFullYear();

  // Password rule tracking
  const rules = {
    length: newPassword.length >= 8,
    uppercase: /[A-Z]/.test(newPassword),
    lowercase: /[a-z]/.test(newPassword),
    number: /\d/.test(newPassword),
    special: /[^a-zA-Z\d]/.test(newPassword),
  };

  const strengthScore = [
    rules.length,
    rules.uppercase,
    rules.lowercase,
    rules.number,
    rules.special,
  ].filter(Boolean).length;

  const getStrengthLabel = () => {
    if (newPassword.length === 0) return { label: '', color: 'bg-slate-200', text: '' };
    if (strengthScore <= 2) return { label: 'Weak', color: 'bg-red-500', text: 'text-red-500' };
    if (strengthScore === 3 || strengthScore === 4)
      return { label: 'Medium', color: 'bg-amber-500', text: 'text-amber-500' };
    return { label: 'Strong', color: 'bg-green-500', text: 'text-green-600' };
  };

  const strength = getStrengthLabel();

  const validate = () => {
    const errs: typeof fieldErrors = {};
    if (!email.trim()) {
      errs.email = 'Please enter your email address.';
    } else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      errs.email = 'Enter a valid email address.';
    }
    if (!currentPassword) {
      errs.current = 'Please enter your current password.';
    }
    if (!newPassword) {
      errs.password = 'Please choose a new password.';
    } else if (!PASSWORD_REGEX.test(newPassword)) {
      errs.password =
        'Password must be at least 8 characters, include uppercase, lowercase, number and special character.';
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
      const res = await apiFetch('/api/auth/update-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.message || 'Failed to update password.');
        return;
      }
      setSent(true);
      setTimeout(() => {
        navigate('/login', {
          state: { message: 'Password updated. Sign in with your new password.' },
        });
      }, 1500);
    } catch (err: any) {
      if (err instanceof TypeError || err?.message === 'Failed to fetch') {
        setError('Cannot connect to server. Please make sure the backend is running and try again.');
      } else {
        setError(err?.response?.data?.message || err?.message || 'Something went wrong.');
      }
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
            <h2 className="text-base sm:text-lg font-bold text-[#1a1a1a]">Update Password</h2>
            <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">
              Enter your email and current password, then choose a new password.
            </p>
          </div>
          {error && (
            <div role="alert" className="mb-2.5 p-2 bg-red-50/95 border border-red-200/80 text-red-700 text-xs rounded-xl flex items-start gap-2 shadow-sm animate-in fade-in duration-200">
              <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" aria-hidden="true" />
              <span className="leading-snug">{error}</span>
            </div>
          )}
          {sent ? (
            <div className="space-y-4 text-center">
              <div className="p-3 bg-green-50/95 border border-green-200/80 rounded-xl flex items-start gap-2.5 shadow-sm">
                <CheckCircle2 className="w-4 h-4 text-green-600 flex-shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-xs sm:text-sm font-semibold text-green-800">Password updated successfully!</p>
                  <p className="text-xs text-green-700 mt-0.5">Redirecting to sign‑in…</p>
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-2.5" noValidate>
              {/* Email */}
              <div className="space-y-0.5">
                <label htmlFor="up-email" className="block text-xs font-bold text-slate-800">
                  Email Address
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Mail className="w-4 h-4 text-slate-500" aria-hidden="true" />
                  </div>
                  <input
                    id="up-email"
                    type="email"
                    autoComplete="email"
                    required
                    placeholder="Enter your email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    className="w-full h-[38px] sm:h-10 pl-9 pr-3 bg-white/95 text-slate-900 placeholder:text-slate-400 text-[13px] rounded-xl border border-slate-200/80 shadow-sm focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] focus:border-transparent transition-all"
                  />
                </div>
                {fieldErrors.email && <p className="mt-0.5 text-xs text-red-600">{fieldErrors.email}</p>}
              </div>

              {/* Current Password */}
              <div className="space-y-0.5">
                <label htmlFor="up-current" className="block text-xs font-bold text-slate-800">
                  Current Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Lock className="w-4 h-4 text-slate-500" aria-hidden="true" />
                  </div>
                  <input
                    id="up-current"
                    type={showCurrent ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    placeholder="Enter current password"
                    value={currentPassword}
                    onChange={e => setCurrentPassword(e.target.value)}
                    className="w-full h-[38px] sm:h-10 pl-9 pr-10 bg-white/95 text-slate-900 placeholder:text-slate-400 text-[13px] rounded-xl border border-slate-200/80 shadow-sm focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] focus:border-transparent transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrent(v => !v)}
                    aria-label={showCurrent ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] rounded-r-xl transition-colors"
                  >
                    {showCurrent ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
                  </button>
                </div>
                {fieldErrors.current && <p className="mt-0.5 text-xs text-red-600">{fieldErrors.current}</p>}
              </div>

              {/* New Password */}
              <div className="space-y-0.5">
                <label htmlFor="up-new" className="block text-xs font-bold text-slate-800">
                  New Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Lock className="w-4 h-4 text-slate-500" aria-hidden="true" />
                  </div>
                  <input
                    id="up-new"
                    type={showNew ? 'text' : 'password'}
                    required
                    placeholder="Choose a new password"
                    value={newPassword}
                    onChange={e => setNewPassword(e.target.value)}
                    className="w-full h-[38px] sm:h-10 pl-9 pr-10 bg-white/95 text-slate-900 placeholder:text-slate-400 text-[13px] rounded-xl border border-slate-200/80 shadow-sm focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] focus:border-transparent transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew(v => !v)}
                    aria-label={showNew ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] rounded-r-xl transition-colors"
                  >
                    {showNew ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
                  </button>
                </div>
                {fieldErrors.password && <p className="mt-0.5 text-xs text-red-600">{fieldErrors.password}</p>}

                {/* Strength meter */}
                {newPassword.length > 0 && (
                  <div className="pt-0.5 space-y-0.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-500">Strength:</span>
                      <span className={`font-semibold ${strength.text}`}>{strength.label}</span>
                    </div>
                    <div className="w-full bg-slate-200/70 h-1.5 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${strength.color}`}
                        style={{ width: `${(strengthScore / 5) * 100}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Confirm New Password */}
              <div className="space-y-0.5">
                <label htmlFor="up-confirm" className="block text-xs font-bold text-slate-800">
                  Confirm New Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Lock className="w-4 h-4 text-slate-500" aria-hidden="true" />
                  </div>
                  <input
                    id="up-confirm"
                    type={showConfirm ? 'text' : 'password'}
                    required
                    placeholder="Re‑enter new password"
                    value={confirmPassword}
                    onChange={e => setConfirmPassword(e.target.value)}
                    className="w-full h-[38px] sm:h-10 pl-9 pr-10 bg-white/95 text-slate-900 placeholder:text-slate-400 text-[13px] rounded-xl border border-slate-200/80 shadow-sm focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] focus:border-transparent transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm(v => !v)}
                    aria-label={showConfirm ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] rounded-r-xl transition-colors"
                  >
                    {showConfirm ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
                  </button>
                </div>
                {fieldErrors.confirm && <p className="mt-0.5 text-xs text-red-600">{fieldErrors.confirm}</p>}
              </div>

              {/* Submit */}
              <button
                type="submit"
                disabled={isLoading}
                className="w-full h-[38px] sm:h-10 rounded-full text-white font-bold text-[13px] sm:text-sm flex items-center justify-center gap-2 shadow-lg hover:shadow-xl active:scale-[0.99] disabled:opacity-70 disabled:cursor-not-allowed transition-all focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#8B0A2B]"
                style={{ background: 'linear-gradient(135deg, #8B0A2B 0%, #A50D32 100%)' }}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Updating…</span>
                  </>
                ) : (
                  <span>Update Password</span>
                )}
              </button>

              {/* Back link */}
              <div className="text-center text-xs pt-1">
                <Link
                  to="/login"
                  className="text-slate-700 font-medium hover:text-[#8B0A2B] hover:underline focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] rounded px-1 transition-colors"
                >
                  Back to Sign In
                </Link>
              </div>
            </form>
          )}
          <div className="mt-4 sm:mt-5 flex items-center justify-center gap-1.5 text-xs text-slate-500 font-medium">
            <span>Secure &amp; Trusted System</span>
          </div>
        </div>
      </div>
      <footer className="w-full text-center py-3">
        <p className="text-xs sm:text-sm text-white font-medium" style={{ textShadow: '0 2px 6px rgba(0,0,0,0.65)' }}>
          © {currentYear} Electricity Distribution Lanka (Pvt) Ltd. All rights reserved. &nbsp;|&nbsp; {APP_VERSION_LABEL}
        </p>
      </footer>
    </div>
  );
}

export default UpdatePasswordPage;
