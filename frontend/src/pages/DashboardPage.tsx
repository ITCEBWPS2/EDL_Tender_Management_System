import { useState, useEffect } from 'react';
import { FileText, Clock, CheckCircle, AlertCircle } from 'lucide-react';
import { KpiCard } from '../components/dashboard/KpiCard';
import { PieChart } from '../components/dashboard/PieChart';
import { BarChart } from '../components/dashboard/BarChart';
import { AgingTable } from '../components/dashboard/AgingTable';
import { Record as TmsRecord } from '../utils/types';
import { apiFetch } from '../utils/api';

export function DashboardPage() {
  const [records, setRecords] = useState<TmsRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const res = await apiFetch('/api/records');
        if (!res.ok) {
          throw new Error('Failed to load dashboard records from server');
        }
        const data = await res.json();
        setRecords(Array.isArray(data) ? data : []);
      } catch (err: any) {
        console.error('Failed to load dashboard data', err);
        setError(err.message || 'Failed to load dashboard data');
      } finally {
        setIsLoading(false);
      }
    };
    loadData();
  }, []);

  // Calculate KPIs
  const total = records.length;
  const underEvaluation = records.filter(r => {
    const s = (r.status || '').toString().toLowerCase();
    return s.includes('evaluation') || s.includes('evacuation');
  }).length;
  const awarded = records.filter(r => (r.status || '').toString().toLowerCase() === 'awarded').length;
  const retender = records.filter(r => (r.status || '').toString().toLowerCase() === 'retender').length;
  const reEvaluation = records.filter(r => (r.status || '').toString().toLowerCase().includes('re-evaluation')).length;

  // Rejected card now includes Cancel and Close
  const rejectCount = records.filter(r => {
    const s = (r.status || '').toString().toLowerCase();
    return s === 'reject' || s === 'rejected';
  }).length;
  const cancelCount = records.filter(r => (r.status || '').toString().toLowerCase().includes('cancel')).length;
  const closeCount = records.filter(r => (r.status || '').toString().toLowerCase().includes('close')).length;
  const rejectedTotal = rejectCount + cancelCount + closeCount;

  const rejectedBreakdown = [
    { label: 'Rejected', value: rejectCount },
    { label: 'Cancelled', value: cancelCount },
    { label: 'Closed', value: closeCount }
  ];

  // Pie Chart Data
  const statusCounts = records.reduce((acc, record) => {
    acc[record.status] = (acc[record.status] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);
  const pieData = Object.entries(statusCounts).map(([name, value]) => ({
    name,
    value: Number(value)
  }));

  // Bar Chart Data
  const barData = [
    { name: 'Total Records', value: total }
  ];

  // Aging Data
  const pendingRecords = records.filter(r => (r.status as string) === 'Under Evaluation' || (r.status as string) === 'Under Evacuation');
  const agingData = [{
    range: '0-30',
    count: pendingRecords.filter(r => (r.delay || 0) <= 30).length,
    color: 'bg-green-100 text-green-800'
  }, {
    range: '31-60',
    count: pendingRecords.filter(r => (r.delay || 0) > 30 && (r.delay || 0) <= 60).length,
    color: 'bg-yellow-100 text-yellow-800'
  }, {
    range: '61-90',
    count: pendingRecords.filter(r => (r.delay || 0) > 60 && (r.delay || 0) <= 90).length,
    color: 'bg-orange-100 text-orange-800'
  }, {
    range: '90+',
    count: pendingRecords.filter(r => (r.delay || 0) > 90).length,
    color: 'bg-red-100 text-red-800'
  }];

  if (isLoading) {
    return <div className="flex items-center justify-center p-12 h-full">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
    </div>;
  }
  return <div className="space-y-4 sm:space-y-5">
      {error && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-600 rounded-lg text-[13px]">
          {error}
        </div>
      )}
      {/* KPI Grid - Responsive:
          >= 1280px: 6 cards in ONE row (xl:grid-cols-6)
          1024 - 1279px: 3 cards per row x 2 rows (lg:grid-cols-3)
          768 - 1023px: 3 cards per row (md:grid-cols-3)
          < 768px: 2 cards per row (grid-cols-2), 1 per row under 400px (max-[400px]:grid-cols-1)
      */}
      <div className="grid grid-cols-2 max-[400px]:grid-cols-1 md:grid-cols-3 xl:grid-cols-6 gap-3.5 sm:gap-4">
        <KpiCard title="Total Records" value={total} icon={FileText} color="blue" trend="+12% from last month" />
        <KpiCard title="Under Evaluation" value={underEvaluation} icon={Clock} color="amber" trend="Requires attention" />
        <KpiCard title="Awarded" value={awarded} icon={CheckCircle} color="green" trend="Steady progress" />
        <KpiCard title="Retender" value={retender} icon={Clock} color="amber" trend="Action required" />
        <KpiCard title="Re evaluation" value={reEvaluation} icon={Clock} color="amber" trend="In progress" />
        <KpiCard
          title="Rejected"
          value={rejectedTotal}
          icon={AlertCircle}
          color="red"
          trend="Total count"
          breakdown={rejectedBreakdown}
        />
      </div>

      {/* Charts Section:
          >= 1024px: 2 equal-width cards side by side (lg:grid-cols-2)
          < 1024px: stacked (grid-cols-1)
      */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
        <div className="bg-white p-4 sm:p-5 rounded-xl shadow-sm border border-slate-200 flex flex-col justify-between h-[280px] sm:h-[295px]">
          <h3 className="text-[16px] font-semibold text-slate-900 mb-2">
            Record Status Distribution
          </h3>
          <div className="flex-1 w-full min-h-0">
            <PieChart data={pieData} />
          </div>
        </div>
        <div className="bg-white p-4 sm:p-5 rounded-xl shadow-sm border border-slate-200 flex flex-col justify-between h-[280px] sm:h-[295px]">
          <h3 className="text-[16px] font-semibold text-slate-900 mb-2">
            Monthly Record Volume
          </h3>
          <div className="flex-1 w-full min-h-0">
            <BarChart data={barData} />
          </div>
        </div>
      </div>

      {/* Aging Section */}
      <div className="bg-white p-4 sm:p-5 rounded-xl shadow-sm border border-slate-200">
        <h3 className="text-[16px] font-semibold text-slate-900 mb-3">
          Pending Records Aging Analysis
        </h3>
        <AgingTable data={agingData} />
      </div>
    </div>;
}
