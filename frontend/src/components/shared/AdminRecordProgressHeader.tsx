import { CheckCircle2, Circle, AlertCircle } from 'lucide-react';
import { RecordCompletion, PartDetail, PartStatus } from '../../utils/partCompletion';
import { WorkflowStageBadgeComponent } from './WorkflowStepper';

interface AdminRecordProgressHeaderProps {
  tenderNumber: string;
  stage?: string;
  completion: RecordCompletion;
  activeTab: 'part1' | 'part2' | 'part3';
  onTabChange?: (tab: 'part1' | 'part2' | 'part3') => void;
  lastUpdatedBy?: {
    part1?: { name: string; date?: string | Date };
    part2?: { name: string; date?: string | Date };
    part3?: { name: string; date?: string | Date };
  };
}

export function AdminRecordProgressHeader({
  tenderNumber,
  stage = 'clerk1_pending',
  completion,
  activeTab,
  onTabChange,
  lastUpdatedBy
}: AdminRecordProgressHeaderProps) {
  const { overall, part1, part2, part3 } = completion;

  const parts = [
    { id: 'part1' as const, detail: part1, defaultOwner: 'Clerk 1', title: 'Part 1: Tender Info' },
    { id: 'part2' as const, detail: part2, defaultOwner: 'Clerk 2', title: 'Part 2: Bidder & Award' },
    { id: 'part3' as const, detail: part3, defaultOwner: 'Clerk 3', title: 'Part 3: Bonds & Status' }
  ];

  const getStatusBadge = (status: PartStatus) => {
    switch (status) {
      case 'completed':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
            <span>Completed</span>
          </span>
        );
      case 'in_progress':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#FEF9C3] text-[#A16207] border border-[#FDE047]">
            <span className="w-2 h-2 rounded-full bg-yellow-500 animate-pulse" />
            <span>In Progress</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#FEF9C3] text-[#A16207] border border-[#FDE047]">
            <Circle className="w-2.5 h-2.5 text-yellow-600" />
            <span>Not Filled</span>
          </span>
        );
    }
  };

  const getStepIcon = (status: PartStatus) => {
    switch (status) {
      case 'completed':
        return (
          <div className="w-8 h-8 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-md ring-4 ring-emerald-100">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        );
      case 'in_progress':
        return (
          <div className="w-8 h-8 rounded-full bg-yellow-500 text-white flex items-center justify-center shadow-md ring-4 ring-yellow-100">
            <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
          </div>
        );
      default:
        return (
          <div className="w-8 h-8 rounded-full bg-yellow-400 text-yellow-900 flex items-center justify-center ring-4 ring-yellow-100">
            <Circle className="w-4 h-4 text-yellow-800" />
          </div>
        );
    }
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-6">
      {/* Top row: Tender identifier + Stage badge + Overall completion numbers */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-5">
        <div>
          <span className="text-[11px] uppercase tracking-wider font-bold text-slate-400 block mb-1">
            Tender Record Completion
          </span>
          <div className="flex items-center gap-3 flex-wrap">
            <h2 className="text-xl font-black text-slate-900 tracking-tight">
              {tenderNumber || 'New Tender'}
            </h2>
            <WorkflowStageBadgeComponent stage={stage} size="sm" />
          </div>
        </div>

        {/* Overall progress indicator */}
        <div className="sm:text-right min-w-[220px]">
          <div className="flex items-center justify-between sm:justify-end gap-2 mb-1.5">
            <span className="text-xs font-semibold text-slate-600">
              {overall.completedParts} of {overall.totalParts} parts completed
            </span>
            <span className="text-xs font-bold text-[#8B0A2B]">
              ({overall.percentage}%)
            </span>
          </div>
          {/* Progress bar */}
          <div className="w-full sm:w-56 h-2.5 bg-slate-100 rounded-full overflow-hidden border border-slate-200/80">
            <div
              className={`h-full transition-all duration-500 rounded-full ${
                overall.isFullyCompleted
                  ? 'bg-emerald-500'
                  : 'bg-yellow-500'
              }`}
              style={{ width: `${overall.percentage}%` }}
            />
          </div>
        </div>
      </div>

      {/* 3-Step Completion Stepper */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {parts.map((p) => {
          const isActive = activeTab === p.id;
          const updated = lastUpdatedBy?.[p.id];

          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onTabChange && onTabChange(p.id)}
              className={`p-4 rounded-xl border text-left transition-all duration-200 flex flex-col justify-between ${
                isActive
                  ? 'bg-[#FFF6E5]/70 border-[#8B0A2B] shadow-sm ring-1 ring-[#8B0A2B]/30'
                  : 'bg-slate-50/70 border-slate-200 hover:bg-slate-100/70'
              }`}
            >
              <div className="flex items-start justify-between gap-3 mb-3">
                <div className="flex items-center gap-3">
                  {getStepIcon(p.detail.status)}
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">
                      {p.title}
                    </h4>
                    <span className="text-xs font-semibold text-slate-500">
                      Owner: {p.defaultOwner}
                    </span>
                  </div>
                </div>
                {getStatusBadge(p.detail.status)}
              </div>

              <div className="space-y-1.5 pt-2 border-t border-slate-200/60 text-xs">
                <div className="flex items-center justify-between text-slate-600">
                  <span>Fields filled:</span>
                  <span className="font-semibold text-slate-800">
                    {p.detail.filledCount} / {p.detail.requiredCount}
                  </span>
                </div>

                {updated && updated.name && (
                  <p className="text-[11px] text-slate-400 line-clamp-1 italic">
                    Last updated by <strong className="text-slate-600 font-medium">{updated.name}</strong>
                    {updated.date ? ` on ${new Date(updated.date).toLocaleDateString('en-GB')}` : ''}
                  </p>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface PartStatusBannerProps {
  partDetail: PartDetail;
  onChipClick?: (fieldLabel: string) => void;
  className?: string;
}

export function PartStatusBanner({
  partDetail,
  onChipClick,
  className = ''
}: PartStatusBannerProps) {
  const isCompleted = partDetail.status === 'completed';

  if (isCompleted) {
    return (
      <div className={`p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-center gap-3 shadow-sm ${className}`}>
        <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
        <div className="text-sm font-semibold">
          {partDetail.ownerLabel} section is fully completed ({partDetail.filledCount} of {partDetail.requiredCount} required fields filled).
        </div>
      </div>
    );
  }

  return (
    <div className={`p-4 rounded-xl bg-yellow-50/90 border border-yellow-200 text-yellow-950 space-y-2 shadow-sm ${className}`}>
      <div className="flex items-center gap-2.5">
        <AlertCircle className="w-5 h-5 text-yellow-600 flex-shrink-0" />
        <div className="text-sm font-bold">
          Not completed: {partDetail.filledCount} of {partDetail.requiredCount} required fields filled
        </div>
      </div>

      {partDetail.missingFields.length > 0 && (
        <div className="flex items-center gap-2 flex-wrap pt-1 pl-7">
          <span className="text-xs text-yellow-800 font-medium">Missing:</span>
          {partDetail.missingFields.map((field) => (
            <button
              key={field}
              type="button"
              onClick={() => onChipClick && onChipClick(field)}
              className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-white border border-yellow-300 text-yellow-900 shadow-xs hover:bg-yellow-100/60 hover:border-yellow-400 transition-colors cursor-pointer"
              title={`Click to focus ${field}`}
            >
              <span>{field}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
