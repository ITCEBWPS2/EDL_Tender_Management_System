import React, { useEffect, useState, useMemo } from 'react';
import {
  Search,
  Copy,
  Check,
  Download,
  Info,
  Laptop,
  Smartphone,
  Globe,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { AuditLog } from '../utils/types';
import { apiFetch } from '../utils/api';
import { Modal } from '../components/ui/Modal';
import { Button } from '../components/ui/Button';

export function parseDevice(ua?: string): { device: string; browser: string; label: string } {
  if (!ua || !ua.trim()) {
    return { device: 'Unknown', browser: 'Unknown', label: '—' };
  }

  const s = ua.toLowerCase();

  // OS / Platform
  let os = 'Unknown OS';
  if (s.includes('windows')) os = 'Windows';
  else if (s.includes('macintosh') || s.includes('mac os')) os = 'macOS';
  else if (s.includes('android')) os = 'Android';
  else if (s.includes('iphone') || s.includes('ipad') || s.includes('ios')) os = 'iOS';
  else if (s.includes('linux')) os = 'Linux';

  // Browser
  let browser = 'Browser';
  if (s.includes('edg/')) browser = 'Edge';
  else if (s.includes('chrome/') || s.includes('crios/')) browser = 'Chrome';
  else if (s.includes('firefox/') || s.includes('fxios/')) browser = 'Firefox';
  else if (s.includes('safari/') && !s.includes('chrome')) browser = 'Safari';
  else if (s.includes('curl/')) browser = 'cURL';
  else if (s.includes('postman')) browser = 'Postman';

  return {
    device: os,
    browser,
    label: `${browser} on ${os}`
  };
}

export function AuditLogPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [ipFilter, setIpFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Copy-to-clipboard state
  const [copiedIp, setCopiedIp] = useState<string | null>(null);

  // Details Modal
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 20;

  useEffect(() => {
    const loadLogs = async () => {
      try {
        setLoading(true);
        setError(null);
        const res = await apiFetch('/api/audits');
        if (!res.ok) {
          throw new Error('Failed to fetch audit logs from server');
        }
        const data = await res.json();
        const rawList = Array.isArray(data) ? data : (data.items || []);
        const mapped: AuditLog[] = rawList.map((item: any) => {
          let displayTime = '—';
          if (item.createdAt || item.timestamp) {
            try {
              displayTime = new Date(item.createdAt || item.timestamp).toLocaleString();
            } catch (e) {
              displayTime = String(item.createdAt || item.timestamp);
            }
          }

          const rawIp = item.ipAddress || item.ip_address || '';
          const finalIp = (rawIp && rawIp.trim() !== '') ? rawIp.trim() : '—';

          return {
            id: item._id || item.id || Math.random().toString(),
            user: item.user || 'System',
            type: item.type || 'action',
            message: item.message || '',
            timestamp: displayTime,
            createdAt: item.createdAt || item.timestamp,
            ipAddress: finalIp,
            userAgent: item.userAgent || item.user_agent || ''
          };
        });
        setLogs(mapped);
      } catch (err: any) {
        console.error('Failed to load audit logs', err);
        setError(err.message || 'Failed to load audit logs');
      } finally {
        setLoading(false);
      }
    };

    loadLogs();
  }, []);

  const handleCopyIp = (e: React.MouseEvent, ip: string) => {
    e.stopPropagation();
    if (!ip || ip === '—') return;
    navigator.clipboard.writeText(ip);
    setCopiedIp(ip);
    setTimeout(() => {
      setCopiedIp(null);
    }, 2000);
  };

  const filteredLogs = useMemo(() => {
    return logs.filter(log => {
      const q = searchTerm.toLowerCase().trim();
      const searchMatch = !q ||
        (log.user || '').toLowerCase().includes(q) ||
        (log.message || '').toLowerCase().includes(q) ||
        (log.ipAddress || '').toLowerCase().includes(q);

      const ipQ = ipFilter.toLowerCase().trim();
      const ipMatch = !ipQ || (log.ipAddress || '').toLowerCase().includes(ipQ);

      const logTypeLower = (log.type || '').toLowerCase();
      const filterLower = typeFilter.toLowerCase();
      let typeMatch = true;

      if (typeFilter !== 'All') {
        if (typeFilter === 'LOGIN_FAILED') {
          typeMatch = logTypeLower.includes('failed') || logTypeLower.includes('login_failed');
        } else if (typeFilter === 'Login') {
          typeMatch = logTypeLower.includes('login') && !logTypeLower.includes('failed');
        } else {
          typeMatch = logTypeLower.includes(filterLower);
        }
      }

      return searchMatch && ipMatch && typeMatch;
    });
  }, [logs, searchTerm, ipFilter, typeFilter]);

  // Reset to first page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, ipFilter, typeFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / pageSize));
  const paginatedLogs = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredLogs.slice(start, start + pageSize);
  }, [filteredLogs, currentPage, pageSize]);

  const getTypeBadge = (type: string) => {
    const lower = (type || '').toLowerCase();

    if (lower.includes('failed') || lower.includes('login_failed')) {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-800 border border-red-200">
          Failed Login
        </span>
      );
    }
    if (lower === 'login' || lower.includes('login')) {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-100 text-blue-800 border border-blue-200">
          Login
        </span>
      );
    }
    if (lower.includes('logout')) {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700 border border-slate-200">
          Logout
        </span>
      );
    }
    if (lower.includes('password')) {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200">
          Password
        </span>
      );
    }
    if (lower.includes('create') || lower.includes('register') || lower.includes('add')) {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
          Create
        </span>
      );
    }
    if (lower.includes('update') || lower.includes('edit')) {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200">
          Update
        </span>
      );
    }
    if (lower.includes('delete') || lower.includes('remove')) {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-200">
          Delete
        </span>
      );
    }
    if (lower.includes('export')) {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-purple-100 text-purple-800 border border-purple-200">
          Export
        </span>
      );
    }

    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
        {type || 'Action'}
      </span>
    );
  };

  const exportToCsv = () => {
    if (filteredLogs.length === 0) return;

    const headers = ['User', 'Action Type', 'Message', 'Timestamp', 'IP Address', 'Device / User Agent'];
    const rows = filteredLogs.map(log => [
      `"${(log.user || '').replace(/"/g, '""')}"`,
      `"${(log.type || '').replace(/"/g, '""')}"`,
      `"${(log.message || '').replace(/"/g, '""')}"`,
      `"${(log.timestamp || '').replace(/"/g, '""')}"`,
      `"${(log.ipAddress || '').replace(/"/g, '""')}"`,
      `"${(log.userAgent || '').replace(/"/g, '""')}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `CEB_TMS_Audit_Logs_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2
            className="text-2xl font-bold text-white tracking-tight"
            style={{ textShadow: '0 1px 6px rgba(0,0,0,0.55)' }}
          >
            Audit Log
          </h2>
          <p
            className="text-white/80 text-sm mt-0.5"
            style={{ textShadow: '0 1px 4px rgba(0,0,0,0.4)' }}
          >
            Track all system activities, authentication events, and user IP addresses
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={exportToCsv}
            disabled={filteredLogs.length === 0}
            leftIcon={<Download className="w-4 h-4 text-slate-600" />}
          >
            Export CSV ({filteredLogs.length})
          </Button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          {/* General Search */}
          <div className="sm:col-span-5 relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search by user or message..."
              className="w-full h-10 pl-9 rounded-lg border border-slate-300 px-3 text-sm focus:ring-2 focus:ring-[#bd5d2a] focus:border-transparent outline-none transition-all"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
            />
          </div>

          {/* IP Address Filter */}
          <div className="sm:col-span-4 relative">
            <Globe className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Filter by IP address..."
              className="w-full h-10 pl-9 rounded-lg border border-slate-300 px-3 text-sm font-mono focus:ring-2 focus:ring-[#bd5d2a] focus:border-transparent outline-none transition-all"
              value={ipFilter}
              onChange={e => setIpFilter(e.target.value)}
            />
          </div>

          {/* Type Filter */}
          <div className="sm:col-span-3">
            <select
              className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm focus:ring-2 focus:ring-[#bd5d2a] focus:border-transparent outline-none bg-white transition-all font-medium text-slate-700"
              value={typeFilter}
              onChange={e => setTypeFilter(e.target.value)}
            >
              <option value="All">All Event Types</option>
              <option value="Login">Successful Logins</option>
              <option value="LOGIN_FAILED">Failed Logins</option>
              <option value="logout">Logouts</option>
              <option value="password">Password Changes / Resets</option>
              <option value="Create">Create Actions</option>
              <option value="Update">Update Actions</option>
              <option value="Delete">Delete Actions</option>
            </select>
          </div>
        </div>
      </div>

      {/* Audit Log Table Container */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-200 select-none">
              <tr>
                <th className="px-5 py-3.5 font-bold whitespace-nowrap">User</th>
                <th className="px-5 py-3.5 font-bold whitespace-nowrap">Action</th>
                <th className="px-5 py-3.5 font-bold whitespace-nowrap">IP Address</th>
                <th className="px-5 py-3.5 font-bold whitespace-nowrap">Device</th>
                <th className="px-5 py-3.5 font-bold">Message</th>
                <th className="px-5 py-3.5 font-bold whitespace-nowrap">Date & Time</th>
                <th className="px-4 py-3.5 font-bold text-center w-12">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-slate-500">
                    <div className="inline-block animate-spin w-5 h-5 border-2 border-[#bd5d2a] border-t-transparent rounded-full mr-2" />
                    Loading audit records...
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={7} className="px-6 py-8 text-center text-red-600 bg-red-50/50 font-medium">
                    {error}
                  </td>
                </tr>
              ) : paginatedLogs.length > 0 ? (
                paginatedLogs.map((log, idx) => {
                  const isFailedLogin = (log.type || '').toLowerCase().includes('failed') || (log.type || '').toLowerCase().includes('login_failed');
                  const deviceInfo = parseDevice(log.userAgent);
                  const isCopied = copiedIp === log.ipAddress;

                  return (
                    <tr
                      key={log.id || idx}
                      onClick={() => setSelectedLog(log)}
                      className={`hover:bg-slate-50 cursor-pointer transition-colors ${
                        isFailedLogin ? 'bg-red-50/30' : idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/40'
                      }`}
                    >
                      {/* User */}
                      <td className="px-5 py-3.5 font-semibold text-slate-900 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span>{log.user}</span>
                        </div>
                      </td>

                      {/* Type Badge */}
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        {getTypeBadge(log.type)}
                      </td>

                      {/* IP Address */}
                      <td className="px-5 py-3.5 whitespace-nowrap font-mono text-xs text-slate-800">
                        {log.ipAddress && log.ipAddress !== '—' ? (
                          <div className="group inline-flex items-center gap-1.5 bg-slate-100 px-2 py-1 rounded border border-slate-200">
                            <span className="font-semibold">{log.ipAddress}</span>
                            <button
                              type="button"
                              onClick={(e) => handleCopyIp(e, log.ipAddress)}
                              className="opacity-0 group-hover:opacity-100 p-0.5 text-slate-400 hover:text-slate-800 rounded transition-opacity"
                              title="Copy IP Address"
                            >
                              {isCopied ? (
                                <Check className="w-3.5 h-3.5 text-green-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      {/* Device / Browser */}
                      <td className="px-5 py-3.5 whitespace-nowrap text-xs text-slate-600">
                        <span title={log.userAgent || 'Unknown'} className="inline-flex items-center gap-1.5">
                          {deviceInfo.device.toLowerCase().includes('windows') || deviceInfo.device.toLowerCase().includes('mac') || deviceInfo.device.toLowerCase().includes('linux') ? (
                            <Laptop className="w-3.5 h-3.5 text-slate-400" />
                          ) : deviceInfo.device.toLowerCase().includes('android') || deviceInfo.device.toLowerCase().includes('ios') ? (
                            <Smartphone className="w-3.5 h-3.5 text-slate-400" />
                          ) : (
                            <Globe className="w-3.5 h-3.5 text-slate-300" />
                          )}
                          <span className="truncate max-w-[130px] font-medium">{deviceInfo.label}</span>
                        </span>
                      </td>

                      {/* Message */}
                      <td className="px-5 py-3.5 text-slate-700 text-xs sm:text-sm max-w-md">
                        <div className="truncate" title={log.message}>
                          {log.message}
                        </div>
                      </td>

                      {/* Time */}
                      <td className="px-5 py-3.5 text-slate-500 whitespace-nowrap text-xs font-medium">
                        {log.timestamp}
                      </td>

                      {/* Detail Icon */}
                      <td className="px-4 py-3.5 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedLog(log);
                          }}
                          className="p-1.5 text-slate-400 hover:text-[#bd5d2a] hover:bg-orange-50 rounded-lg transition-colors"
                          title="View Details"
                        >
                          <Info className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-slate-500">
                    No matching audit log entries found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        {filteredLogs.length > pageSize && (
          <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
            <span>
              Showing {(currentPage - 1) * pageSize + 1} to{' '}
              {Math.min(currentPage * pageSize, filteredLogs.length)} of {filteredLogs.length} entries
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="p-1.5 rounded border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
                title="Previous page"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-2 font-medium">
                Page {currentPage} of {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="p-1.5 rounded border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
                title="Next page"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Log Details Modal */}
      <Modal
        isOpen={Boolean(selectedLog)}
        onClose={() => setSelectedLog(null)}
        title="Audit Event Details"
      >
        {selectedLog && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3 p-4 bg-slate-50 rounded-xl border border-slate-200">
              <div>
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
                  User
                </span>
                <span className="font-bold text-slate-900">{selectedLog.user}</span>
              </div>
              <div>
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
                  Action Type
                </span>
                <div className="mt-0.5">{getTypeBadge(selectedLog.type)}</div>
              </div>
              <div>
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
                  IP Address
                </span>
                <span className="font-mono font-semibold text-slate-800">
                  {selectedLog.ipAddress || '—'}
                </span>
              </div>
              <div>
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
                  Device / OS
                </span>
                <span className="font-medium text-slate-700">
                  {parseDevice(selectedLog.userAgent).label}
                </span>
              </div>
              <div className="col-span-2">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
                  Date & Time
                </span>
                <span className="text-slate-700">{selectedLog.timestamp}</span>
              </div>
            </div>

            <div>
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-1">
                Event Message
              </span>
              <div className="p-3 bg-white rounded-xl border border-slate-200 text-slate-800 leading-relaxed font-medium">
                {selectedLog.message}
              </div>
            </div>

            <div>
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-1">
                Full User Agent
              </span>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs font-mono text-slate-600 break-all select-all">
                {selectedLog.userAgent || 'No user-agent captured'}
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button onClick={() => setSelectedLog(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
