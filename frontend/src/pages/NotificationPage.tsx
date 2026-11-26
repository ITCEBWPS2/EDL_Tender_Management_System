import { useState, useEffect, useCallback } from 'react';
import {
  Bell,
  CheckCircle2,
  AlertCircle,
  FileText,
  Shield,
  RotateCcw,
  Mail,
  Info,
  Clock,
  Trash2,
  Check,
  Filter,
  ChevronLeft,
  ExternalLink
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { apiFetch } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { normalizeRole } from '../config/roles';
import { Button } from '../components/ui/Button';

export interface NotificationItem {
  id: string;
  _id?: string;
  title: string;
  message: string;
  type?: string;
  tenderId?: string | null;
  tenderNumber?: string;
  link?: string;
  isRead: boolean;
  readAt?: string | null;
  createdAt: string;
}

export function NotificationPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [page, setPage] = useState<number>(1);
  const [limit] = useState<number>(15);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Filters: tab ('all' | 'unread' | 'read'), type filter ('all' | specific type)
  const [activeTab, setActiveTab] = useState<'all' | 'unread' | 'read'>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [actionLoading, setActionLoading] = useState<boolean>(false);

  const fetchNotifications = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('limit', String(limit));
      if (activeTab === 'unread') params.set('unread', 'true');
      if (activeTab === 'read') params.set('unread', 'false');
      if (typeFilter !== 'all') params.set('type', typeFilter);

      const res = await apiFetch(`/api/notifications?${params.toString()}`);
      if (!res.ok) {
        throw new Error('Failed to load notifications');
      }
      const data = await res.json();
      setNotifications(Array.isArray(data.items) ? data.items : []);
      setTotal(typeof data.total === 'number' ? data.total : 0);
      setUnreadCount(typeof data.unreadCount === 'number' ? data.unreadCount : 0);
    } catch (err: any) {
      console.error('Fetch notifications error:', err);
      setError(err.message || 'Error fetching notifications');
    } finally {
      setLoading(false);
    }
  }, [user, page, limit, activeTab, typeFilter]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const markAsRead = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      await apiFetch(`/api/notifications/${id}/read`, { method: 'PATCH' });
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true, readAt: new Date().toISOString() } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch (err) {
      console.error('Failed to mark read', err);
    }
  };

  const markAllAsRead = async () => {
    setActionLoading(true);
    try {
      await apiFetch('/api/notifications/read-all', { method: 'PATCH' });
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true, readAt: new Date().toISOString() })));
      setUnreadCount(0);
    } catch (err) {
      console.error('Failed to mark all as read', err);
    } finally {
      setActionLoading(false);
    }
  };

  const deleteNotification = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      await apiFetch(`/api/notifications/${id}`, { method: 'DELETE' });
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      setTotal((prev) => Math.max(0, prev - 1));
    } catch (err) {
      console.error('Failed to delete notification', err);
    }
  };

  const deleteAllRead = async () => {
    if (!window.confirm('Delete all read notifications? This action cannot be undone.')) return;
    setActionLoading(true);
    try {
      await apiFetch('/api/notifications/read', { method: 'DELETE' });
      fetchNotifications();
    } catch (err) {
      console.error('Failed to delete read notifications', err);
    } finally {
      setActionLoading(false);
    }
  };

  const handleItemClick = (notif: NotificationItem) => {
    if (!notif.isRead) {
      markAsRead(notif.id);
    }

    if (notif.link) {
      navigate(notif.link);
      return;
    }

    if (!notif.tenderId) return;

    const role = normalizeRole(user?.role);
    if (role === 'clerk1') {
      navigate(`/clerk/clerk1/tenders/edit/${notif.tenderId}`);
    } else if (role === 'clerk2') {
      navigate(`/clerk/clerk2/tenders?tenderId=${notif.tenderId}`);
    } else if (role === 'clerk3') {
      navigate(`/clerk/clerk3/records/add?tenderId=${notif.tenderId}`);
    } else if (role === 'admin' || role === 'super_admin') {
      navigate(`/admin/records/${notif.tenderId}/edit`);
    } else {
      navigate(`/records/view/${notif.tenderId}`);
    }
  };

  const getTypeIcon = (type?: string) => {
    switch (type) {
      case 'workflow':
        return <CheckCircle2 className="w-5 h-5 text-blue-600" />;
      case 'bec':
      case 'committee':
        return <FileText className="w-5 h-5 text-amber-600" />;
      case 'bid_bond':
        return <Shield className="w-5 h-5 text-emerald-600" />;
      case 'return':
        return <RotateCcw className="w-5 h-5 text-red-600" />;
      case 'email':
        return <Mail className="w-5 h-5 text-purple-600" />;
      case 'system':
      default:
        return <Info className="w-5 h-5 text-slate-500" />;
    }
  };

  const timeAgo = (dateStr: string) => {
    if (!dateStr) return '';
    const diff = (Date.now() - new Date(dateStr).getTime()) / 1000;
    if (diff < 60) return 'Just now';
    if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)} hr ago`;
    const days = Math.floor(diff / 86400);
    return `${days} ${days === 1 ? 'day' : 'days'} ago`;
  };

  const totalPages = Math.ceil(total / limit) || 1;

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-20">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-[#8B0A2B]/10 rounded-xl text-[#8B0A2B]">
              <Bell className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1
                  className="text-2xl font-bold text-white tracking-tight"
                  style={{ textShadow: '0 1px 4px rgba(0,0,0,0.55)' }}
                >
                  All Notifications
                </h1>
                {unreadCount > 0 && (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#8B0A2B] text-white shadow-sm border border-white/20">
                    {unreadCount} unread
                  </span>
                )}
              </div>
              <p
                className="text-white/80 text-xs sm:text-sm mt-0.5"
                style={{ textShadow: '0 1px 3px rgba(0,0,0,0.4)' }}
              >
                Track tender handovers, committee appointments, securities, and system alerts
              </p>
            </div>
          </div>
        </div>

        {/* Global actions */}
        <div className="flex flex-wrap items-center gap-2">
          {unreadCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={markAllAsRead}
              isLoading={actionLoading}
              leftIcon={<Check className="w-4 h-4" />}
              className="bg-white/90 hover:bg-white text-slate-800 border-white/30"
            >
              Mark all as read
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={deleteAllRead}
            isLoading={actionLoading}
            leftIcon={<Trash2 className="w-4 h-4 text-red-500" />}
            className="bg-white/90 hover:bg-white text-slate-800 border-white/30"
          >
            Clear read
          </Button>
        </div>
      </div>

      {/* Main Container Card */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        {/* Controls Bar: Tabs & Type Filter */}
        <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => {
                setActiveTab('all');
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                activeTab === 'all'
                  ? 'bg-[#8B0A2B] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All ({total})
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('unread');
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                activeTab === 'unread'
                  ? 'bg-[#8B0A2B] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Unread ({unreadCount})
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('read');
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                activeTab === 'read'
                  ? 'bg-[#8B0A2B] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Read
            </button>
          </div>

          {/* Type Filter Dropdown */}
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-slate-400" />
            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 px-3 text-xs rounded-lg border border-slate-300 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] font-medium"
            >
              <option value="all">All Types</option>
              <option value="workflow">Workflow Handovers</option>
              <option value="bec">BEC Appointments</option>
              <option value="bid_bond">Bid Bond Verifications</option>
              <option value="return">Workflow Returns</option>
              <option value="email">Email Results</option>
              <option value="system">System Alerts</option>
            </select>
          </div>
        </div>

        {/* List Content */}
        {loading ? (
          <div className="p-12 text-center text-slate-400 space-y-3">
            <div className="w-6 h-6 border-2 border-[#8B0A2B] border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs font-medium">Loading notifications...</p>
          </div>
        ) : error ? (
          <div className="p-8 text-center text-red-600 space-y-3">
            <AlertCircle className="w-8 h-8 mx-auto text-red-500" />
            <p className="text-sm font-semibold">{error}</p>
            <Button size="sm" variant="outline" onClick={fetchNotifications}>
              Retry
            </Button>
          </div>
        ) : notifications.length === 0 ? (
          <div className="p-16 text-center space-y-3">
            <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center mx-auto text-slate-400">
              <Bell className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-slate-700">You're all caught up!</h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              No notifications match your current filter. When new actions or handovers occur, they'll show up here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {notifications.map((notif) => (
              <div
                key={notif.id}
                onClick={() => handleItemClick(notif)}
                className={`group p-4 sm:p-5 flex items-start gap-3.5 hover:bg-slate-50/80 cursor-pointer transition-colors relative ${
                  !notif.isRead ? 'bg-[#FFF6E5]/40' : ''
                }`}
              >
                {/* Status Dot / Type Icon */}
                <div className="flex-shrink-0 mt-0.5 relative">
                  <div className="p-2.5 rounded-xl bg-slate-100 group-hover:bg-white shadow-xs transition-colors">
                    {getTypeIcon(notif.type)}
                  </div>
                  {!notif.isRead && (
                    <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-[#8B0A2B] rounded-full border-2 border-white ring-1 ring-[#8B0A2B]" />
                  )}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4
                        className={`text-sm ${
                          !notif.isRead ? 'font-bold text-slate-900' : 'font-medium text-slate-800'
                        }`}
                      >
                        {notif.title}
                      </h4>
                      {notif.tenderNumber && (
                        <span className="px-2 py-0.5 rounded text-[11px] font-mono font-bold bg-blue-50 text-blue-700 border border-blue-200">
                          {notif.tenderNumber}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-slate-400 flex items-center gap-1 font-medium whitespace-nowrap">
                      <Clock className="w-3.5 h-3.5" />
                      {timeAgo(notif.createdAt)}
                    </span>
                  </div>

                  <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
                    {notif.message}
                  </p>

                  {/* Actions Bar (appears on hover) */}
                  <div className="flex items-center gap-3 mt-3 pt-2 border-t border-slate-100/60 opacity-90 group-hover:opacity-100 transition-opacity">
                    <span className="text-[11px] font-semibold text-[#8B0A2B] inline-flex items-center gap-1">
                      <span>Open item</span>
                      <ExternalLink className="w-3 h-3" />
                    </span>

                    <div className="ml-auto flex items-center gap-2">
                      {!notif.isRead && (
                        <button
                          type="button"
                          onClick={(e) => markAsRead(notif.id, e)}
                          className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 px-2 py-1 rounded hover:bg-slate-200/60 transition-colors"
                        >
                          Mark as read
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={(e) => deleteNotification(notif.id, e)}
                        className="text-[11px] font-semibold text-red-500 hover:text-red-700 px-2 py-1 rounded hover:bg-red-50 transition-colors"
                        title="Delete notification"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Pagination Footer */}
        {total > limit && (
          <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
            <span>
              Showing {Math.min((page - 1) * limit + 1, total)} -{' '}
              {Math.min(page * limit, total)} of {total}
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                leftIcon={<ChevronLeft className="w-4 h-4" />}
              >
                Previous
              </Button>
              <span className="font-bold text-slate-700">
                {page} / {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
