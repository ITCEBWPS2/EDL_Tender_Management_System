import { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  PieChart as RechartsPieChart,
  Pie,
  Cell,
  Tooltip,
} from 'recharts';

export interface PieDatum {
  name: string;
  value: number;
  color?: string;
}

interface PieChartProps {
  data: PieDatum[];
}

export function PieChart({ data }: PieChartProps) {
  const [hiddenNames, setHiddenNames] = useState<Set<string>>(new Set());

  const visibleSlices = useMemo(
    () =>
      data
        .filter((d) => d.value > 0 && !hiddenNames.has(d.name))
        .sort((a, b) => b.value - a.value),
    [data, hiddenNames]
  );

  const total = useMemo(
    () => visibleSlices.reduce((sum, d) => sum + d.value, 0),
    [visibleSlices]
  );

  const fullTotal = useMemo(
    () => data.reduce((sum, d) => sum + d.value, 0),
    [data]
  );

  const toggleSlice = (name: string) => {
    setHiddenNames((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };

  return (
    <div className="w-full h-full flex flex-col sm:flex-row items-center gap-4 min-h-0">
      <div className="relative w-full sm:w-1/2 h-[200px] sm:h-full min-h-[180px]">
        <ResponsiveContainer width="100%" height="100%">
          <RechartsPieChart>
            <Pie
              data={visibleSlices}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius="58%"
              outerRadius="85%"
              paddingAngle={2}
              minAngle={3}
              cornerRadius={4}
            >
              {visibleSlices.map((entry) => (
                <Cell key={entry.name} fill={entry.color || '#9CA3AF'} stroke="none" />
              ))}
            </Pie>
            <Tooltip
              formatter={(value: any, name: any) => {
                const num = Number(value) || 0;
                const pct = total > 0 ? ((num / total) * 100).toFixed(1) : '0.0';
                return [`${num} (${pct}%)`, name];
              }}
            />
          </RechartsPieChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-2xl font-bold text-slate-900 leading-none">{total}</span>
          <span className="text-[11px] font-medium text-slate-500 mt-1">Total</span>
        </div>
      </div>

      {/* Legend */}
      <div className="w-full sm:w-1/2 grid grid-cols-1 xl:grid-cols-2 gap-x-3 gap-y-1.5 text-xs overflow-y-auto max-h-[220px]">
        {data.map((item) => {
          const isHidden = hiddenNames.has(item.name);
          const pct = fullTotal > 0 ? ((item.value / fullTotal) * 100).toFixed(1) : '0.0';
          return (
            <button
              key={item.name}
              type="button"
              onClick={() => toggleSlice(item.name)}
              className={`flex items-center justify-between gap-2 text-left px-1.5 py-0.5 rounded hover:bg-slate-50 transition-opacity ${
                isHidden || item.value === 0 ? 'opacity-45' : 'opacity-100'
              }`}
            >
              <span className="flex items-center gap-1.5 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: item.color || '#9CA3AF' }}
                />
                <span className="text-slate-700 truncate">{item.name}</span>
              </span>
              <span className="font-bold text-slate-900 shrink-0">
                {item.value} <span className="font-normal text-slate-500">({pct}%)</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
