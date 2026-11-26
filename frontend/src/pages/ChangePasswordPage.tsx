import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, Eye, EyeOff, CheckCircle2, XCircle, ArrowRight, LogOut, Loader2, Shield } from 'lucide-react';
import { apiFetch } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { APP_BACKGROUND_STYLE } from '../config/background';
import { AuthCardHeader } from '../components/auth/AuthCardHeader';

interface PasswordRules {
  length: boolean;
  uppercase: boolean;
  lowercase: boolean;
  number: boolean;
  special: boolean;
}

export function ChangePasswordPage() {
  const navigate = useNavigate();
  const { user, login, logout, getRoleHomeRoute } = useAuth();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const currentYear = new Date().getFullYear();

  // If user is not forced, this is a voluntary change
  const isForced = user?.mustChangePassword === true;

  // Validation rules
  const rules: PasswordRules = {
    length: newPassword.length >= 8,
    uppercase: /[A-Z]/.test(newPassword),
    lowercase: /[a-z]/.test(newPassword),
    number: /\d/.test(newPassword),
    special: /[^a-zA-Z\d]/.test(newPassword)
  };

  const allRulesPassed = Object.values(rules).every(Boolean);
  const passwordsMatch = newPassword.length > 0 && newPassword === confirmPassword;
  const isFormValid = currentPassword.trim().length > 0 && allRulesPassed && passwordsMatch;

  // Strength score: 0 to 5
  const strengthScore = [
    rules.length,
    rules.uppercase,
    rules.lowercase,
    rules.number,
    rules.special
  ].filter(Boolean).length;

  const getStrengthLabel = () => {
    if (newPassword.length === 0) return { label: '', color: 'bg-slate-200', text: '' };
    if (strengthScore <= 2) return { label: 'Weak', color: 'bg-red-500', text: 'text-red-500' };
    if (strengthScore === 3 || strengthScore === 4) return { label: 'Medium', color: 'bg-amber-500', text: 'text-amber-500' };
    return { label: 'Strong', color: 'bg-green-500', text: 'text-green-600' };
  };

  const strength = getStrengthLabel();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid || isLoading) return;

    setError(null);
    setSuccess(null);
    setIsLoading(true);

    try {
      const res = await apiFetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword })
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || 'Failed to update password');
      }

      setSuccess('Password changed successfully! Redirecting...');

      if (data.token && data.user) {
        login(data.token, data.user);
      }

      setTimeout(() => {
        const dest = user ? getRoleHomeRoute(user.role) : '/login';
        navigate(dest, { replace: true });
      }, 1200);
    } catch (err: any) {
      console.error('Password change error', err);
      setError(err.message || 'Failed to change password. Please check your current password.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div
      style={APP_BACKGROUND_STYLE}
      className="min-h-[100dvh] relative flex flex-col justify-between p-3 sm:p-5 app-background-cover overflow-x-hidden"
    >
      <div className="w-full h-1 sm:h-2" />

      {/* Main Center Area: Corporate Frosted Glass Card */}
      <div className="flex-1 flex items-center justify-center py-2 sm:py-4 z-10">
        <div className="w-[min(100%,26rem)] edl-glass-card px-5 sm:px-7 py-4 sm:py-5 shadow-2xl transition-all animate-in fade-in zoom-in-95 duration-300">
          {/* Header with EDL Logo + Maroon line + Prominent Title */}
          <AuthCardHeader title="Change Password" />

          {isForced && (
            <p className="text-center text-amber-800 bg-amber-50/90 border border-amber-200/80 rounded-xl p-2 text-xs font-medium -mt-1 mb-2.5 shadow-sm">
              Security Notice: Please update your temporary password before continuing.
            </p>
          )}

          <div className="mt-1">
            {error && (
              <div className="p-2.5 mb-2.5 bg-red-50/95 border border-red-200/80 text-red-700 text-xs rounded-xl flex items-start gap-2 shadow-sm">
                <XCircle className="w-4 h-4 mt-0.5 flex-shrink-0 text-red-600" />
                <span className="leading-snug">{error}</span>
              </div>
            )}

            {success && (
              <div className="p-2.5 mb-2.5 bg-green-50/95 border border-green-200/80 text-green-700 text-xs rounded-xl flex items-start gap-2 shadow-sm">
                <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0 text-green-600" />
                <span className="leading-snug">{success}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-2.5">
              {/* Current Password */}
              <div className="space-y-0.5">
                <label
                  htmlFor="change-current-password"
                  className="block text-xs font-bold text-slate-800"
                >
                  Current (Temporary) Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    id="change-current-password"
                    type={showCurrent ? 'text' : 'password'}
                    placeholder="Enter current password"
                    value={currentPassword}
                    onChange={e => setCurrentPassword(e.target.value)}
                    required
                    className="w-full h-[38px] sm:h-10 pl-9 pr-9 bg-white/95 text-slate-900 placeholder:text-slate-400 text-[13px] rounded-xl border border-slate-200/80 shadow-sm focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] focus:border-transparent transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrent(!showCurrent)}
                    aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 focus:outline-none transition-colors"
                  >
                    {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* New Password */}
              <div className="space-y-0.5">
                <label
                  htmlFor="change-new-password"
                  className="block text-xs font-bold text-slate-800"
                >
                  New Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    id="change-new-password"
                    type={showNew ? 'text' : 'password'}
                    placeholder="Enter new password"
                    value={newPassword}
                    onChange={e => setNewPassword(e.target.value)}
                    required
                    className="w-full h-[38px] sm:h-10 pl-9 pr-9 bg-white/95 text-slate-900 placeholder:text-slate-400 text-[13px] rounded-xl border border-slate-200/80 shadow-sm focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] focus:border-transparent transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew(!showNew)}
                    aria-label={showNew ? 'Hide new password' : 'Show new password'}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 focus:outline-none transition-colors"
                  >
                    {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                {/* Strength bar */}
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

              {/* Password Rules Checklist */}
              <div className="bg-white/80 border border-slate-200/70 rounded-xl p-2.5 text-xs space-y-1 shadow-sm">
                <p className="font-semibold text-slate-700 mb-0.5 text-[11px]">Password requirements:</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-[11px]">
                  <div className={`flex items-center gap-1.5 ${rules.length ? 'text-green-600 font-medium' : 'text-slate-500'}`}>
                    {rules.length ? <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" /> : <div className="w-3.5 h-3.5 rounded-full border border-slate-300 flex-shrink-0" />}
                    <span>8+ characters</span>
                  </div>
                  <div className={`flex items-center gap-1.5 ${rules.uppercase ? 'text-green-600 font-medium' : 'text-slate-500'}`}>
                    {rules.uppercase ? <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" /> : <div className="w-3.5 h-3.5 rounded-full border border-slate-300 flex-shrink-0" />}
                    <span>1 uppercase letter</span>
                  </div>
                  <div className={`flex items-center gap-1.5 ${rules.lowercase ? 'text-green-600 font-medium' : 'text-slate-500'}`}>
                    {rules.lowercase ? <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" /> : <div className="w-3.5 h-3.5 rounded-full border border-slate-300 flex-shrink-0" />}
                    <span>1 lowercase letter</span>
                  </div>
                  <div className={`flex items-center gap-1.5 ${rules.number ? 'text-green-600 font-medium' : 'text-slate-500'}`}>
                    {rules.number ? <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" /> : <div className="w-3.5 h-3.5 rounded-full border border-slate-300 flex-shrink-0" />}
                    <span>1 number</span>
                  </div>
                  <div className={`flex items-center gap-1.5 ${rules.special ? 'text-green-600 font-medium' : 'text-slate-500'}`}>
                    {rules.special ? <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" /> : <div className="w-3.5 h-3.5 rounded-full border border-slate-300 flex-shrink-0" />}
                    <span>1 special character</span>
                  </div>
                </div>
              </div>

              {/* Confirm Password */}
              <div className="space-y-0.5">
                <label
                  htmlFor="change-confirm-password"
                  className="block text-xs font-bold text-slate-800"
                >
                  Confirm New Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    id="change-confirm-password"
                    type={showConfirm ? 'text' : 'password'}
                    placeholder="Re-enter new password"
                    value={confirmPassword}
                    onChange={e => setConfirmPassword(e.target.value)}
                    required
                    className="w-full h-[38px] sm:h-10 pl-9 pr-9 bg-white/95 text-slate-900 placeholder:text-slate-400 text-[13px] rounded-xl border border-slate-200/80 shadow-sm focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] focus:border-transparent transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm(!showConfirm)}
                    aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 focus:outline-none transition-colors"
                  >
                    {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {confirmPassword && !passwordsMatch && (
                  <p className="text-xs text-red-500 mt-1">Passwords do not match</p>
                )}
              </div>

              {/* Primary Submit Button: Pill shaped maroon gradient */}
              <button
                type="submit"
                disabled={!isFormValid || isLoading}
                className="w-full h-[38px] sm:h-10 rounded-full text-white font-bold text-[13px] sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#8B0A2B]/25 hover:shadow-xl hover:shadow-[#8B0A2B]/35 active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed transition-all focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#8B0A2B]"
                style={{
                  background: 'linear-gradient(135deg, #8B0A2B 0%, #A50D32 100%)'
                }}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Updating Password...</span>
                  </>
                ) : (
                  <>
                    <span>Change Password</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              <div className="pt-1 text-center">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-[#8B0A2B] font-medium transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Logout and return to sign in</span>
                </button>
              </div>
            </form>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-200/60 flex items-center justify-center gap-1.5 text-xs text-slate-500 font-medium">
            <Shield className="w-3.5 h-3.5 text-slate-400" />
            <span>Secure &amp; Trusted System</span>
          </div>
        </div>
      </div>

      <footer className="w-full text-center py-2 sm:py-3 z-10">
        <p
          className="text-xs sm:text-sm text-white font-medium tracking-wide drop-shadow"
          style={{ textShadow: '0 2px 6px rgba(0,0,0,0.65)' }}
        >
          © {currentYear} Electricity Distribution Lanka (Pvt) Ltd. All rights reserved.
        </p>
      </footer>
    </div>
  );
}

export default ChangePasswordPage;
