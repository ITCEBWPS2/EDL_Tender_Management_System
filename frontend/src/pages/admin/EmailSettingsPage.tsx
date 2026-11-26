import React, { useEffect, useState } from 'react';
import {
  Mail,
  CheckCircle,
  AlertTriangle,
  Send,
  RefreshCw,
  Server,
  ShieldCheck,
  Key,
  Save,
  Lock,
  Globe,
  Radio,
  Eye,
  EyeOff,
  AlertCircle,
  FileText,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { apiFetch } from '../../utils/api';
import { useAuth } from '../../context/AuthContext';

interface SmtpStatus {
  configured: boolean;
  ready: boolean;
  message: string;
  shortError?: string | null;
  fullError?: string | null;
  errorType?: string;
  host: string;
  port: string;
  user: string;
  mailMode?: 'live' | 'redirect' | 'disabled';
  source?: string;
}

export function EmailSettingsPage() {
  const { user: currentUser } = useAuth();
  const isSuperAdmin = currentUser?.role === 'super_admin';

  const [status, setStatus] = useState<SmtpStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isVerifying, setIsVerifying] = useState(false);
  const [showFullError, setShowFullError] = useState(false);

  // Settings form state
  const [connectionMode, setConnectionMode] = useState<'authenticated' | 'relay'>('authenticated');
  const [host, setHost] = useState('');
  const [port, setPort] = useState('587');
  const [portPreset, setPortPreset] = useState<'587' | '465' | '25' | '2525' | 'custom'>('587');
  const [security, setSecurity] = useState<'none' | 'starttls' | 'ssl_tls'>('starttls');
  const [rejectUnauthorized, setRejectUnauthorized] = useState(true);
  const [smtpUser, setSmtpUser] = useState('');
  const [smtpPass, setSmtpPass] = useState('');
  const [hasSavedPassword, setHasSavedPassword] = useState(false);
  const [isEditingPassword, setIsEditingPassword] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [senderName, setSenderName] = useState('EDL Tender Management');
  const [senderEmail, setSenderEmail] = useState('');
  const [allowedDomain, setAllowedDomain] = useState('edl.lk');
  const [enforceDomain, setEnforceDomain] = useState(true);

  const [mailMode, setMailMode] = useState<'live' | 'redirect' | 'disabled'>('redirect');
  const [redirectTo, setRedirectTo] = useState('test@edl.lk');

  const [configSource, setConfigSource] = useState<string>('env');
  const [isSavingConfig, setIsSavingConfig] = useState(false);
  const [saveMessage, setSaveMessage] = useState<{ success: boolean; text: string } | null>(null);

  // Test email state
  const [testEmail, setTestEmail] = useState('');
  const [isBecPreview, setIsBecPreview] = useState(false);
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string; details?: string } | null>(null);

  // Inline validation errors
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const fetchStatusAndSettings = async () => {
    setIsVerifying(true);
    try {
      const [statusRes, settingsRes] = await Promise.all([
        apiFetch('/api/admin/email/status'),
        isSuperAdmin ? apiFetch('/api/admin/email/settings') : Promise.resolve(null)
      ]);

      if (statusRes.ok) {
        const statusData: SmtpStatus = await statusRes.json();
        setStatus(statusData);
      }

      if (settingsRes && settingsRes.ok) {
        const s = await settingsRes.json();
        setConnectionMode(s.connectionMode || 'authenticated');
        setHost(s.host || '');
        const loadedPort = String(s.port || '587');
        setPort(loadedPort);
        if (['587', '465', '25', '2525'].includes(loadedPort)) {
          setPortPreset(loadedPort as any);
        } else {
          setPortPreset('custom');
        }
        setSecurity(s.security || (loadedPort === '465' ? 'ssl_tls' : (loadedPort === '25' ? 'none' : 'starttls')));
        setRejectUnauthorized(s.rejectUnauthorized !== undefined ? s.rejectUnauthorized : true);
        setSmtpUser(s.user || '');
        setHasSavedPassword(Boolean(s.hasSavedPassword));
        setIsEditingPassword(!s.hasSavedPassword);
        setSenderName(s.senderName || 'EDL Tender Management');
        setSenderEmail(s.senderEmail || '');
        setAllowedDomain(s.allowedDomain || 'edl.lk');
        setEnforceDomain(s.enforceDomain !== undefined ? s.enforceDomain : true);
        setMailMode(s.mailMode || 'redirect');
        setRedirectTo(s.redirectTo || 'test@edl.lk');
        setConfigSource(s.source || 'database');
      }
    } catch (err) {
      console.error('Failed to fetch email settings:', err);
    } finally {
      setIsLoading(false);
      setIsVerifying(false);
    }
  };

  useEffect(() => {
    fetchStatusAndSettings();
  }, [isSuperAdmin]);

  const validateForm = () => {
    const errs: Record<string, string> = {};
    if (!host.trim()) errs.host = 'SMTP Host is required (e.g. mail.edl.lk)';

    const cleanPort = parseInt(port.trim(), 10);
    if (!port.trim() || isNaN(cleanPort) || cleanPort < 1 || cleanPort > 65535) {
      errs.port = 'Port must be a valid integer between 1 and 65535';
    }

    const cleanDomain = allowedDomain.trim().toLowerCase().replace(/^@/, '');
    if (!cleanDomain) errs.allowedDomain = 'Allowed email domain is required (e.g. edl.lk)';

    if (!senderEmail.trim()) {
      errs.senderEmail = 'System Sender Email is required';
    } else {
      const domainPattern = new RegExp(`^[a-z0-9]+(?:[.-][a-z0-9]+)*@${cleanDomain.replace('.', '\\.')}$`, 'i');
      if (!domainPattern.test(senderEmail.trim())) {
        errs.senderEmail = `Must be an official @${cleanDomain} address (e.g. firstname.secondname@${cleanDomain} or tender.system@${cleanDomain})`;
      }
    }

    if (connectionMode === 'authenticated') {
      if (!smtpUser.trim()) errs.smtpUser = 'SMTP Username is required in Authenticated mode';
      if (!hasSavedPassword && !smtpPass.trim()) {
        errs.smtpPass = 'SMTP Password is required';
      }
    }

    if (mailMode === 'redirect' && !redirectTo.trim()) {
      errs.redirectTo = 'Redirect email address is required in Redirect mode';
    }

    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsSavingConfig(true);
    setSaveMessage(null);
    try {
      const payload: any = {
        connectionMode,
        host: host.trim(),
        port: port.trim(),
        security,
        rejectUnauthorized,
        senderName: senderName.trim(),
        senderEmail: senderEmail.trim().toLowerCase(),
        allowedDomain: allowedDomain.trim().toLowerCase().replace(/^@/, ''),
        enforceDomain,
        mailMode,
        redirectTo: redirectTo.trim()
      };

      if (connectionMode === 'authenticated') {
        payload.user = smtpUser.trim();
        if (isEditingPassword && smtpPass.trim()) {
          payload.pass = smtpPass.trim();
        }
      }

      const res = await apiFetch('/api/admin/email/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (res.ok) {
        setSaveMessage({
          success: data.ready,
          text: data.message || (data.ready ? 'Settings saved and connection verified successfully!' : 'Settings saved, but connection failed.')
        });
        setSmtpPass('');
        setIsEditingPassword(false);
        fetchStatusAndSettings();
      } else {
        setSaveMessage({ success: false, text: data.message || 'Failed to save settings.' });
      }
    } catch (err: any) {
      setSaveMessage({ success: false, text: err.message || 'Network error saving settings.' });
    } finally {
      setIsSavingConfig(false);
    }
  };

  const handleSendTestEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testEmail.trim()) return;

    setIsSendingTest(true);
    setTestResult(null);
    try {
      const res = await apiFetch('/api/admin/email/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: testEmail.trim(),
          isBecPreview
        })
      });
      const data = await res.json();
      if (res.ok) {
        setTestResult({
          success: true,
          message: data.message || 'Test email dispatched successfully!',
          details: data.redirectedTo ? `Sent to redirect address: ${data.redirectedTo}` : undefined
        });
      } else {
        setTestResult({ success: false, message: data.message || 'Failed to dispatch test email.' });
      }
    } catch (err: any) {
      setTestResult({ success: false, message: err.message || 'Network error.' });
    } finally {
      setIsSendingTest(false);
    }
  };

  if (!isSuperAdmin) {
    return (
      <div className="max-w-4xl mx-auto py-12 px-4 text-center">
        <div className="p-8 bg-white border border-slate-200 rounded-2xl shadow-sm space-y-4">
          <ShieldCheck className="w-12 h-12 text-slate-400 mx-auto" />
          <h2 className="text-xl font-bold text-slate-800">Access Restricted</h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Only Super Administrators can configure EDL Mail &amp; SMTP settings. Contact your system administrator for assistance.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Email &amp; SMTP Settings</h1>
            <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-slate-100 text-slate-700 border border-slate-200">
              Config Source: {configSource === 'database' ? 'Database' : 'Env'}
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Configure EDL mail server, authentication, domain enforcement, and BEC appointment delivery.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchStatusAndSettings}
          disabled={isVerifying}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition shadow-sm self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isVerifying ? 'animate-spin text-[#8B0A2B]' : ''}`} />
          Re-check Connection
        </button>
      </div>

      {/* ── SECTION 1: CONNECTION STATUS CARD ── */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="p-6">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div
                className={`p-3 rounded-xl ${
                  status?.ready
                    ? 'bg-emerald-50 text-emerald-600'
                    : 'bg-rose-50 text-rose-600'
                }`}
              >
                {status?.ready ? <CheckCircle className="w-6 h-6" /> : <AlertTriangle className="w-6 h-6" />}
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  SMTP Connection Status: {status?.ready ? 'Connected' : 'Connection Failed'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Host: {status?.host || 'Not set'} | Port: {status?.port || '587'}
                </p>
              </div>
            </div>

            {/* Mail Mode Badge */}
            <span
              className={`px-3 py-1 text-xs font-bold uppercase tracking-wider rounded-full border ${
                status?.mailMode === 'live'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : status?.mailMode === 'disabled'
                  ? 'bg-slate-100 text-slate-600 border-slate-300'
                  : 'bg-amber-50 text-amber-700 border-amber-200'
              }`}
            >
              Mode: {status?.mailMode || 'redirect'}
            </span>
          </div>

          {/* Status Message or Error */}
          <div className="mt-4 pt-4 border-t border-slate-100">
            {status?.ready ? (
              <div className="text-sm text-emerald-700 flex items-center gap-2 font-medium">
                <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                <span>SMTP connection verified. Ready to deliver appointment notices.</span>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800 flex items-start justify-between">
                  <div>
                    <span className="font-bold block">
                      {status?.shortError || 'SMTP connection verification failed.'}
                    </span>
                    <span className="text-slate-600 mt-0.5 block">
                      Check your SMTP host, port, security mode, and credentials below.
                    </span>
                  </div>
                  {status?.fullError && (
                    <button
                      type="button"
                      onClick={() => setShowFullError(!showFullError)}
                      className="text-[11px] font-semibold text-rose-700 hover:text-rose-900 flex items-center gap-1 shrink-0 ml-2"
                    >
                      {showFullError ? 'Hide technical details' : 'Show full error'}
                      {showFullError ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>
                  )}
                </div>

                {showFullError && status?.fullError && (
                  <pre className="p-3 bg-slate-900 text-slate-200 rounded-lg text-[11px] font-mono overflow-x-auto whitespace-pre-wrap">
                    {status.fullError}
                  </pre>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── SECTION 2: CONFIGURE EMAIL ACCOUNT ── */}
      <form onSubmit={handleSaveConfig} className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 md:p-8 space-y-6">
        <div className="border-b border-slate-100 pb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-slate-100 text-[#8B0A2B] rounded-lg">
              <Server className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">Configure Email Account</h2>
              <p className="text-xs text-slate-500">EDL mail server parameters and system mailbox credentials</p>
            </div>
          </div>
        </div>

        {/* Save message notification */}
        {saveMessage && (
          <div
            className={`p-4 rounded-xl border text-sm flex items-center gap-2.5 ${
              saveMessage.success
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {saveMessage.success ? (
              <CheckCircle className="w-5 h-5 text-emerald-600 flex-shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-rose-600 flex-shrink-0" />
            )}
            <span>{saveMessage.text}</span>
          </div>
        )}

        {/* 1. Connection Mode */}
        <div className="space-y-2">
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
            Connection Mode <span className="text-red-500">*</span>
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label
              className={`p-3.5 rounded-xl border cursor-pointer flex items-start gap-3 transition ${
                connectionMode === 'authenticated'
                  ? 'border-[#8B0A2B] bg-[#FFF6E5]/40 shadow-sm ring-1 ring-[#8B0A2B]'
                  : 'border-slate-200 hover:bg-slate-50'
              }`}
            >
              <input
                type="radio"
                name="connectionMode"
                value="authenticated"
                checked={connectionMode === 'authenticated'}
                onChange={() => setConnectionMode('authenticated')}
                className="mt-1 text-[#8B0A2B] focus:ring-[#8B0A2B]"
              />
              <div>
                <span className="text-sm font-bold text-slate-900 block">Authenticated SMTP</span>
                <span className="text-xs text-slate-500">Requires username and password to authenticate.</span>
              </div>
            </label>

            <label
              className={`p-3.5 rounded-xl border cursor-pointer flex items-start gap-3 transition ${
                connectionMode === 'relay'
                  ? 'border-[#8B0A2B] bg-[#FFF6E5]/40 shadow-sm ring-1 ring-[#8B0A2B]'
                  : 'border-slate-200 hover:bg-slate-50'
              }`}
            >
              <input
                type="radio"
                name="connectionMode"
                value="relay"
                checked={connectionMode === 'relay'}
                onChange={() => setConnectionMode('relay')}
                className="mt-1 text-[#8B0A2B] focus:ring-[#8B0A2B]"
              />
              <div>
                <span className="text-sm font-bold text-slate-900 block">Internal Relay</span>
                <span className="text-xs text-slate-500">No password required. Server IP is whitelisted on EDL relay.</span>
              </div>
            </label>
          </div>
        </div>

        {/* 2. Server Host & Port */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-sm font-medium text-slate-700 mb-1">
              SMTP Host <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={host}
              onChange={(e) => setHost(e.target.value)}
              placeholder="e.g. mail.edl.lk"
              className={`w-full h-10 px-3 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] ${
                formErrors.host ? 'border-red-400 bg-red-50/30' : 'border-slate-300 bg-white'
              }`}
            />
            {formErrors.host && <p className="text-xs text-red-600 mt-1">{formErrors.host}</p>}
            <p className="text-[11px] text-slate-400 mt-1">Host provided by EDL IT (e.g. mail.edl.lk or internal relay IP)</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Port <span className="text-red-500">*</span>
            </label>
            <select
              value={portPreset}
              onChange={(e) => {
                const preset = e.target.value as '587' | '465' | '25' | '2525' | 'custom';
                setPortPreset(preset);
                if (preset === '465') {
                  setPort('465');
                  setSecurity('ssl_tls');
                } else if (preset === '587') {
                  setPort('587');
                  setSecurity('starttls');
                } else if (preset === '2525') {
                  setPort('2525');
                  setSecurity('starttls');
                } else if (preset === '25') {
                  setPort('25');
                  setSecurity('none');
                }
                // If custom, keep existing port or let admin type
              }}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#8B0A2B]"
            >
              <option value="587">587 (Standard / STARTTLS)</option>
              <option value="465">465 (SSL / TLS)</option>
              <option value="2525">2525 (Alternative STARTTLS / Mailtrap)</option>
              <option value="25">25 (Internal relay / Plain)</option>
              <option value="custom">Custom port...</option>
            </select>

            {portPreset === 'custom' && (
              <div className="mt-2">
                <input
                  type="number"
                  min={1}
                  max={65535}
                  value={port}
                  onChange={(e) => {
                    const val = e.target.value;
                    setPort(val);
                    if (val === '465') setSecurity('ssl_tls');
                    else if (val === '587' || val === '2525') setSecurity('starttls');
                  }}
                  placeholder="e.g. 2525"
                  className={`w-full h-9 px-3 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] ${
                    formErrors.port ? 'border-red-400 bg-red-50/30' : 'border-slate-300 bg-white'
                  }`}
                />
              </div>
            )}
            {formErrors.port && <p className="text-xs text-red-600 mt-1">{formErrors.port}</p>}
          </div>
        </div>

        {/* 3. Security & Reject Invalid Certs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Security</label>
            <select
              value={security}
              onChange={(e) => setSecurity(e.target.value as any)}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#8B0A2B]"
            >
              <option value="starttls">STARTTLS</option>
              <option value="ssl_tls">SSL / TLS</option>
              <option value="none">None (Plain text)</option>
            </select>
          </div>

          <div className="flex items-center gap-3 pt-6">
            <input
              type="checkbox"
              id="rejectUnauthorized"
              checked={rejectUnauthorized}
              onChange={(e) => setRejectUnauthorized(e.target.checked)}
              className="w-4 h-4 text-[#8B0A2B] rounded border-slate-300 focus:ring-[#8B0A2B]"
            />
            <label htmlFor="rejectUnauthorized" className="text-xs font-semibold text-slate-700 cursor-pointer">
              Reject invalid certificates (Recommended: ON)
            </label>
          </div>
        </div>

        {/* 4. Authenticated mode Credentials */}
        {connectionMode === 'authenticated' && (
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-4">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-600 block">
              SMTP Credentials (Write-Only)
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  SMTP Username <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={smtpUser}
                  onChange={(e) => setSmtpUser(e.target.value)}
                  placeholder="e.g. tender.system@edl.lk"
                  className={`w-full h-10 px-3 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] ${
                    formErrors.smtpUser ? 'border-red-400 bg-red-50/30' : 'border-slate-300 bg-white'
                  }`}
                />
                {formErrors.smtpUser && <p className="text-xs text-red-600 mt-1">{formErrors.smtpUser}</p>}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-sm font-medium text-slate-700">
                    SMTP Password <span className="text-red-500">*</span>
                  </label>
                  {hasSavedPassword && !isEditingPassword && (
                    <button
                      type="button"
                      onClick={() => setIsEditingPassword(true)}
                      className="text-xs text-[#8B0A2B] hover:underline font-semibold"
                    >
                      Change password
                    </button>
                  )}
                </div>

                {hasSavedPassword && !isEditingPassword ? (
                  <div className="flex items-center gap-2 h-10 px-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-xs font-semibold">
                    <Lock className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Password saved &amp; encrypted at rest</span>
                  </div>
                ) : (
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={smtpPass}
                      onChange={(e) => setSmtpPass(e.target.value)}
                      placeholder={hasSavedPassword ? 'Enter new password to overwrite' : 'Enter SMTP password'}
                      className={`w-full h-10 pl-3 pr-10 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] ${
                        formErrors.smtpPass ? 'border-red-400 bg-red-50/30' : 'border-slate-300 bg-white'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                )}
                {formErrors.smtpPass && <p className="text-xs text-red-600 mt-1">{formErrors.smtpPass}</p>}
              </div>
            </div>
          </div>
        )}

        {/* 5. System Sender & Allowed Domain */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Sender Display Name
            </label>
            <input
              type="text"
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              placeholder="e.g. EDL Tender Management"
              className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#8B0A2B]"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              System Sender Email <span className="text-red-500">*</span>
            </label>
            <input
              type="email"
              value={senderEmail}
              onChange={(e) => setSenderEmail(e.target.value)}
              placeholder="e.g. tender.system@edl.lk"
              className={`w-full h-10 px-3 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] ${
                formErrors.senderEmail ? 'border-red-400 bg-red-50/30' : 'border-slate-300 bg-white'
              }`}
            />
            {formErrors.senderEmail ? (
              <p className="text-xs text-red-600 mt-1">{formErrors.senderEmail}</p>
            ) : (
              <p className="text-[11px] text-slate-400 mt-1">
                Official EDL email format: firstname.secondname@edl.lk
              </p>
            )}
          </div>
        </div>

        {/* 6. Allowed Domain & Enforcement */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Allowed Email Domain <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-3 top-2.5 text-slate-400 text-sm">@</span>
              <input
                type="text"
                value={allowedDomain}
                onChange={(e) => setAllowedDomain(e.target.value.replace(/^@/, ''))}
                placeholder="edl.lk"
                className="w-full h-10 pl-7 pr-3 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#8B0A2B]"
              />
            </div>
            {formErrors.allowedDomain && <p className="text-xs text-red-600 mt-1">{formErrors.allowedDomain}</p>}
          </div>

          <div className="flex items-center gap-3 pt-6">
            <input
              type="checkbox"
              id="enforceDomain"
              checked={enforceDomain}
              onChange={(e) => setEnforceDomain(e.target.checked)}
              className="w-4 h-4 text-[#8B0A2B] rounded border-slate-300 focus:ring-[#8B0A2B]"
            />
            <label htmlFor="enforceDomain" className="text-xs font-semibold text-slate-700 cursor-pointer">
              Enforce domain for staff and recipients
            </label>
          </div>
        </div>

        {/* ── SECTION 3: MAIL MODE (Safety Switch) ── */}
        <div className="border-t border-slate-100 pt-6 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Mail Mode Safety Switch</h3>
              <p className="text-xs text-slate-500">Prevent accidental external email dispatch during development or testing</p>
            </div>
            {mailMode !== 'live' && (
              <span className="px-2.5 py-0.5 text-[11px] font-bold rounded bg-amber-50 text-amber-700 border border-amber-200">
                Warning: Not Live
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label
              className={`p-3 rounded-lg border cursor-pointer flex items-center gap-2.5 text-xs font-bold transition ${
                mailMode === 'redirect' ? 'border-[#8B0A2B] bg-[#FFF6E5] text-[#8B0A2B]' : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <input
                type="radio"
                name="mailMode"
                value="redirect"
                checked={mailMode === 'redirect'}
                onChange={() => setMailMode('redirect')}
                className="text-[#8B0A2B]"
              />
              <span>Redirect (Default / Safe)</span>
            </label>

            <label
              className={`p-3 rounded-lg border cursor-pointer flex items-center gap-2.5 text-xs font-bold transition ${
                mailMode === 'live' ? 'border-emerald-600 bg-emerald-50 text-emerald-800' : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <input
                type="radio"
                name="mailMode"
                value="live"
                checked={mailMode === 'live'}
                onChange={() => setMailMode('live')}
                className="text-emerald-600"
              />
              <span>Live (Real Recipients)</span>
            </label>

            <label
              className={`p-3 rounded-lg border cursor-pointer flex items-center gap-2.5 text-xs font-bold transition ${
                mailMode === 'disabled' ? 'border-rose-600 bg-rose-50 text-rose-800' : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <input
                type="radio"
                name="mailMode"
                value="disabled"
                checked={mailMode === 'disabled'}
                onChange={() => setMailMode('disabled')}
                className="text-rose-600"
              />
              <span>Disabled (No Sending)</span>
            </label>
          </div>

          {mailMode === 'redirect' && (
            <div className="pt-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Redirect Destination Address <span className="text-red-500">*</span>
              </label>
              <input
                type="email"
                value={redirectTo}
                onChange={(e) => setRedirectTo(e.target.value)}
                placeholder="test@edl.lk"
                className={`w-full h-9 px-3 rounded-lg border text-xs focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] ${
                  formErrors.redirectTo ? 'border-red-400 bg-red-50/30' : 'border-slate-300 bg-white'
                }`}
              />
              {formErrors.redirectTo && <p className="text-xs text-red-600 mt-1">{formErrors.redirectTo}</p>}
              <p className="text-[11px] text-slate-400 mt-1">
                All outgoing appointment emails will be redirected here. Intended recipients will be displayed in the email banner.
              </p>
            </div>
          )}
        </div>

        {/* Submit Button */}
        <div className="flex items-center justify-end pt-4 border-t border-slate-100">
          <Button
            type="submit"
            disabled={isSavingConfig}
            className="bg-gradient-to-r from-[#8B0A2B] to-[#A50D32] hover:from-[#A50D32] hover:to-[#B8143C] text-white"
          >
            {isSavingConfig ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2" />
                Saving &amp; Verifying...
              </>
            ) : (
              <>
                <Save className="w-4 h-4 mr-2" />
                Save &amp; Connect Email
              </>
            )}
          </Button>
        </div>
      </form>

      {/* ── SECTION 4: SEND TEST EMAIL ── */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 md:p-8 space-y-4">
        <div className="flex items-center gap-2.5 pb-2 border-b border-slate-100">
          <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
            <Send className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Send Test Email</h2>
            <p className="text-xs text-slate-500">Verify end-to-end delivery with a simple check or real BEC preview</p>
          </div>
        </div>

        <form onSubmit={handleSendTestEmail} className="space-y-4 pt-2">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Recipient Email Address
              </label>
              <input
                type="email"
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
                placeholder="e.g. nimal.perera@edl.lk"
                required
                className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#8B0A2B]"
              />
            </div>

            <Button
              type="submit"
              disabled={isSendingTest || !testEmail.trim()}
              className="h-10 bg-slate-900 hover:bg-slate-800 text-white"
            >
              {isSendingTest ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2" />
                  Sending...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4 mr-2" />
                  Send Test Email
                </>
              )}
            </Button>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="isBecPreview"
              checked={isBecPreview}
              onChange={(e) => setIsBecPreview(e.target.checked)}
              className="w-4 h-4 text-[#8B0A2B] rounded border-slate-300 focus:ring-[#8B0A2B]"
            />
            <label htmlFor="isBecPreview" className="text-xs font-medium text-slate-700 cursor-pointer">
              Preview BEC Appointment Email (sends full sample BEC template flagged [TEST PREVIEW])
            </label>
          </div>
        </form>

        {testResult && (
          <div
            className={`p-4 rounded-xl border text-sm mt-3 ${
              testResult.success
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            <div className="flex items-center gap-2 font-medium">
              {testResult.success ? (
                <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
              )}
              <span>{testResult.message}</span>
            </div>
            {testResult.details && (
              <p className="text-xs text-emerald-600 mt-1 pl-6">{testResult.details}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
