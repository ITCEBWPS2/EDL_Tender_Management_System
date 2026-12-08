import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  LabelList,
} from 'recharts';

export const CHART_BAR_GRADIENT = {
  top: '#B3122A',
  bottom: '#7A0A18',
  hover: '#C41E3A',
} as const;

export interface MaroonBarItem {
  label: string;
  value: number;
}

interface MaroonBarChartProps {
  data: MaroonBarItem[];
  orientation?: 'vertical' | 'horizontal';
  height?: number;
  ariaLabel?: string;
  hideZeroLabels?: boolean;
  onBarClick?: (item: MaroonBarItem) => void;
}

export function MaroonBarChart({
  data,
  orientation = 'vertical',
  height = 260,
  ariaLabel = 'Bar chart',
  hideZeroLabels = false,
  onBarClick,
}: MaroonBarChartProps) {
  const total = useMemo(
    () => data.reduce((sum, item) => sum + (Number(item.value) || 0), 0),
    [data]
  );

  const gradientId = useMemo(
    () => `maroonBarGrad_${Math.random().toString(36).slice(2, 9)}`,
    []
  );

  const chartHeight =
    orientation === 'horizontal'
      ? Math.max(height, data.length * 24 + 20)
      : height;

  const renderTooltip = ({ active, payload }: any) => {
    if (!active || !payload || !payload.length) return null;
    const item = payload[0].payload as MaroonBarItem;
    const pct = total > 0 ? ((item.value / total) * 100).toFixed(1) : '0.0';
    return (
      <div className="bg-white px-3 py-2 rounded-lg shadow-md border border-slate-200 text-xs">
        <div className="font-semibold text-slate-900">{item.label}</div>
        <div className="text-slate-600 mt-0.5">
          {item.value.toLocaleString()} ({pct}%)
        </div>
      </div>
    );
  };

  if (orientation === 'horizontal') {
    return (
      <div
        aria-label={ariaLabel}
        className="w-full overflow-y-auto"
        style={{ maxHeight: data.length > 14 ? 448 : undefined }}
      >
        <ResponsiveContainer width="100%" height={chartHeight}>
          <BarChart
            data={data}
            layout="vertical"
            margin={{ top: 8, right: 40, left: 10, bottom: 8 }}
          >
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor={CHART_BAR_GRADIENT.bottom} />
                <stop offset="100%" stopColor={CHART_BAR_GRADIENT.top} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E2E8F0" />
            <XAxis
              type="number"
              tick={{ fontSize: 11, fill: '#64748B' }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              type="category"
              dataKey="label"
              width={130}
              interval={0}
              tick={{ fontSize: 11, fill: '#334155' }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(val: string) =>
                val.length > 18 ? `${val.slice(0, 17)}…` : val
              }
            />
            <Tooltip content={renderTooltip} cursor={{ fill: 'rgba(139, 10, 26, 0.06)' }} />
            <Bar
              dataKey="value"
              fill={`url(#${gradientId})`}
              radius={[0, 6, 6, 0]}
              barSize={14}
              animationDuration={400}
              onClick={(entry: any) => onBarClick && entry && onBarClick(entry)}
              className={onBarClick ? 'cursor-pointer' : undefined}
            >
              <LabelList
                dataKey="value"
                position="right"
                style={{ fontSize: 11, fontWeight: 700, fill: '#1F2937' }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    );
  }

  return (
    <div aria-label={ariaLabel} className="w-full">
      <ResponsiveContainer width="100%" height={height}>
        <BarChart
          data={data}
          margin={{ top: 22, right: 12, left: -12, bottom: 8 }}
          barCategoryGap="35%"
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={CHART_BAR_GRADIENT.top} />
              <stop offset="100%" stopColor={CHART_BAR_GRADIENT.bottom} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
          <XAxis
            dataKey="label"
            interval={0}
            tick={{ fontSize: 11, fill: '#374151' }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 11, fill: '#64748B' }}
            axisLine={false}
            tickLine={false}
            allowDecimals={false}
          />
          <Tooltip content={renderTooltip} cursor={{ fill: 'rgba(139, 10, 26, 0.06)' }} />
          <Bar
            dataKey="value"
            fill={`url(#${gradientId})`}
            radius={[6, 6, 0, 0]}
            maxBarSize={32}
            animationDuration={400}
            onClick={(entry: any) => onBarClick && entry && onBarClick(entry)}
            className={onBarClick ? 'cursor-pointer' : undefined}
          >
            <LabelList
              dataKey="value"
              position="top"
              formatter={(v: any) => (hideZeroLabels && Number(v) === 0 ? '' : v)}
              style={{ fontSize: 12, fontWeight: 700, fill: '#1F2937' }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
