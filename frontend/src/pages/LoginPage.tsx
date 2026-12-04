import { APP_VERSION_LABEL } from '../config/appVersion';
import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Lock, Mail, Eye, EyeOff, ArrowRight, Shield, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { apiFetch } from '../utils/api';
import { APP_BACKGROUND_STYLE } from '../config/background';
import { useAuth } from '../context/AuthContext';
import { AuthCardHeader } from '../components/auth/AuthCardHeader';

// Login page without Remember Me; includes Update Password and Forgot Password links.
export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, getRoleHomeRoute } = useAuth();

  const successMessage = (location.state as any)?.message;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const currentYear = new Date().getFullYear();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    try {
      const res = await apiFetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ message: 'Invalid credentials' }));
        setError(err.message || 'Invalid credentials');
        return;
      }
      const data = await res.json();
      const { token, user } = data;
      if (token && user) {
        login(token, user);
        navigate(getRoleHomeRoute(user.role));
        return;
      }
      setError('Login failed. Please try again.');
    } catch (err: any) {
      if (err instanceof TypeError || err?.message === 'Failed to fetch') {
        setError('Cannot connect to server. Please make sure the backend is running and try again.');
      } else {
        setError(err?.message || 'Login failed. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div style={APP_BACKGROUND_STYLE} className="min-h-[100dvh] relative flex flex-col justify-between p-3 sm:p-5 overflow-x-hidden">
      {/* Top spacer */}
      <div className="w-full h-1 sm:h-2" />

      {/* Centered card area */}
      <div className="flex-1 flex items-center justify-center py-2 sm:py-3 z-10">
        <div className="w-[90%] sm:w-[470px] edl-glass-card !rounded-[32px] px-6 sm:px-10 pt-9 pb-8 shadow-2xl animate-in fade-in zoom-in-95 duration-300">
          <AuthCardHeader />
          <form onSubmit={handleLogin} className="space-y-5" noValidate>
            {successMessage && !error && (
              <div role="status" className="p-2.5 bg-green-50/95 border border-green-200/80 text-green-800 text-xs rounded-xl flex items-start gap-2 shadow-sm animate-in fade-in duration-200">
                <CheckCircle2 className="w-4 h-4 text-green-600 flex-shrink-0 mt-0.5" aria-hidden="true" />
                <span className="leading-snug">{successMessage}</span>
              </div>
            )}
            {error && (
              <div role="alert" className="p-2.5 bg-red-50/95 border border-red-200/80 text-red-700 text-xs rounded-xl flex items-start gap-2 shadow-sm animate-in fade-in duration-200">
                <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" aria-hidden="true" />
                <span className="leading-snug">{error}</span>
              </div>
            )}
            {/* Email */}
            <div className="space-y-2">
              <label htmlFor="login-email" className="block text-sm font-bold text-slate-800">Email Address</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                  <Mail className="w-4 h-4 text-slate-500" aria-hidden="true" />
                </div>
                <input
                  id="login-email"
                  type="email"
                  name="email"
                  autoComplete="email"
                  autoFocus
                  required
                  placeholder="Enter your email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  className="w-full h-12 pl-10 pr-3.5 bg-white/95 text-slate-900 placeholder:text-slate-400 text-sm rounded-xl border border-slate-200/80 shadow-sm focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] focus:border-transparent transition-all"
                />
              </div>
            </div>
            {/* Password */}
            <div className="space-y-2">
              <label htmlFor="login-password" className="block text-sm font-bold text-slate-800">Password</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                  <Lock className="w-4 h-4 text-slate-500" aria-hidden="true" />
                </div>
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  autoComplete="current-password"
                  required
                  placeholder="Enter your password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  className="w-full h-12 pl-10 pr-11 bg-white/95 text-slate-900 placeholder:text-slate-400 text-sm rounded-xl border border-slate-200/80 shadow-sm focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] focus:border-transparent transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(v => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] rounded-r-xl transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4 text-slate-500" aria-hidden="true" /> : <Eye className="w-4 h-4 text-slate-500" aria-hidden="true" />}
                </button>
              </div>
            </div>
            {/* Links row */}
            <div className="flex items-center justify-between text-sm pt-0 mb-5">
              <Link to="/update-password" className="text-slate-700 font-medium hover:text-[#8B0A2B] hover:underline focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] rounded px-1 transition-colors">Update Password</Link>
              <Link to="/forgot-password" className="text-slate-700 font-medium hover:text-[#8B0A2B] hover:underline focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] rounded px-1 transition-colors">Forgot Password</Link>
            </div>
            {/* Sign In button */}
            <button type="submit" disabled={isLoading} className="w-full h-[52px] rounded-full text-white font-bold text-sm sm:text-base flex items-center justify-center gap-2 shadow-lg shadow-[#8B0A2B]/25 hover:shadow-xl hover:shadow-[#8B0A2B]/35 active:scale-[0.99] disabled:opacity-70 disabled:cursor-not-allowed transition-all focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#8B0A2B]" style={{ background: 'linear-gradient(135deg, #8B0A2B 0%, #A50D32 100%)' }}>
              {isLoading ? (<><Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" /><span>Signing In…</span></>) : (<><ArrowRight className="w-5 h-5" aria-hidden="true" /><span>Sign In</span></>)}
            </button>
          </form>
          <div className="mt-[18px] pb-1 flex items-center justify-center gap-1.5 text-xs text-slate-500 font-medium">
            <Shield className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            <span>Secure &amp; Trusted System</span>
          </div>
        </div>
      </div>
      <footer className="w-full text-center py-2 sm:py-3 z-10">
        <p className="text-[11px] sm:text-xs text-white font-medium tracking-wide drop-shadow" style={{ textShadow: '0 2px 6px rgba(0,0,0,0.65)' }}>&copy; {currentYear} Electricity Distribution Lanka (Pvt) Ltd. All rights reserved. &nbsp;|&nbsp; {APP_VERSION_LABEL}</p>
      </footer>
    </div>
  );
}

export default LoginPage;