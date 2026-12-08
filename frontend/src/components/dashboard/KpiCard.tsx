import type { ComponentType } from 'react';
import { useState } from 'react';

export type KpiColor = 'blue' | 'green' | 'amber' | 'red' | 'maroon' | 'navy' | 'purple' | 'teal';

interface KpiCardProps {
  title: string;
  value: string | number;
  icon: ComponentType<any>;
  trend?: string;
  color?: KpiColor;
  breakdown?: { label: string; value: number }[];
  onClick?: () => void;
}

const GRADIENT_MAP: Record<KpiColor, { bg: string; wave: string }> = {
  maroon: { bg: 'linear-gradient(135deg, #8B0A1A 0%, #B3122A 100%)', wave: '#8B0A1A' },
  navy: { bg: 'linear-gradient(135deg, #1E3A8A 0%, #2563EB 100%)', wave: '#1E3A8A' },
  blue: { bg: 'linear-gradient(135deg, #2563EB 0%, #3B82F6 100%)', wave: '#2563EB' },
  green: { bg: 'linear-gradient(135deg, #059669 0%, #10B981 100%)', wave: '#059669' },
  amber: { bg: 'linear-gradient(135deg, #D97706 0%, #F59E0B 100%)', wave: '#D97706' },
  red: { bg: 'linear-gradient(135deg, #DC2626 0%, #EF4444 100%)', wave: '#DC2626' },
  purple: { bg: 'linear-gradient(135deg, #7C3AED 0%, #8B5CF6 100%)', wave: '#7C3AED' },
  teal: { bg: 'linear-gradient(135deg, #0D9488 0%, #14B8A6 100%)', wave: '#0D9488' },
};

export function KpiCard({
  title,
  value,
  icon: Icon,
  trend,
  color = 'blue',
  breakdown,
  onClick,
}: KpiCardProps) {
  const [showPopup, setShowPopup] = useState(false);
  const palette = GRADIENT_MAP[color] || GRADIENT_MAP.blue;

  const trendColor =
    trend && trend.startsWith('+')
      ? 'text-emerald-600'
      : trend && trend.startsWith('-')
      ? 'text-red-600'
      : 'text-slate-500';

  return (
    <div
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={(e) => {
        if (onClick && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onClick();
        }
      }}
      className={`bg-white rounded-[14px] px-3.5 py-2.5 min-h-[76px] shadow-[0_4px_14px_rgba(0,0,0,0.08)] border border-slate-100 relative overflow-hidden group transition-all duration-200 flex items-center gap-3 ${
        onClick ? 'cursor-pointer hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-[#8B0A1A]' : 'cursor-default'
      } ${showPopup ? 'z-[100]' : 'z-10'}`}
      onMouseEnter={() => setShowPopup(true)}
      onMouseLeave={() => setShowPopup(false)}
    >
      {/* Left 38px round gradient icon */}
      <div
        className="w-[38px] h-[38px] rounded-full flex items-center justify-center shrink-0 text-white shadow-sm"
        style={{ background: palette.bg }}
      >
        <Icon className="w-[18px] h-[18px]" />
      </div>

      {/* Right content */}
      <div className="min-w-0 flex-1 relative z-10">
        <p title={title} className="text-[12px] font-medium text-slate-600 truncate leading-snug">{title}</p>
        <h3 className="text-[22px] font-bold text-slate-900 leading-tight mt-0.5">{value}</h3>
        {trend && <p className={`text-[11px] font-medium mt-0.5 truncate ${trendColor}`}>{trend}</p>}
      </div>

      {/* Bottom-right pale wave SVG (15% opacity) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 120 48"
        className="absolute bottom-0 right-0 w-12 h-6 pointer-events-none opacity-15"
        preserveAspectRatio="none"
      >
        <path
          d="M0 36 C 30 12, 60 44, 120 14 L 120 48 L 0 48 Z"
          fill={palette.wave}
        />
      </svg>

      {showPopup && breakdown && breakdown.length > 0 && (
        <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 w-52 bg-slate-900 text-white p-4 rounded-xl shadow-2xl text-xs ring-1 ring-white/20 z-50">
          <div className="space-y-2 relative">
            {breakdown.map((item, idx) => (
              <div key={idx} className="flex justify-between items-center">
                <span className="text-slate-300 font-medium">{item.label}:</span>
                <span className="font-bold text-white text-sm">{item.value}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
