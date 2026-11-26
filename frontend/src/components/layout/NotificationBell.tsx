import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import {
  Bell,
  Check,
  ExternalLink,
  Clock,
  CheckCircle2,
  AlertCircle,
  FileText,
  Shield,
  RotateCcw,
  Mail,
  Info,
  X,
  Volume2,
  VolumeX,
  BellRing
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { apiFetch } from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { normalizeRole } from '../../config/roles';

export interface InAppNotification {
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

interface NotificationBellProps {
  onNewNotification?: (notif: InAppNotification) => void;
}

const STORAGE_KEY_ALERTS = 'tms_popup_alerts_enabled';
const STORAGE_KEY_SOUND = 'tms_notif_sound_enabled';
const STORAGE_KEY_LAST_SEEN = 'tms_last_seen_notif_time';

export function NotificationBell({ onNewNotification }: NotificationBellProps) {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'all' | 'unread'>('all');
  const [notifications, setNotifications] = useState<InAppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Settings: popup alerts toggle & sound
  const [popupAlertsEnabled, setPopupAlertsEnabled] = useState<boolean>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY_ALERTS);
      return stored !== null ? JSON.parse(stored) : true;
    } catch {
      return true;
    }
  });

  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY_SOUND);
      return stored !== null ? JSON.parse(stored) : false;
    } catch {
      return false;
    }
  });

  const [desktopPermission, setDesktopPermission] = useState<NotificationPermission>(() => {
    return typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'default';
  });

  const dropdownRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const initialLoadDoneRef = useRef(false);

  const togglePopupAlerts = () => {
    const nextVal = !popupAlertsEnabled;
    setPopupAlertsEnabled(nextVal);
    try {
      localStorage.setItem(STORAGE_KEY_ALERTS, JSON.stringify(nextVal));
    } catch {}
  };

  const toggleSound = () => {
    const nextVal = !soundEnabled;
    setSoundEnabled(nextVal);
    try {
      localStorage.setItem(STORAGE_KEY_SOUND, JSON.stringify(nextVal));
    } catch {}
  };

  const requestDesktopPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const permission = await Notification.requestPermission();
      setDesktopPermission(permission);
    } catch (e) {
      console.warn('Notification permission error', e);
    }
  };

  // Play subtle sound if enabled
  const playNotificationSound = useCallback(() => {
    if (!soundEnabled) return;
    try {
      // Gentle web audio beep
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
      gain.gain.setValueAtTime(0.05, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      osc.start();
      osc.stop(ctx.currentTime + 0.35);
    } catch {}
  }, [soundEnabled]);

  const fetchNotifications = useCallback(
    async (isPolling = false) => {
      if (!user) return;
      try {
        if (!isPolling) setLoading(true);
        setError(null);
        const res = await apiFetch('/api/notifications?limit=30');
        if (!res.ok) {
          throw new Error('Could not load notifications');
        }
        const data = await res.json();
        const items: InAppNotification[] = Array.isArray(data.items) ? data.items : [];
        setNotifications(items);
        setUnreadCount(typeof data.unreadCount === 'number' ? data.unreadCount : 0);

        // Check for new notifications during polling
        if (initialLoadDoneRef.current) {
          let hasNew = false;
          items.forEach((item) => {
            if (!item.isRead && !seenIdsRef.current.has(item.id)) {
              seenIdsRef.current.add(item.id);
              hasNew = true;
              if (onNewNotification && popupAlertsEnabled) {
                onNewNotification(item);
              }
              // Desktop Notification if permitted
              if (desktopPermission === 'granted' && document.hidden) {
                try {
                  new Notification(item.title, {
                    body: item.message,
                    icon: '/favicon.ico'
                  });
                } catch {}
              }
            }
          });
          if (hasNew) {
            playNotificationSound();
          }
        } else {
          // Initial mount: record known IDs and last seen timestamp
          items.forEach((item) => seenIdsRef.current.add(item.id));
          initialLoadDoneRef.current = true;
          try {
            localStorage.setItem(STORAGE_KEY_LAST_SEEN, new Date().toISOString());
          } catch {}
        }
      } catch (err: any) {
        if (!isPolling) setError(err.message || 'Failed to load notifications');
      } finally {
        if (!isPolling) setLoading(false);
      }
    },
    [user, onNewNotification, popupAlertsEnabled, soundEnabled, desktopPermission, playNotificationSound]
  );

  // Polling every 25 seconds while tab is visible; check immediately on tab focus
  useEffect(() => {
    fetchNotifications();

    let timer: NodeJS.Timeout | null = null;

    const startPolling = () => {
      if (timer) clearInterval(timer);
      timer = setInterval(() => {
        if (!document.hidden) {
          fetchNotifications(true);
        }
      }, 25000);
    };

    const handleVisibilityChange = () => {
      if (!document.hidden) {
        fetchNotifications(true);
        startPolling();
      } else if (timer) {
        clearInterval(timer);
      }
    };

    startPolling();
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      if (timer) clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [fetchNotifications]);

  // Click outside and Escape key to close
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node) &&
        buttonRef.current &&
        !buttonRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
        buttonRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const markAsRead = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      await apiFetch(`/api/notifications/${id}/read`, { method: 'PATCH' });
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true, readAt: new Date().toISOString() } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch (err) {
      console.error('Error marking as read', err);
    }
  };

  const markAllAsRead = async () => {
    try {
      await apiFetch('/api/notifications/read-all', { method: 'PATCH' });
      setNotifications((prev) =>
        prev.map((n) => ({ ...n, isRead: true, readAt: new Date().toISOString() }))
      );
      setUnreadCount(0);
    } catch (err) {
      console.error('Error marking all as read', err);
    }
  };

  const deleteNotification = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await apiFetch(`/api/notifications/${id}`, { method: 'DELETE' });
      setNotifications((prev) => prev.filter((n) => n.id !== id));
    } catch (err) {
      console.error('Error deleting notification', err);
    }
  };

  // Open tender page based on role and link
  const handleItemClick = (notif: InAppNotification) => {
    if (!notif.isRead) {
      markAsRead(notif.id);
    }
    setIsOpen(false);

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
        return <CheckCircle2 className="w-4 h-4 text-blue-600" />;
      case 'bec':
      case 'committee':
        return <FileText className="w-4 h-4 text-amber-600" />;
      case 'bid_bond':
        return <Shield className="w-4 h-4 text-emerald-600" />;
      case 'return':
        return <RotateCcw className="w-4 h-4 text-red-600" />;
      case 'email':
        return <Mail className="w-4 h-4 text-purple-600" />;
      case 'system':
      default:
        return <Info className="w-4 h-4 text-slate-500" />;
    }
  };

  const formatRelativeTime = (dateStr: string) => {
    if (!dateStr) return '';
    const diff = (Date.now() - new Date(dateStr).getTime()) / 1000;
    if (diff < 60) return 'Just now';
    if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)} hr ago`;
    const days = Math.floor(diff / 86400);
    return `${days}d ago`;
  };

  // Filter items by active tab
  const displayedItems = useMemo(() => {
    if (activeTab === 'unread') {
      return notifications.filter((n) => !n.isRead);
    }
    return notifications;
  }, [notifications, activeTab]);

  // Group by day headers (Today, Yesterday, Earlier)
  const groupedItems = useMemo(() => {
    const today: InAppNotification[] = [];
    const yesterday: InAppNotification[] = [];
    const earlier: InAppNotification[] = [];

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startOfYesterday = startOfToday - 86400000;

    displayedItems.forEach((item) => {
      const itemTime = new Date(item.createdAt).getTime();
      if (itemTime >= startOfToday) {
        today.push(item);
      } else if (itemTime >= startOfYesterday) {
        yesterday.push(item);
      } else {
        earlier.push(item);
      }
    });

    const groups: { title: string; items: InAppNotification[] }[] = [];
    if (today.length > 0) groups.push({ title: 'Today', items: today });
    if (yesterday.length > 0) groups.push({ title: 'Yesterday', items: yesterday });
    if (earlier.length > 0) groups.push({ title: 'Earlier', items: earlier });
    return groups;
  }, [displayedItems]);

  return (
    <div className="relative">
      {/* Bell Trigger Button */}
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`relative p-2 rounded-xl transition-all duration-150 flex items-center justify-center ${
          isOpen
            ? 'bg-[#8B0A2B]/10 text-[#8B0A2B]'
            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
        }`}
        title="Notifications"
        aria-label="Notifications"
        aria-expanded={isOpen}
        aria-haspopup="true"
      >
        <Bell className="w-5 h-5 text-slate-700" />
        {unreadCount > 0 && (
          <span className="absolute top-0.5 right-0.5 min-w-[18px] h-[18px] px-1 bg-[#8B0A2B] text-white text-[10px] font-black rounded-full flex items-center justify-center shadow-md border-2 border-white animate-pulse">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown Notification Panel */}
      {isOpen && (
        <div
          ref={dropdownRef}
          role="region"
          aria-label="Notification panel"
          className="fixed inset-x-2 sm:inset-x-auto sm:right-0 top-[60px] sm:top-full sm:mt-2 sm:w-[380px] bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden z-50 animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[calc(80vh-70px)] sm:max-h-[70vh]"
        >
          {/* Panel Header */}
          <div className="p-3.5 sm:p-4 bg-slate-50/90 border-b border-slate-100 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-bold text-slate-900 text-sm tracking-tight">Notifications</span>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FFF1C2] text-[#7A5600] border border-[#FFE08A]">
                  {unreadCount} unread
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 flex-shrink-0">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllAsRead}
                  className="text-xs font-semibold text-[#8B0A2B] hover:text-[#6B0720] flex items-center gap-1 px-2 py-1 rounded-md hover:bg-amber-50/60 transition-colors"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Mark all read</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200/50"
                aria-label="Close notifications"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Quick Settings Bar (Popup alert toggle & sound & tabs) */}
          <div className="px-3 py-2 bg-slate-50/50 border-b border-slate-100 flex items-center justify-between text-xs">
            {/* Tabs: All | Unread */}
            <div className="flex items-center gap-1 bg-slate-200/60 p-0.5 rounded-lg">
              <button
                type="button"
                onClick={() => setActiveTab('all')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all ${
                  activeTab === 'all'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('unread')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all ${
                  activeTab === 'unread'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Unread {unreadCount > 0 && `(${unreadCount})`}
              </button>
            </div>

            {/* Toggles: Alert popups on/off, sound */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleSound}
                className={`p-1.5 rounded-md transition-colors ${
                  soundEnabled
                    ? 'text-amber-700 bg-amber-50'
                    : 'text-slate-400 hover:text-slate-600 hover:bg-slate-100'
                }`}
                title={soundEnabled ? 'Notification sound enabled' : 'Notification sound muted'}
              >
                {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              </button>

              <button
                type="button"
                onClick={togglePopupAlerts}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                  popupAlertsEnabled
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-slate-100 text-slate-500 border border-slate-200'
                }`}
                title="Toggle popup toasts for new notifications"
              >
                <BellRing className="w-3 h-3" />
                <span>Popups: {popupAlertsEnabled ? 'On' : 'Off'}</span>
              </button>
            </div>
          </div>

          {/* Desktop Notification Banner (if permission default) */}
          {desktopPermission === 'default' && (
            <div className="px-3.5 py-2 bg-amber-50/70 border-b border-amber-100 flex items-center justify-between text-xs text-amber-900">
              <span className="truncate pr-2">Get desktop notifications?</span>
              <button
                type="button"
                onClick={requestDesktopPermission}
                className="font-bold text-[#8B0A2B] hover:underline whitespace-nowrap flex-shrink-0"
              >
                Enable
              </button>
            </div>
          )}

          {/* Notification List with inner scroll */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 custom-scrollbar">
            {loading && notifications.length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-xs space-y-2">
                <div className="w-5 h-5 border-2 border-[#8B0A2B] border-t-transparent rounded-full animate-spin mx-auto" />
                <span>Loading notifications...</span>
              </div>
            ) : error ? (
              <div className="p-6 text-center text-red-600 text-xs space-y-2">
                <AlertCircle className="w-6 h-6 mx-auto text-red-500" />
                <p className="font-semibold">{error}</p>
                <button
                  type="button"
                  onClick={() => fetchNotifications()}
                  className="font-bold text-[#8B0A2B] underline"
                >
                  Retry
                </button>
              </div>
            ) : displayedItems.length === 0 ? (
              <div className="p-8 text-center text-slate-400 space-y-1.5">
                <div className="w-10 h-10 bg-slate-100 rounded-full flex items-center justify-center mx-auto text-slate-400">
                  <Bell className="w-5 h-5" />
                </div>
                <p className="text-xs font-bold text-slate-700">You're all caught up!</p>
                <p className="text-[11px] text-slate-400">
                  {activeTab === 'unread' ? 'No unread notifications' : 'No notifications yet'}
                </p>
              </div>
            ) : (
              groupedItems.map((group) => (
                <div key={group.title}>
                  <div className="px-3.5 py-1.5 bg-slate-100/70 text-[10px] font-black uppercase tracking-wider text-slate-500 sticky top-0 z-10 backdrop-blur-xs">
                    {group.title}
                  </div>
                  {group.items.map((notif) => (
                    <div
                      key={notif.id}
                      onClick={() => handleItemClick(notif)}
                      className={`group p-3 sm:p-3.5 hover:bg-slate-50 cursor-pointer transition-colors flex items-start gap-3 relative ${
                        !notif.isRead ? 'bg-[#FFF6E5]/50' : ''
                      }`}
                    >
                      {/* Left Type Icon + Unread Indicator */}
                      <div className="pt-0.5 flex-shrink-0 relative">
                        <div className="p-1.5 rounded-lg bg-slate-100 group-hover:bg-white shadow-xs">
                          {getTypeIcon(notif.type)}
                        </div>
                        {!notif.isRead && (
                          <span className="w-2 h-2 rounded-full bg-[#8B0A2B] block absolute -top-0.5 -right-0.5 ring-2 ring-white" />
                        )}
                      </div>

                      {/* Content Area */}
                      <div className="flex-1 min-w-0 text-left">
                        <div className="flex items-center justify-between gap-1.5">
                          <p
                            className={`text-xs truncate ${
                              !notif.isRead ? 'font-bold text-slate-900' : 'font-medium text-slate-700'
                            }`}
                          >
                            {notif.title}
                          </p>
                          <span className="text-[10px] text-slate-400 flex items-center gap-0.5 flex-shrink-0 whitespace-nowrap">
                            <Clock className="w-2.5 h-2.5" />
                            {formatRelativeTime(notif.createdAt)}
                          </span>
                        </div>

                        {notif.tenderNumber && (
                          <div className="inline-block mt-0.5 px-1.5 py-0.2 rounded text-[10px] font-mono font-bold bg-blue-50 text-blue-700 border border-blue-200">
                            {notif.tenderNumber}
                          </div>
                        )}

                        <p className="text-xs text-slate-600 line-clamp-2 mt-0.5 leading-snug">
                          {notif.message}
                        </p>
                      </div>

                      {/* Action buttons on hover */}
                      <div className="flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
                        {!notif.isRead && (
                          <button
                            type="button"
                            onClick={(e) => markAsRead(notif.id, e)}
                            className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded"
                            title="Mark as read"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => deleteNotification(notif.id, e)}
                          className="p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded"
                          title="Delete"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ))
            )}
          </div>

          {/* Panel Footer */}
          <div className="p-2.5 bg-slate-50 border-t border-slate-100 text-center flex-shrink-0">
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                navigate('/notifications');
              }}
              className="text-xs font-semibold text-[#8B0A2B] hover:text-[#6B0720] inline-flex items-center gap-1.5 transition-colors"
            >
              <span>View all notifications</span>
              <ExternalLink className="w-3 h-3" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
