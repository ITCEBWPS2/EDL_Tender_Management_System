import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, Edit2, Plus, ArrowRight } from 'lucide-react';
import { DataTable } from '../../components/shared/DataTable';
import { Button } from '../../components/ui/Button';
import { Record as TmsRecord } from '../../utils/types';
import { apiFetch } from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { getClerkLevel } from '../../utils/rolePath';
import { WorkflowStageBadgeComponent } from '../../components/shared/WorkflowStepper';
import { formatDate } from '../../utils/date';
import { formatBondTypeDisplay } from '../../utils/bidSecurity';

export function ClerkDashboard() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [records, setRecords] = useState<TmsRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const clerkLevel = getClerkLevel(user?.role);

  useEffect(() => {
    const loadRecords = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const res = await apiFetch('/api/records');
        if (!res.ok) {
          throw new Error('Failed to load tender records');
        }
        const data = await res.json();
        setRecords(Array.isArray(data) ? data : []);
      } catch (err: any) {
        console.error('Clerk dashboard load error:', err);
        setError(err.message || 'Failed to load records');
      } finally {
        setIsLoading(false);
      }
    };
    loadRecords();
  }, []);

  // Format date helper: standard dd/mm/yyyy
  // (formatDate imported from utils/date handles string, ISO, Date without timezone shifting)

  // -------------------------------------------------------------
  // CLERK 2 DASHBOARD
  // -------------------------------------------------------------
  if (clerkLevel === 2) {
    const clerk2Columns = [
      {
        header: 'Tender No',
        accessorKey: 'tenderNumber' as keyof TmsRecord,
        cell: (record: TmsRecord) => (
          <span className="font-semibold text-slate-900 whitespace-nowrap">
            {record.tenderNumber}
          </span>
        )
      },
      {
        header: 'Stage',
        accessorKey: 'workflowStage' as keyof TmsRecord,
        cell: (record: TmsRecord) => (
          <WorkflowStageBadgeComponent
            stage={record.workflowStage || (record as any).workflow_stage || 'clerk1_pending'}
            size="sm"
          />
        )
      },
      {
        header: 'PL Code',
        accessorKey: 'plCode' as keyof TmsRecord,
        cell: (record: TmsRecord) => (
          <span className="font-mono text-sm font-medium text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
            {(record.plCode || (record as any).pl_code || '—').toUpperCase()}
          </span>
        )
      },
      {
        header: 'Unit',
        accessorKey: 'relevantTo' as keyof TmsRecord,
        cell: (record: TmsRecord) => (
          <span className="text-slate-700 text-sm whitespace-nowrap">
            {record.relevantTo || '—'}
          </span>
        )
      },
      {
        header: 'Category',
        accessorKey: 'category' as keyof TmsRecord,
        cell: (record: TmsRecord) => (
          <span className="text-slate-700 text-sm whitespace-nowrap">
            {record.category || '—'}
          </span>
        )
      },
      {
        header: 'Status',
        accessorKey: 'status' as keyof TmsRecord,
        cell: (record: TmsRecord) => (
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 whitespace-nowrap">
            {record.status || 'Under Evaluation'}
          </span>
        )
      },
      {
        header: 'Actions',
        accessorKey: 'id' as keyof TmsRecord,
        cell: (record: TmsRecord) => (
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => navigate(`/clerk/clerk2/tenders?tenderId=${record.id}`)}
              className="flex items-center gap-1 text-xs text-[#8B0A2B] border-[#8B0A2B]/30 hover:bg-[#FFF6E5]"
            >
              <Edit2 className="w-3.5 h-3.5" /> Manage
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => navigate(`/clerk/records/view/${record.id}`)}
              className="flex items-center gap-1 text-xs text-slate-600 hover:text-slate-900"
              title="View Details"
            >
              <Eye className="w-3.5 h-3.5" />
            </Button>
          </div>
        )
      }
    ];

    return (
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2
                className="text-[22px] font-bold text-white tracking-tight"
                style={{ textShadow: '0 1px 6px rgba(0,0,0,0.55)' }}
              >
                Clerk 2 Dashboard
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-purple-100 text-purple-800 border border-purple-200">
                Role: Clerk 2
              </span>
            </div>
            <p
              className="text-white/80 text-[13px] mt-0.5"
              style={{ textShadow: '0 1px 4px rgba(0,0,0,0.4)' }}
            >
              Tender manage, supplier assignment & category items workflow
            </p>
          </div>

          <div>
            <Button
              onClick={() => navigate('/clerk/clerk2/tenders')}
              leftIcon={<Plus className="w-4 h-4" />}
            >
              Manage Tender
            </Button>
          </div>
        </div>

        {/* Tender Table */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900">
              Assigned Tender Records
            </h3>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/clerk/records')}
            >
              View Full Records
            </Button>
          </div>

          <DataTable
            data={records}
            columns={clerk2Columns}
            searchKey="tenderNumber"
            searchPlaceholder="Search tenders by tender number..."
            emptyMessage="No tenders available to manage"
          />
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------
  // CLERK 3 DASHBOARD
  // -------------------------------------------------------------
  if (clerkLevel === 3) {
    const clerk3Columns = [
      {
        header: 'Tender No',
        accessorKey: 'tenderNumber' as keyof TmsRecord,
        cell: (record: TmsRecord) => (
          <span className="font-semibold text-slate-900 whitespace-nowrap">
            {record.tenderNumber}
          </span>
        )
      },
      {
        header: 'Stage',
        accessorKey: 'workflowStage' as keyof TmsRecord,
        cell: (record: TmsRecord) => (
          <WorkflowStageBadgeComponent
            stage={record.workflowStage || (record as any).workflow_stage || 'clerk1_pending'}
            size="sm"
          />
        )
      },
      {
        header: 'PL Code',
        accessorKey: 'plCode' as keyof TmsRecord,
        cell: (record: TmsRecord) => (
          <span className="font-mono text-sm font-medium text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
            {(record.plCode || (record as any).pl_code || '—').toUpperCase()}
          </span>
        )
      },
      {
        header: 'Bid Bond',
        accessorKey: 'bidBondNumber' as keyof TmsRecord,
        cell: (record: TmsRecord) => (
          <span className="text-slate-800 text-sm font-medium whitespace-nowrap">
            {record.bidBondNumber
              ? `${record.bidBondNumber} (${formatBondTypeDisplay(record.bidBondType, record.bidBondBank) || 'Bank'})`
              : '—'}
          </span>
        )
      },
      {
        header: 'Performance Bond',
        accessorKey: 'performanceBondNumber' as keyof TmsRecord,
        cell: (record: TmsRecord) => (
          <span className="text-slate-800 text-sm font-medium whitespace-nowrap">
            {record.performanceBondNumber
              ? `${record.performanceBondNumber} (${formatBondTypeDisplay(record.performanceBondType, record.performanceBondBank) || 'Bank'})`
              : '—'}
          </span>
        )
      },
      {
        header: 'Status',
        accessorKey: 'status' as keyof TmsRecord,
        cell: (record: TmsRecord) => (
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 whitespace-nowrap">
            {record.status || 'Under Evaluation'}
          </span>
        )
      },
      {
        header: 'Actions',
        accessorKey: 'id' as keyof TmsRecord,
        cell: (record: TmsRecord) => (
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => navigate(`/clerk/clerk3/records/add?tenderId=${record.id}`)}
              className="flex items-center gap-1 text-xs text-[#8B0A2B] border-[#8B0A2B]/30 hover:bg-[#FFF6E5]"
            >
              <Edit2 className="w-3.5 h-3.5" /> Record Bonds
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => navigate(`/clerk/records/view/${record.id}`)}
              className="flex items-center gap-1 text-xs text-slate-600 hover:text-slate-900"
              title="View Details"
            >
              <Eye className="w-3.5 h-3.5" />
            </Button>
          </div>
        )
      }
    ];

    return (
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2
                className="text-[22px] font-bold text-white tracking-tight"
                style={{ textShadow: '0 1px 6px rgba(0,0,0,0.55)' }}
              >
                Clerk 3 Dashboard
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FFF1C2] text-[#7A5600] border border-[#FFE08A]">
                Role: Clerk 3
              </span>
            </div>
            <p
              className="text-white/80 text-[13px] mt-0.5"
              style={{ textShadow: '0 1px 4px rgba(0,0,0,0.4)' }}
            >
              Bid bond, performance bond securities, evaluation status and remarks
            </p>
          </div>

          <div>
            <Button
              onClick={() => navigate('/clerk/clerk3/records/add')}
              leftIcon={<Plus className="w-4 h-4" />}
            >
              Add New Record
            </Button>
          </div>
        </div>

        {/* Tender Table */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900">
              Tender Records & Securities
            </h3>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/clerk/records')}
            >
              View Full Records
            </Button>
          </div>

          <DataTable
            data={records}
            columns={clerk3Columns}
            searchKey="tenderNumber"
            searchPlaceholder="Search tenders by tender number..."
            emptyMessage="No tenders available"
          />
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------
  // CLERK 4+ PLACEHOLDER DASHBOARDS
  // -------------------------------------------------------------
  if (clerkLevel && clerkLevel > 3) {
    return (
      <div className="space-y-6 max-w-5xl mx-auto">
        {/* Placeholder banner */}
        <div className="bg-white rounded-2xl p-8 border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-xl">
              C{clerkLevel}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-2xl font-bold text-slate-900">
                  Clerk {clerkLevel} Dashboard
                </h2>
                <span className="px-3 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200">
                  Clerk {clerkLevel} dashboard – coming soon
                </span>
              </div>
              <p className="text-slate-500 text-sm mt-1">
                Role assigned: <span className="font-semibold text-slate-700">{user?.role}</span> ({user?.email})
              </p>
            </div>
          </div>

          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-slate-600 text-sm leading-relaxed">
            The customized workflow and dashboard views for <strong>Clerk {clerkLevel}</strong> are currently being prepared for upcoming releases.
            Your account retains standard Clerk operational access to tender records, categories, units, staff, bidders, and committees via the sidebar navigation.
          </div>

          {/* Quick Links */}
          <div className="pt-4 border-t border-slate-100">
            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
              Standard Access Shortcuts
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <button
                onClick={() => navigate('/clerk/records')}
                className="flex items-center justify-between p-3 rounded-lg border border-slate-200 bg-white hover:border-[#8B0A2B] hover:text-[#8B0A2B] text-sm font-medium text-slate-700 transition-colors text-left"
              >
                <span>Tender Records</span>
                <ArrowRight className="w-4 h-4 text-slate-400" />
              </button>
              <button
                onClick={() => navigate('/clerk/categories')}
                className="flex items-center justify-between p-3 rounded-lg border border-slate-200 bg-white hover:border-[#8B0A2B] hover:text-[#8B0A2B] text-sm font-medium text-slate-700 transition-colors text-left"
              >
                <span>Categories</span>
                <ArrowRight className="w-4 h-4 text-slate-400" />
              </button>
              <button
                onClick={() => navigate('/clerk/departments')}
                className="flex items-center justify-between p-3 rounded-lg border border-slate-200 bg-white hover:border-[#8B0A2B] hover:text-[#8B0A2B] text-sm font-medium text-slate-700 transition-colors text-left"
              >
                <span>Units</span>
                <ArrowRight className="w-4 h-4 text-slate-400" />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------
  // CLERK 1 DASHBOARD
  // -------------------------------------------------------------
  const clerk1Columns = [
    {
      header: 'Tender No',
      accessorKey: 'tenderNumber' as keyof TmsRecord,
      cell: (record: TmsRecord) => (
        <span className="font-semibold text-slate-900 whitespace-nowrap">
          {record.tenderNumber}
        </span>
      )
    },
    {
      header: 'Stage',
      accessorKey: 'workflowStage' as keyof TmsRecord,
      cell: (record: TmsRecord) => (
        <WorkflowStageBadgeComponent
          stage={record.workflowStage || (record as any).workflow_stage || 'clerk1_pending'}
          size="sm"
        />
      )
    },
    {
      header: 'PL Code',
      accessorKey: 'plCode' as keyof TmsRecord,
      cell: (record: TmsRecord) => (
        <span className="font-mono text-sm font-medium text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
          {(record.plCode || (record as any).pl_code || '—').toUpperCase()}
        </span>
      )
    },
    {
      header: 'Unit',
      accessorKey: 'relevantTo' as keyof TmsRecord,
      cell: (record: TmsRecord) => (
        <span className="text-slate-700 text-sm whitespace-nowrap">
          {record.relevantTo || '—'}
        </span>
      )
    },
    {
      header: 'Category',
      accessorKey: 'category' as keyof TmsRecord,
      cell: (record: TmsRecord) => (
        <span className="text-slate-700 text-sm whitespace-nowrap">
          {record.category || '—'}
        </span>
      )
    },
    {
      header: 'Bid Closing Date',
      accessorKey: 'bidClosingDate' as keyof TmsRecord,
      cell: (record: TmsRecord) => (
        <span className="text-slate-600 text-sm whitespace-nowrap">
          {formatDate(record.bidClosingDate)}
        </span>
      )
    },
    {
      header: 'Status',
      accessorKey: 'status' as keyof TmsRecord,
      cell: (record: TmsRecord) => (
        <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 whitespace-nowrap">
          {record.status || 'Under Evaluation'}
        </span>
      )
    },
    {
      header: 'Actions',
      accessorKey: 'id' as keyof TmsRecord,
      cell: (record: TmsRecord) => (
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => navigate(`/clerk/clerk1/tenders/edit/${record.id}`)}
            className="flex items-center gap-1 text-xs text-blue-700 border-blue-300 hover:bg-blue-50"
          >
            <Edit2 className="w-3.5 h-3.5" /> Edit
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => navigate(`/clerk/records/view/${record.id}`)}
            className="flex items-center gap-1 text-xs text-slate-600 hover:text-slate-900"
            title="View Details"
          >
            <Eye className="w-3.5 h-3.5" />
          </Button>
        </div>
      )
    }
  ];

  return (
    <div className="space-y-4">
      {/* Header with Title and "Add New Tender" Button */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2
              className="text-[22px] font-bold text-white tracking-tight"
              style={{ textShadow: '0 1px 6px rgba(0,0,0,0.55)' }}
            >
              Clerk 1 Dashboard
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-100 text-blue-800 border border-blue-200">
              Role: Clerk 1
            </span>
          </div>
          <p
            className="text-white/80 text-[13px] mt-0.5"
            style={{ textShadow: '0 1px 4px rgba(0,0,0,0.4)' }}
          >
            Tender entry and record management workspace
          </p>
        </div>

        <div>
          <Button
            onClick={() => navigate('/clerk/clerk1/tenders/add')}
            leftIcon={<Plus className="w-4 h-4" />}
            size="md"
          >
            Add New Tender
          </Button>
        </div>
      </div>

      {/* Tenders Table */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-slate-800">Tender Records</h3>
          <span className="text-[13px] text-slate-500 font-medium">
            {records.length} tenders available
          </span>
        </div>

        <DataTable
          data={records}
          columns={clerk1Columns}
          searchKey="tenderNumber"
          searchPlaceholder="Search by Tender Number..."
          isLoading={isLoading}
          error={error}
          emptyMessage="No tender records found. Click 'Add New Tender' to create your first record."
        />
      </div>
    </div>
  );
}
