// Header component with user dropdown menu (profile info, update password, logout)
import { useEffect, useRef, useState, useCallback } from 'react';
import { ChevronDown, Menu, User, KeyRound, LogOut } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { getRoleBadgeLabel, normalizeRole } from '../../config/roles';
import { NotificationBell, InAppNotification } from './NotificationBell';
import { NotificationToasts, ToastItem } from './NotificationToasts';
import { apiFetch } from '../../utils/api';

interface HeaderProps {
  onMenuClick: () => void;
}

export function Header({ onMenuClick }: HeaderProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const name = user?.name || 'User';
  const email = user?.email || '';

  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  // Popup toasts management (queue, max 3 stacked, 8-sec auto dismiss)
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastTimersRef = useRef<Map<string, NodeJS.Timeout>>(new Map());

  const handleDismissToast = useCallback((toastId: string) => {
    const timer = toastTimersRef.current.get(toastId);
    if (timer) {
      clearTimeout(timer);
      toastTimersRef.current.delete(toastId);
    }
    setToasts((prev) => prev.filter((t) => t.toastId !== toastId));
  }, []);

  const handleIncomingNotification = useCallback(
    (notif: InAppNotification) => {
      const toastId = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const newToast: ToastItem = {
        ...notif,
        toastId
      };

      setToasts((prev) => {
        // Max 3 stacked toasts at once
        const next = [newToast, ...prev];
        if (next.length > 3) {
          const removed = next.slice(3);
          removed.forEach((r) => {
            const timer = toastTimersRef.current.get(r.toastId);
            if (timer) clearTimeout(timer);
            toastTimersRef.current.delete(r.toastId);
          });
          return next.slice(0, 3);
        }
        return next;
      });

      // Auto dismiss after 8 seconds
      const timer = setTimeout(() => {
        handleDismissToast(toastId);
      }, 8000);
      toastTimersRef.current.set(toastId, timer);
    },
    [handleDismissToast]
  );

  const handleToastItemClick = useCallback(
    (notif: InAppNotification) => {
      // Mark read
      apiFetch(`/api/notifications/${notif.id}/read`, { method: 'PATCH' }).catch(() => {});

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
    },
    [navigate, user]
  );

  // Close dropdown on outside click or Escape
  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setIsProfileOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const handleLogout = () => {
    setIsProfileOpen(false);
    logout();
    navigate('/login');
  };

  const handleUpdatePassword = () => {
    setIsProfileOpen(false);
    navigate('/change-password');
  };

  const getPageTitle = () => {
    const path = location.pathname;
    if (path.includes('/notifications')) return 'Notifications';
    if (path.includes('/clerk1/tenders') || path.includes('/clerk2/tenders') || path.includes('/clerk3/tenders'))
      return 'Tender Management';
    if (path.includes('/dashboard')) return 'Dashboard';
    if (path.includes('/records')) return 'Records Management';
    if (path.includes('/categories')) return 'Category Management';
    if (path.includes('/departments')) return 'Department Management';
    if (path.includes('/tec-staff')) return 'Staff';
    if (path.includes('/bidders')) return 'Supplier Management';
    if (path.includes('/bid-opening')) return 'BEC Committee';
    if (path.includes('/users')) return 'User Management';
    if (path.includes('/audit-log')) return 'Audit Log';
    if (path.includes('/export')) return 'Export Data';
    return 'Tender Management';
  };

  return (
    <header className="h-[56px] bg-white border-b border-slate-200 flex items-center justify-between px-3 sm:px-4 lg:px-6 sticky top-0 z-40">
      {/* Left side – menu button and title */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <button
          onClick={onMenuClick}
          className="lg:hidden p-1.5 text-slate-600 hover:bg-slate-100 rounded-lg min-w-[38px] min-h-[38px] flex items-center justify-center flex-shrink-0"
          aria-label="Open menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        <h1 className="text-[18px] sm:text-[20px] font-semibold text-slate-800 leading-none truncate">
          {getPageTitle()}
        </h1>
      </div>

      {/* Right side – notifications and profile */}
      <div className="flex items-center gap-2 sm:gap-2.5 flex-shrink-0">
        {/* Notification Bell */}
        <NotificationBell onNewNotification={handleIncomingNotification} />

        {/* Profile button */}
        <div ref={profileRef} className="relative">
          <button
            type="button"
            onClick={() => setIsProfileOpen(!isProfileOpen)}
            className="flex items-center gap-1.5 sm:gap-2 rounded-lg px-2 py-1 hover:bg-slate-50 transition-colors min-h-[38px]"
            aria-expanded={isProfileOpen}
            aria-haspopup="menu"
          >
            <div className="hidden sm:flex items-center gap-1.5" title={`Signed in as ${name}`}>
              <span className="px-2 py-0.5 text-[13px] font-semibold rounded-full bg-[#FFF1C2] text-[#7A5600] border border-[#e6c99b]">
                {getRoleBadgeLabel(user?.role)}
              </span>
            </div>
            <div className="w-8 h-8 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center flex-shrink-0">
              <User className="w-4 h-4" />
            </div>
            <ChevronDown
              className={`w-3.5 h-3.5 text-slate-400 transition-transform ${isProfileOpen ? 'rotate-180' : ''}`}
            />
          </button>

          {isProfileOpen && (
            <div
              className="absolute right-0 top-full mt-2 w-[260px] max-w-[90vw] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg p-2 z-50 animate-in fade-in zoom-in-95 duration-150"
              role="menu"
            >
              {/* Top section */}
              <div className="px-2 py-2 flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center flex-shrink-0">
                  <User className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[14px] font-semibold text-slate-800 truncate leading-tight">
                      {name}
                    </span>
                    <span className="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-[#FFF1C2] text-[#7A5600] border border-[#FFE08A] leading-tight">
                      {getRoleBadgeLabel(user?.role)}
                    </span>
                  </div>
                  {email && (
                    <p className="text-[12px] text-slate-500 truncate mt-0.5" title={email}>
                      {email}
                    </p>
                  )}
                </div>
              </div>

              {/* Divider */}
              <div className="my-1 border-t border-slate-100" />

              {/* Menu items */}
              <div className="space-y-0.5">
                <button
                  type="button"
                  onClick={handleUpdatePassword}
                  className="flex items-center gap-2 w-full px-2.5 py-1.5 text-[13px] text-slate-700 hover:bg-slate-100 rounded-lg transition-colors font-medium text-left"
                >
                  <KeyRound className="w-4 h-4 text-slate-500" />
                  <span>Update Password</span>
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex items-center gap-2 w-full px-2.5 py-1.5 text-[13px] text-red-600 hover:bg-red-50 rounded-lg transition-colors font-medium text-left"
                >
                  <LogOut className="w-4 h-4 text-red-600" />
                  <span>Logout</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Top-Right Popup Notifications */}
      <NotificationToasts
        toasts={toasts}
        onDismiss={handleDismissToast}
        onItemClick={handleToastItemClick}
      />
    </header>
  );
}
