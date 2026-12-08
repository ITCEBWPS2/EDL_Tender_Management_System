import React from 'react';
import { LucideIcon } from 'lucide-react';

export type DashboardPeriod = 'all_time' | 'this_year' | 'last_year' | 'last_6_months';

interface ChartCardProps {
  title: string;
  icon: LucideIcon;
  period: DashboardPeriod;
  onPeriodChange: (period: DashboardPeriod) => void;
  children: React.ReactNode;
  className?: string;
}

export function ChartCard({
  title,
  icon: Icon,
  period,
  onPeriodChange,
  children,
  className = '',
}: ChartCardProps) {
  return (
    <div
      className={`h-full bg-white rounded-[16px] shadow-[0_4px_14px_rgba(0,0,0,0.08)] border border-slate-100 overflow-hidden flex flex-col ${className}`}
    >
      <div
        className="h-[38px] shrink-0 px-3.5 flex items-center justify-between gap-3"
        style={{ background: 'linear-gradient(135deg, #8B0A1A 0%, #B3122A 100%)' }}
      >
        <div className="flex items-center gap-2 text-white min-w-0">
          <Icon className="w-4 h-4 shrink-0" />
          <h3 className="text-[14px] font-bold truncate">{title}</h3>
        </div>
        <select
          aria-label={`${title} period`}
          value={period}
          onChange={(e) => onPeriodChange(e.target.value as DashboardPeriod)}
          className="h-[28px] px-2.5 rounded-full bg-white text-slate-800 text-[12px] font-medium border border-white/30 focus:outline-none focus:ring-2 focus:ring-[#F2B01E] cursor-pointer"
        >
          <option value="all_time">All Time</option>
          <option value="this_year">This Year</option>
          <option value="last_year">Last Year</option>
          <option value="last_6_months">Last 6 Months</option>
        </select>
      </div>
      <div className="px-3.5 pt-2.5 pb-3 flex-1 min-h-0 overflow-hidden flex flex-col">{children}</div>
    </div>
  );
}
