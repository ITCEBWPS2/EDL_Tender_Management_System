import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mail, RefreshCw, CheckCircle, AlertTriangle, XCircle, Send, Loader2, ChevronDown, ChevronUp, UserPlus, Edit2 } from 'lucide-react';
import { apiFetch } from '../../utils/api';
import { useCan } from '../../hooks/useCan';
import { useRolePath } from '../../utils/rolePath';

export interface EmailLogItem {
  _id: string;
  type: string;
  recipientName: string;
  recipientEmail: string;
  to?: string;
  cc?: string;
  role: string;
  status: 'sent' | 'failed' | 'skipped' | 'not_sent';
  error?: string;
  messageId?: string;
  sentBy?: string | {
    name?: string;
    email?: string;
    role?: string;
  };
  sentAt: string;
}

interface BecEmailLogCardProps {
  tenderId: string;
  committeeNumber?: string;
  className?: string;
}

/**
 * Extracts a concise, human-friendly summary from raw SMTP / network errors.
 */
function getShortErrorMessage(err?: string): { short: string; full: string } {
  if (!err) return { short: 'Unknown delivery error', full: '' };
  const raw = String(err).trim();
  const lower = raw.toLowerCase();

  if (lower.includes('invalid login') || lower.includes('534-5.7.9') || lower.includes('invalidsecondfactor') || lower.includes('application-specific password')) {
    return {
      short: 'Invalid SMTP login (check username / password / app password)',
      full: raw
    };
  }
  if (lower.includes('535') || lower.includes('bad credentials') || lower.includes('eauth') || lower.includes('authentication failed')) {
    return {
      short: 'SMTP authentication failed (check credentials)',
      full: raw
    };
  }
  if (lower.includes('econnrefused') || lower.includes('connection refused')) {
    return {
      short: 'Cannot connect to SMTP server (connection refused)',
      full: raw
    };
  }
  if (lower.includes('etimedout') || lower.includes('timed out')) {
    return {
      short: 'SMTP connection timed out',
      full: raw
    };
  }
  if (lower.includes('smtp settings missing') || lower.includes('not configured')) {
    return {
      short: 'SMTP not configured in system settings',
      full: raw
    };
  }
  if (lower.includes('no valid email') || lower.includes('no email')) {
    return {
      short: 'No email address registered for this member',
      full: raw
    };
  }
  if (raw.length > 70) {
    return {
      short: `${raw.slice(0, 67)}...`,
      full: raw
    };
  }
  return { short: raw, full: raw };
}

export const BecEmailLogCard: React.FC<BecEmailLogCardProps> = ({
  tenderId,
  committeeNumber,
  className = ''
}) => {
  const [logs, setLogs] = useState<EmailLogItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [resendStatusMessage, setResendStatusMessage] = useState<string | null>(null);
  const [resendAll, setResendAll] = useState(false);
  const [expandedErrors, setExpandedErrors] = useState<Record<string, boolean>>({});

  const canView = useCan('bec_emails', 'view');
  const canSendAdd = useCan('bec_emails', 'add');
  const canSendEdit = useCan('bec_emails', 'edit');
  const canSend = canSendAdd || canSendEdit;
  const navigate = useNavigate();
  const { path } = useRolePath();

  const fetchLogs = useCallback(async () => {
    if (!tenderId) return;
    setIsLoading(true);
    setError(null);
    try {
      const res = await apiFetch(`/api/tenders/${tenderId}/bec-emails`);
      if (res.ok) {
        const data = await res.json();
        setLogs(Array.isArray(data.logs) ? data.logs : []);
      } else {
        const errData = await res.json().catch(() => ({}));
        setError(errData.message || 'Failed to fetch email logs');
      }
    } catch (err: any) {
      console.error('Error fetching BEC email logs:', err);
      setError(err.message || 'Network error fetching BEC email logs');
    } finally {
      setIsLoading(false);
    }
  }, [tenderId]);

  useEffect(() => {
    if (tenderId && canView) {
      fetchLogs();
    }
  }, [tenderId, canView, fetchLogs]);

  const failedCount = logs.filter(l => l.status === 'failed' || l.status === 'not_sent').length;

  const handleResend = async () => {
    setIsSending(true);
    setResendStatusMessage(null);
    try {
      const res = await apiFetch(`/api/tenders/${tenderId}/bec-emails/resend`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resendAll })
      });
      const data = await res.json();
      if (res.ok) {
        const s = data.summary || {};
        setResendStatusMessage(`Emails processed: ${s.sent ?? 0} sent, ${s.failed ?? 0} failed, ${s.skipped ?? 0} skipped.`);
        fetchLogs();
        setTimeout(() => {
          setIsModalOpen(false);
          setResendStatusMessage(null);
        }, 2200);
      } else {
        setResendStatusMessage(data.message || 'Failed to dispatch BEC emails.');
      }
    } catch (err: any) {
      console.error('Resend error:', err);
      setResendStatusMessage(err.message || 'Network error during resend.');
    } finally {
      setIsSending(false);
    }
  };

  const toggleErrorExpand = (logId: string) => {
    setExpandedErrors(prev => ({
      ...prev,
      [logId]: !prev[logId]
    }));
  };

  if (!canView) return null;

  return (
    <div className={`bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-4 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <div className="p-2 bg-[#FFF6E5] text-[#8B0A2B] rounded-lg">
            <Mail className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-800">BEC Appointment Emails</h3>
            <p className="text-xs text-slate-500">
              {committeeNumber ? `Committee ${committeeNumber}` : 'Evaluation Committee notification history'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchLogs}
            disabled={isLoading}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded hover:bg-slate-50 transition"
            title="Refresh logs"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-[#8B0A2B]' : ''}`} />
          </button>

          {canSend && (
            <button
              type="button"
              onClick={() => {
                setResendAll(false);
                setResendStatusMessage(null);
                setIsModalOpen(true);
              }}
              disabled={isSending}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-gradient-to-r from-[#8B0A2B] to-[#A50D32] hover:from-[#A50D32] hover:to-[#B8143C] rounded-lg shadow-sm transition"
            >
              <Send className="w-3.5 h-3.5" />
              Resend BEC Emails
            </button>
          )}
        </div>
      </div>

      {/* SMTP Missing Banner */}
      {logs.some(l => l.status === 'not_sent') && (
        <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg flex items-start gap-2.5 text-xs text-amber-800">
          <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
          <div>
            <span className="font-bold">SMTP not configured.</span> Emails will be marked as not sent until an administrator configures SMTP in <span className="font-mono">backend/.env</span> or Settings &gt; Email Settings.
          </div>
        </div>
      )}

      {/* Content */}
      {isLoading && logs.length === 0 ? (
        <div className="py-6 flex flex-col items-center justify-center text-slate-400 text-xs">
          <Loader2 className="w-5 h-5 animate-spin mb-1 text-[#8B0A2B]" />
          Loading email logs...
        </div>
      ) : error ? (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
          {error}
        </div>
      ) : logs.length === 0 ? (
        <div className="py-5 text-center text-xs text-slate-400">
          No appointment emails recorded for this tender yet.
          {committeeNumber ? ' Emails will be dispatched upon saving committee assignment or via Resend.' : ''}
        </div>
      ) : (
        <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto pr-1">
          {logs.map((log) => {
            const isSent = log.status === 'sent';
            const isSkipped = log.status === 'skipped';
            const isFailed = log.status === 'failed';
            const isNotSent = log.status === 'not_sent';
            const errInfo = getShortErrorMessage(log.error);
            const isExpanded = Boolean(expandedErrors[log._id]);

            return (
              <div key={log._id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-slate-800">{log.recipientName}</span>
                    <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                      {log.role}
                    </span>
                    {log.type === 'BEC_REMOVED' && (
                      <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-red-50 text-red-600 border border-red-200">
                        Removal Notice
                      </span>
                    )}
                  </div>

                  <div className="text-slate-500 font-mono text-[11px] break-all">
                    {log.recipientEmail ? (
                      <span title={log.recipientEmail}>To: {log.recipientEmail}</span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 italic text-slate-400">
                        <span>No email registered</span>
                        <button
                          type="button"
                          onClick={() => navigate(path('/tec-staff'))}
                          className="inline-flex items-center gap-0.5 text-[10px] text-blue-600 hover:text-blue-800 underline font-sans font-medium"
                        >
                          <Edit2 className="w-2.5 h-2.5" /> Add email
                        </button>
                      </span>
                    )}
                    {log.cc && (
                      <span className="ml-2 text-slate-400" title={log.cc}>
                        (CC: {log.cc})
                      </span>
                    )}
                  </div>

                  {log.error && (
                    <div className="mt-1">
                      <div className="flex items-center gap-1.5 text-[11px] text-red-600 font-medium">
                        <AlertTriangle className="w-3 h-3 text-red-500 flex-shrink-0" />
                        <span title={errInfo.full}>{errInfo.short}</span>
                        {errInfo.full && errInfo.full !== errInfo.short && (
                          <button
                            type="button"
                            onClick={() => toggleErrorExpand(log._id)}
                            className="inline-flex items-center gap-0.5 text-[10px] text-slate-500 hover:text-slate-700 underline font-normal ml-1"
                          >
                            {isExpanded ? (
                              <>hide details <ChevronUp className="w-2.5 h-2.5" /></>
                            ) : (
                              <>details <ChevronDown className="w-2.5 h-2.5" /></>
                            )}
                          </button>
                        )}
                      </div>
                      {isExpanded && (
                        <pre className="mt-1 p-2 bg-slate-900 text-slate-100 text-[10px] font-mono rounded overflow-x-auto whitespace-pre-wrap max-h-36">
                          {errInfo.full}
                        </pre>
                      )}
                    </div>
                  )}

                  {log.sentBy && (
                    <div className="text-[10px] text-slate-400">
                      Dispatched by {typeof log.sentBy === 'string' ? log.sentBy : log.sentBy.name || log.sentBy.email || 'System'}
                      {log.messageId && <span className="ml-2 font-mono">id: {log.messageId.slice(0, 16)}...</span>}
                    </div>
                  )}
                </div>

                <div className="flex flex-col items-end gap-1 flex-shrink-0">
                  {isSent && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                      <CheckCircle className="w-3 h-3 text-emerald-600" />
                      Sent
                    </span>
                  )}
                  {isNotSent && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-800 bg-amber-100/70 border border-amber-300 px-2 py-0.5 rounded-full" title={log.error || 'SMTP not configured'}>
                      <AlertTriangle className="w-3 h-3 text-amber-600" />
                      Not sent
                    </span>
                  )}
                  {isSkipped && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full" title={log.error || 'No email configured'}>
                      <AlertTriangle className="w-3 h-3 text-amber-600" />
                      Skipped
                    </span>
                  )}
                  {isFailed && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-red-700 bg-red-50 border border-red-200 px-2 py-0.5 rounded-full" title={log.error || 'Failed'}>
                      <XCircle className="w-3 h-3 text-red-600" />
                      Failed
                    </span>
                  )}
                  <span className="text-[10px] text-slate-400">
                    {new Date(log.sentAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Confirmation Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start gap-3">
              <div className="p-2.5 bg-[#FFF6E5] text-[#8B0A2B] rounded-xl flex-shrink-0">
                <Mail className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h4 className="text-base font-bold text-slate-900">Resend BEC Appointment Emails</h4>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Dispatch appointment notifications to committee members with their assigned roles (Chairman and Members).
                </p>
              </div>
            </div>

            {/* Mode selection: retry failed only vs resend all */}
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2 text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="resendMode"
                  checked={!resendAll}
                  onChange={() => setResendAll(false)}
                  className="text-[#8B0A2B] focus:ring-[#8B0A2B]"
                />
                <span className="font-semibold text-slate-800">
                  Retry failed emails only {failedCount > 0 ? `(${failedCount} failed)` : '(default)'}
                </span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="resendMode"
                  checked={resendAll}
                  onChange={() => setResendAll(true)}
                  className="text-[#8B0A2B] focus:ring-[#8B0A2B]"
                />
                <span className="text-slate-700">
                  Resend to all committee members
                </span>
              </label>
            </div>

            {resendStatusMessage && (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 font-medium">
                {resendStatusMessage}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setIsModalOpen(false);
                  setResendStatusMessage(null);
                }}
                disabled={isSending}
                className="px-3.5 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleResend}
                disabled={isSending}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-gradient-to-r from-[#8B0A2B] to-[#A50D32] hover:from-[#A50D32] hover:to-[#B8143C] rounded-lg shadow-sm transition disabled:opacity-50"
              >
                {isSending ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Dispatching...
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" />
                    {resendAll ? 'Resend to All' : 'Retry Failed'}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
