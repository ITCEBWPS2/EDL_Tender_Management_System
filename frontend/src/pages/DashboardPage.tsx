import { useState, useEffect, useMemo } from 'react';
import {
  FileText,
  Clock,
  CheckCircle,
  AlertCircle,
  Search,
  MessageSquare,
  PieChart as PieChartIcon,
  BarChart3,
  Layers,
  Activity,
  LucideIcon,
} from 'lucide-react';
import { KpiCard, KpiColor } from '../components/dashboard/KpiCard';
import { ChartCard, DashboardPeriod } from '../components/dashboard/ChartCard';
import { PieChart } from '../components/dashboard/PieChart';
import { MaroonBarChart } from '../components/dashboard/MaroonBarChart';
import { apiFetch } from '../utils/api';

interface StatusConfigItem {
  key: string;
  label: string;
  icon: LucideIcon;
  color: KpiColor;
  hexColor: string;
  caption: string;
  match: (rawStatus: string) => boolean;
}

export const STATUS_CONFIG: StatusConfigItem[] = [
  {
    key: 'under_evaluation',
    label: 'Under Evaluation',
    icon: Clock,
    color: 'amber',
    hexColor: '#D97706',
    caption: 'Requires attention',
    match: (s) => (s.includes('evaluation') || s.includes('evacuation')) && !s.includes('re-evaluation') && !s.includes('re evaluation'),
  },
  {
    key: 'awarded',
    label: 'Awarded',
    icon: CheckCircle,
    color: 'green',
    hexColor: '#10B981',
    caption: 'Steady progress',
    match: (s) => s === 'awarded',
  },
  {
    key: 'retender',
    label: 'Retender',
    icon: Clock,
    color: 'navy',
    hexColor: '#EAB308',
    caption: 'Action required',
    match: (s) => s === 'retender',
  },
  {
    key: 're_evaluation',
    label: 'Re evaluation',
    icon: Clock,
    color: 'teal',
    hexColor: '#14B8A6',
    caption: 'In progress',
    match: (s) => s.includes('re-evaluation') || s.includes('re evaluation'),
  },
  {
    key: 'rejected',
    label: 'Rejected',
    icon: AlertCircle,
    color: 'purple',
    hexColor: '#8B5CF6',
    caption: 'Total count',
    match: (s) => s === 'reject' || s === 'rejected',
  },
  {
    key: 'doc_review',
    label: 'Doc Review',
    icon: Search,
    color: 'blue',
    hexColor: '#3B82F6',
    caption: 'Documentation',
    match: (s) => s === 'doc review',
  },
  {
    key: 'negotiation',
    label: 'Negotiation',
    icon: MessageSquare,
    color: 'amber',
    hexColor: '#F97316',
    caption: 'Clarifications',
    match: (s) => s.includes('negotiate') || s.includes('clarification'),
  },
  {
    key: 'cancel',
    label: 'Cancel',
    icon: AlertCircle,
    color: 'red',
    hexColor: '#EF4444',
    caption: 'Withdrawn',
    match: (s) => s.includes('cancel'),
  },
  {
    key: 'close',
    label: 'Close',
    icon: CheckCircle,
    color: 'maroon',
    hexColor: '#7A0A18',
    caption: 'Finalized',
    match: (s) => s.includes('close'),
  },
];

interface AgingBucket {
  range: string;
  count: number;
  percentage: number;
  status: string;
  color: string;
}

interface DashboardStatsResponse {
  period: string;
  totalRecords: number;
  thisMonthCount: number;
  lastMonthCount: number;
  statusCounts: Array<{ status: string; count: number }>;
  categoryDistribution: Array<{ categoryId: string; name: string; count: number }>;
  monthlyVolume: Array<{ month: string; count: number }>;
  aging: AgingBucket[];
}

export function DashboardPage() {
  const [period, setPeriod] = useState<DashboardPeriod>('all_time');
  const [stats, setStats] = useState<DashboardStatsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const res = await apiFetch(`/api/dashboard/stats?period=${encodeURIComponent(period)}`);
        if (!res.ok) {
          throw new Error('Failed to load dashboard statistics from server');
        }
        const data = await res.json();
        setStats(data);
      } catch (err: any) {
        console.error('Failed to load dashboard data', err);
        setError(err.message || 'Failed to load dashboard data');
      } finally {
        setIsLoading(false);
      }
    };
    loadData();
  }, [period]);

  const { statusCardCounts, unknownCount, pieData, barData, categoryData, totalTrend } = useMemo(() => {
    if (!stats) {
      return {
        statusCardCounts: new Map<string, number>(),
        unknownCount: 0,
        pieData: [],
        barData: [],
        categoryData: [],
        totalTrend: '0% vs last month',
      };
    }

    const counts = new Map<string, number>();
    STATUS_CONFIG.forEach((cfg) => counts.set(cfg.key, 0));
    let unknown = 0;

    for (const item of stats.statusCounts || []) {
      const norm = String(item.status || '').trim().toLowerCase();
      const matched = norm ? STATUS_CONFIG.find((cfg) => cfg.match(norm)) : undefined;
      if (matched) {
        counts.set(matched.key, (counts.get(matched.key) || 0) + item.count);
      } else {
        unknown += item.count;
      }
    }

    const pie = STATUS_CONFIG.map((cfg) => ({
      name: cfg.label,
      value: counts.get(cfg.key) || 0,
      color: cfg.hexColor,
    })).sort((a, b) => b.value - a.value);

    if (unknown > 0) {
      pie.push({ name: 'Unknown', value: unknown, color: '#9CA3AF' });
    }

    const monthly = (stats.monthlyVolume || []).map((m) => ({
      label: m.month,
      value: m.count,
    }));

    const categories = (stats.categoryDistribution || []).map((c) => ({
      label: c.name,
      value: c.count,
    }));

    let trend = '0% vs last month';
    if (stats.lastMonthCount > 0) {
      const pct = Math.round(((stats.thisMonthCount - stats.lastMonthCount) / stats.lastMonthCount) * 100);
      trend = `${pct >= 0 ? '+' : ''}${pct}% vs last month`;
    }

    return {
      statusCardCounts: counts,
      unknownCount: unknown,
      pieData: pie,
      barData: monthly,
      categoryData: categories,
      totalTrend: trend,
    };
  }, [stats]);

  if (isLoading && !stats) {
    return (
      <div className="space-y-5 p-2">
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div key={idx} className="h-28 rounded-[16px] bg-white/80 animate-pulse border border-slate-200" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="h-80 rounded-[16px] bg-white/80 animate-pulse border border-slate-200" />
          <div className="h-80 rounded-[16px] bg-white/80 animate-pulse border border-slate-200" />
        </div>
      </div>
    );
  }

  const total = stats?.totalRecords || 0;
  const totalCaption = unknownCount > 0 ? `${totalTrend} · ${unknownCount} without status` : totalTrend;

  return (
    <div className="relative w-full min-[2200px]:max-w-[2000px] min-[2200px]:mx-auto min-w-0 bg-white/80 backdrop-blur-[2px] rounded-[16px] p-2.5 space-y-3 overflow-hidden">
      {error && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-600 rounded-lg text-[13px]">
          {error}
        </div>
      )}

      {/* KPI Cards: 5 per row on wide screens (2 rows of 5), 3 on medium, 2 on small, 1 below 480px */}
      <div className="grid grid-cols-1 min-[480px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
        <KpiCard
          title="Total Tenders"
          value={total}
          icon={FileText}
          color="maroon"
          trend={totalCaption}
        />
        {STATUS_CONFIG.map((cfg) => (
          <KpiCard
            key={cfg.key}
            title={cfg.label}
            value={statusCardCounts.get(cfg.key) || 0}
            icon={cfg.icon}
            color={cfg.color}
            trend={cfg.caption}
          />
        ))}
      </div>

      {/* 2x2 Chart Grid: equal width & fixed height (320px lg, 340px xl) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 auto-rows-[320px] xl:auto-rows-[340px]">
        <ChartCard
          title="Record Status Distribution"
          icon={PieChartIcon}
          period={period}
          onPeriodChange={setPeriod}
        >
          {pieData.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-sm text-slate-400">
              No data for this period
            </div>
          ) : (
            <div className="flex-1 w-full min-h-0">
              <PieChart data={pieData} />
            </div>
          )}
        </ChartCard>

        <ChartCard
          title="Monthly Record Volume"
          icon={BarChart3}
          period={period}
          onPeriodChange={setPeriod}
        >
          {barData.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-sm text-slate-400">
              No data for this period
            </div>
          ) : (
            <div className="flex-1 w-full min-h-0">
              <MaroonBarChart
                data={barData}
                orientation="vertical"
                height={250}
                hideZeroLabels
                ariaLabel="Monthly Record Volume"
              />
            </div>
          )}
        </ChartCard>

        <ChartCard
          title="Category Wise Distribution"
          icon={Layers}
          period={period}
          onPeriodChange={setPeriod}
        >
          {categoryData.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-sm text-slate-400">
              No data for this period
            </div>
          ) : (
            <div className="flex-1 w-full min-h-0 overflow-y-auto pr-1">
              <MaroonBarChart
                data={categoryData}
                orientation={
                  categoryData.length > 8 || categoryData.some((c) => c.label.length > 14)
                    ? 'horizontal'
                    : 'vertical'
                }
                height={250}
                ariaLabel="Category Wise Distribution"
              />
            </div>
          )}
        </ChartCard>

        <ChartCard
          title="Pending Records Aging Analysis"
          icon={Activity}
          period={period}
          onPeriodChange={setPeriod}
        >
          <div className="flex-1 flex flex-col min-h-0 overflow-x-auto">
            <table className="w-full h-full text-xs text-left border-collapse">
              <thead className="bg-slate-100 text-slate-700 border-b border-slate-200">
                <tr className="h-10">
                  <th className="px-3 py-2 font-semibold">Aging Period</th>
                  <th className="px-3 py-2 font-semibold text-right">Count</th>
                  <th className="px-3 py-2 font-semibold text-right">Percentage</th>
                  <th className="px-3 py-2 font-semibold text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(stats?.aging || []).map((row, idx) => (
                  <tr
                    key={row.range}
                    className={`min-h-[44px] ${idx % 2 === 1 ? 'bg-slate-50/60' : 'bg-white'}`}
                  >
                    <td className="px-3 py-2.5 font-medium text-slate-800 align-middle">{row.range}</td>
                    <td className="px-3 py-2.5 text-right font-semibold text-slate-900 align-middle">{row.count}</td>
                    <td className="px-3 py-2.5 text-right text-slate-600 align-middle">{row.percentage}%</td>
                    <td className="px-3 py-2.5 text-center align-middle">
                      <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-medium ${row.color}`}>
                        {row.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="pt-2.5 mt-auto border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
              <span className="font-semibold text-slate-700">
                Total pending: {(stats?.aging || []).reduce((sum, r) => sum + r.count, 0)}
              </span>
              <span>Updated just now</span>
            </div>
          </div>
        </ChartCard>
      </div>

      {/* Subtle bottom maroon wave decoration (hidden on print and small screens) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 80"
        className="hidden md:block print:hidden absolute bottom-0 left-0 w-full h-12 pointer-events-none opacity-10"
        preserveAspectRatio="none"
      >
        <path
          d="M0,48 C360,90 1080,10 1440,56 L1440,80 L0,80 Z"
          fill="#8B0A1A"
        />
      </svg>
    </div>
  );
}
