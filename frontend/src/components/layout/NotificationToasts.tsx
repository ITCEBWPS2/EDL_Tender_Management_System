import { useState } from 'react';
import {
  X,
  ExternalLink,
  CheckCircle2,
  FileText,
  Shield,
  RotateCcw,
  Mail,
  Info
} from 'lucide-react';
import { InAppNotification } from './NotificationBell';

export interface ToastItem extends InAppNotification {
  toastId: string;
  autoDismissTimer?: any;
}

interface NotificationToastsProps {
  toasts: ToastItem[];
  onDismiss: (toastId: string) => void;
  onItemClick: (notif: InAppNotification) => void;
}

export function NotificationToasts({ toasts, onDismiss, onItemClick }: NotificationToastsProps) {
  const [, setPausedIds] = useState<Set<string>>(new Set());

  const handleMouseEnter = (id: string) => {
    setPausedIds((prev) => new Set(prev).add(id));
  };

  const handleMouseLeave = (id: string) => {
    setPausedIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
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

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed top-16 right-4 sm:right-6 z-[9999] flex flex-col gap-2.5 max-w-[360px] w-full pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((toast) => (
        <div
          key={toast.toastId}
          onMouseEnter={() => handleMouseEnter(toast.toastId)}
          onMouseLeave={() => handleMouseLeave(toast.toastId)}
          className="pointer-events-auto bg-white rounded-2xl shadow-2xl border border-slate-200/90 p-3.5 sm:p-4 flex items-start gap-3 transition-all duration-200 transform translate-y-0 motion-safe:animate-in motion-safe:slide-in-from-right motion-safe:duration-200 hover:shadow-xl"
        >
          {/* Icon */}
          <div className="p-2 rounded-xl bg-slate-50 flex-shrink-0 mt-0.5 border border-slate-100">
            {getTypeIcon(toast.type)}
          </div>

          {/* Details */}
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-1">
              <h5 className="text-xs font-bold text-slate-900 leading-tight truncate">
                {toast.title}
              </h5>
              <button
                type="button"
                onClick={() => onDismiss(toast.toastId)}
                className="text-slate-400 hover:text-slate-600 p-0.5 -mr-1 -mt-1 rounded-md"
                aria-label="Dismiss notification"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {toast.tenderNumber && (
              <span className="inline-block mt-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-blue-50 text-blue-700 border border-blue-200">
                {toast.tenderNumber}
              </span>
            )}

            <p className="text-xs text-slate-600 line-clamp-2 mt-1 leading-snug">
              {toast.message}
            </p>

            {/* View Action button */}
            <div className="mt-2.5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  onItemClick(toast);
                  onDismiss(toast.toastId);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-[#8B0A2B] hover:bg-[#6B0720] text-white shadow-xs transition-colors"
              >
                <span>View</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
