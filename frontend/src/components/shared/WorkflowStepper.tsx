import { ReactNode } from 'react';
import { Clock, CheckCircle2, RotateCcw, AlertCircle } from 'lucide-react';

export type WorkflowStage = 'clerk1_pending' | 'clerk2_pending' | 'clerk3_pending' | 'completed';

export function getWorkflowStageLabel(stage?: string): string {
  switch (stage) {
    case 'clerk1_pending':
      return 'Clerk 1 Pending';
    case 'clerk2_pending':
      return 'Clerk 2 Pending';
    case 'clerk3_pending':
      return 'Clerk 3 Pending';
    case 'completed':
      return 'Completed';
    default:
      return 'Clerk 1 Pending';
  }
}

export function getWorkflowStageBadge(stage?: string): { label: string; bg: string; text: string; dot: string; border: string } {
  switch (stage) {
    case 'clerk1_pending':
      return {
        label: 'Clerk 1 Pending',
        bg: 'bg-amber-50',
        text: 'text-amber-800',
        dot: 'bg-amber-500',
        border: 'border-amber-200'
      };
    case 'clerk2_pending':
      return {
        label: 'Clerk 2 Pending',
        bg: 'bg-blue-50',
        text: 'text-blue-800',
        dot: 'bg-blue-500',
        border: 'border-blue-200'
      };
    case 'clerk3_pending':
      return {
        label: 'Clerk 3 Pending',
        bg: 'bg-purple-50',
        text: 'text-purple-800',
        dot: 'bg-purple-500',
        border: 'border-purple-200'
      };
    case 'completed':
      return {
        label: 'Completed',
        bg: 'bg-emerald-50',
        text: 'text-emerald-800',
        dot: 'bg-emerald-600',
        border: 'border-emerald-200'
      };
    default:
      return {
        label: 'Clerk 1 Pending',
        bg: 'bg-slate-50',
        text: 'text-slate-700',
        dot: 'bg-slate-400',
        border: 'border-slate-200'
      };
  }
}

interface WorkflowStageBadgeComponentProps {
  stage?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function WorkflowStageBadgeComponent({ stage, size = 'md', className = '' }: WorkflowStageBadgeComponentProps) {
  const badge = getWorkflowStageBadge(stage);
  const sizeClasses = size === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-bold uppercase tracking-wider border ${sizeClasses} ${badge.bg} ${badge.text} ${badge.border} ${className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} />
      <span>{badge.label}</span>
    </span>
  );
}

/**
 * 3-step progress stepper (1: Clerk 1, 2: Clerk 2, 3: Clerk 3, Completed)
 */
interface WorkflowStepperProps {
  currentStage?: string;
  onReturn?: () => void;
  onReopen?: () => void;
  canManage?: boolean;
}

export function WorkflowStepper({
  currentStage = 'clerk1_pending',
  onReturn,
  onReopen,
  canManage = false
}: WorkflowStepperProps) {
  const getStepStatus = (stepIndex: number) => {
    // stepIndex: 1 = Clerk 1, 2 = Clerk 2, 3 = Clerk 3
    if (currentStage === 'completed') return 'completed';
    if (stepIndex === 1) {
      if (currentStage === 'clerk1_pending') return 'current';
      return 'completed';
    }
    if (stepIndex === 2) {
      if (currentStage === 'clerk1_pending') return 'upcoming';
      if (currentStage === 'clerk2_pending') return 'current';
      return 'completed';
    }
    if (stepIndex === 3) {
      if (currentStage === 'clerk3_pending') return 'current';
      if (currentStage === 'completed') return 'completed';
      return 'upcoming';
    }
    return 'upcoming';
  };

  const steps = [
    { num: 1, label: 'Clerk 1', desc: 'Tender Details' },
    { num: 2, label: 'Clerk 2', desc: 'Bidder & Agreement' },
    { num: 3, label: 'Clerk 3', desc: 'Bonds & Status' }
  ];

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <Clock className="w-5 h-5 text-[#8B0A2B]" />
          <h3 className="font-bold text-slate-900 text-sm">Sequential Workflow Stage</h3>
        </div>
        <div className="flex items-center gap-2">
          <WorkflowStageBadgeComponent stage={currentStage} />
          {canManage && currentStage !== 'clerk1_pending' && currentStage !== 'completed' && onReturn && (
            <button
              type="button"
              onClick={onReturn}
              className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Return to Previous Clerk</span>
            </button>
          )}
          {canManage && currentStage === 'completed' && onReopen && (
            <button
              type="button"
              onClick={onReopen}
              className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-purple-800 bg-purple-50 hover:bg-purple-100 border border-purple-200 rounded-lg transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reopen Record</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
        {steps.map((st) => {
          const status = getStepStatus(st.num);
          const isCurrent = status === 'current';
          const isCompleted = status === 'completed';

          return (
            <div
              key={st.num}
              className={`flex items-start gap-3 p-3 rounded-lg border transition-all ${
                isCurrent
                  ? 'bg-[#FFF6E5]/70 border-[#8B0A2B] shadow-sm'
                  : isCompleted
                  ? 'bg-emerald-50/60 border-emerald-200'
                  : 'bg-slate-50/60 border-slate-200 opacity-60'
              }`}
            >
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs flex-shrink-0 ${
                  isCurrent
                    ? 'bg-gradient-to-r from-[#8B0A2B] to-[#A50D32] text-white shadow-sm'
                    : isCompleted
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-200 text-slate-600'
                }`}
              >
                {isCompleted ? <CheckCircle2 className="w-4 h-4" /> : st.num}
              </div>
              <div className="flex-1 min-w-0 leading-tight">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-slate-800 uppercase tracking-wider">{st.label}</span>
                  {isCurrent && (
                    <span className="text-[10px] font-bold text-[#8B0A2B] uppercase tracking-wider">In Progress</span>
                  )}
                  {isCompleted && (
                    <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider">Done</span>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-0.5 truncate">{st.desc}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Stage timeline history list
 */
interface WorkflowHistoryTimelineProps {
  history?: Array<{
    id?: string;
    stage: string;
    action: string;
    byName?: string;
    byEmail?: string;
    role?: string;
    note?: string;
    at: string | Date;
  }>;
}

export function WorkflowHistoryTimeline({ history = [] }: WorkflowHistoryTimelineProps) {
  if (!history || history.length === 0) {
    return null;
  }

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 space-y-4">
      <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
        <Clock className="w-5 h-5 text-slate-600" />
        <h3 className="font-bold text-slate-900 text-sm">Workflow Timeline & Stage History</h3>
      </div>

      <div className="space-y-3">
        {history
          .slice()
          .reverse()
          .map((item, idx) => {
            const isCompleted = item.action === 'completed';
            const isReturned = item.action === 'returned';
            const isReopened = item.action === 'reopened';

            return (
              <div
                key={idx}
                className="flex items-start gap-3 p-3 bg-slate-50/80 rounded-lg border border-slate-200 text-xs"
              >
                <div
                  className={`w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 ${
                    isCompleted
                      ? 'bg-emerald-100 text-emerald-700'
                      : isReturned || isReopened
                      ? 'bg-amber-100 text-amber-700'
                      : 'bg-blue-100 text-blue-700'
                  }`}
                >
                  {isCompleted ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : isReturned || isReopened ? (
                    <RotateCcw className="w-3.5 h-3.5" />
                  ) : (
                    <Clock className="w-3.5 h-3.5" />
                  )}
                </div>

                <div className="flex-1 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-slate-800 uppercase tracking-wide">
                      {item.action.toUpperCase()} • {getWorkflowStageLabel(item.stage)}
                    </span>
                    <span className="text-slate-400 font-mono text-[11px]">
                      {item.at ? new Date(item.at).toLocaleString() : '—'}
                    </span>
                  </div>

                  <div className="text-slate-600">
                    <span className="font-medium text-slate-700">{item.byName || item.byEmail || 'System'}</span>{' '}
                    <span className="text-slate-400">({item.role || 'user'})</span>
                  </div>

                  {item.note && (
                    <p className="p-2 bg-white rounded border border-slate-200 text-slate-700 italic mt-1">
                      "{item.note}"
                    </p>
                  )}
                </div>
              </div>
            );
          })}
      </div>
    </div>
  );
}

/**
 * Top warning banner when a record is not at the current clerk's stage
 */
interface WorkflowStageBannerProps {
  userRole?: string;
  stage?: string;
  actionMessage?: ReactNode;
}

export function WorkflowStageBanner({ userRole, stage = 'clerk1_pending', actionMessage }: WorkflowStageBannerProps) {
  const isClerk1 = userRole === 'clerk1';
  const isClerk2 = userRole === 'clerk2';
  const isClerk3 = userRole === 'clerk3';

  let bannerText = '';
  let bannerType: 'waiting' | 'submitted' | 'completed' = 'waiting';

  if (stage === 'completed') {
    bannerText = 'This tender record has been finalized and completed (read-only).';
    bannerType = 'completed';
  } else if (isClerk1) {
    if (stage !== 'clerk1_pending') {
      bannerText = 'You have submitted this record. It is currently being processed by subsequent clerks (read-only).';
      bannerType = 'submitted';
    }
  } else if (isClerk2) {
    if (stage === 'clerk1_pending') {
      bannerText = 'Waiting for Clerk 1 to finish Tender Details before this record can be edited.';
      bannerType = 'waiting';
    } else if (stage !== 'clerk2_pending') {
      bannerText = 'You have submitted this record to Clerk 3 (read-only).';
      bannerType = 'submitted';
    }
  } else if (isClerk3) {
    if (stage === 'clerk1_pending' || stage === 'clerk2_pending') {
      bannerText = `Waiting for ${stage === 'clerk1_pending' ? 'Clerk 1' : 'Clerk 2'} to complete their section before you can edit.`;
      bannerType = 'waiting';
    } else if (stage !== 'clerk3_pending') {
      bannerText = 'You have completed this record (read-only).';
      bannerType = 'submitted';
    }
  }

  if (!bannerText) return null;

  return (
    <div
      className={`p-4 rounded-xl border flex items-center justify-between gap-3 shadow-sm ${
        bannerType === 'completed'
          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
          : bannerType === 'submitted'
          ? 'bg-blue-50 border-blue-200 text-blue-900'
          : 'bg-amber-50 border-amber-200 text-amber-900'
      }`}
    >
      <div className="flex items-center gap-3">
        <AlertCircle
          className={`w-5 h-5 flex-shrink-0 ${
            bannerType === 'completed'
              ? 'text-emerald-600'
              : bannerType === 'submitted'
              ? 'text-blue-600'
              : 'text-amber-600'
          }`}
        />
        <div className="text-sm font-semibold">{bannerText}</div>
      </div>
      {actionMessage && <div>{actionMessage}</div>}
    </div>
  );
}
