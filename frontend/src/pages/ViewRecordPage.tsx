import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, FileText, Users, Shield, Building2, Info, Clock, CheckCircle2, ClipboardList } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Record as TmsRecord } from '../utils/types';
import { apiFetch } from '../utils/api';
import { RecordDocumentsSection } from '../components/records/RecordDocumentsSection';
import { useAuth } from '../context/AuthContext';
import { useRolePath, getClerkLevel } from '../utils/rolePath';
import { can } from '../config/permissions';
import { normalizeRole } from '../config/roles';
import { WorkflowStepper, WorkflowHistoryTimeline } from '../components/shared/WorkflowStepper';
import { AdminRecordProgressHeader } from '../components/shared/AdminRecordProgressHeader';
import { getPartCompletion } from '../utils/partCompletion';
import { BecEmailLogCard } from '../components/records/BecEmailLogCard';
import { getBidderFormType, resolveBidderTenderType } from '../config/bidderFormType';
import { getOpeningSheetLabel } from '../config/categoryOpeningSheetMap';
import { BidTimeSchedule } from '../components/clerk/BidTimeSchedule';
import { normalizeTimeScheduleInput } from '../config/timeScheduleConfig';
import { BidBondTabs } from '../components/clerk/BidBondTabs';
import { normalizeBidBondsFromTender } from '../utils/mapSheetBidderToBidBond';
import { formatBondTypeDisplay, resolveBondTypeAndBank } from '../utils/bidSecurity';

export function ViewRecordPage() {
  const navigate = useNavigate();
  const { path } = useRolePath();
  const { user } = useAuth();
  const { id } = useParams();
  const [record, setRecord] = useState<TmsRecord | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeBidBondTabIndex, setActiveBidBondTabIndex] = useState(0);

  const isStandardUser = normalizeRole(user?.role) === 'procurement' || normalizeRole(user?.role) === 'user';
  const isClerk1 = getClerkLevel(user?.role) === 1;
  const canDeleteDocuments = can(user?.role, 'documents', 'delete');
  const canUploadDocuments = can(user?.role, 'documents', 'add');
  const canEdit = can(user?.role, 'records', 'edit');

  useEffect(() => {
    const loadRecord = async (silent = false) => {
      if (!silent) {
        setIsLoading(true);
        setError(null);
      }
      try {
        const res = await apiFetch(`/api/records/${id}`);
        if (!res.ok) {
          throw new Error('Failed to fetch tender record details');
        }
        const data = await res.json();
        setRecord({ ...data, id: data._id || data.id });
      } catch (err: any) {
        if (!silent) {
          console.error('Failed to load record', err);
          setError(err.message || 'Failed to load tender record');
        }
      } finally {
        if (!silent) {
          setIsLoading(false);
        }
      }
    };
    loadRecord(false);
    const onFocus = () => loadRecord(true);
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [id]);

  const formatDate = (dateStr: string | Date | undefined) => {
    if (!dateStr) return '—';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return '—';
      return d.toLocaleDateString('en-GB', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
    } catch {
      return '—';
    }
  };

  const InfoBlock = ({ label, value, icon: Icon }: { label: string; value: string | number | undefined; icon?: any }) => (
    <div className="flex flex-col space-y-1">
      <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
        {Icon && <Icon className="w-3.5 h-3.5" />}
        {label}
      </span>
      <span className="text-sm font-bold text-slate-800 break-words">{value || 'N/A'}</span>
    </div>
  );

  const SectionTitle = ({ title, icon: Icon }: { title: string; icon: any }) => (
    <h3 className="text-lg font-bold text-slate-900 mb-6 flex items-center gap-2 pb-3 border-b border-slate-100">
      <Icon className="w-5 h-5 text-[#bd5d2a]" />
      {title}
    </h3>
  );

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#bd5d2a]"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-5xl mx-auto p-8 text-center bg-white rounded-xl shadow-sm border border-red-200">
        <h2 className="text-xl font-bold text-red-600 mb-2">Error Loading Record</h2>
        <p className="text-slate-600 mb-4">{error}</p>
        <Button onClick={() => navigate(path('/records'))}>Back to Records</Button>
      </div>
    );
  }

  if (!record) {
    return (
      <div className="max-w-5xl mx-auto p-8 text-center bg-white rounded-xl shadow-sm border border-slate-200">
        <h2 className="text-xl font-bold text-slate-800">Record not found</h2>
        <Button onClick={() => navigate(path('/records'))} className="mt-4">Back to Records</Button>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto h-[calc(100vh-140px)] flex flex-col">
      {/* Header */}
      <div className="flex-shrink-0 flex items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate(path('/records'))} className="p-2 hover:bg-white/20 text-white rounded-full transition-colors backdrop-blur-sm">
            <ArrowLeft className="w-5 h-5 text-white" />
          </button>
          <div>
            <div className="flex items-center gap-3">
              <h2
                className="text-2xl font-black text-white leading-tight"
                style={{ textShadow: '0 1px 6px rgba(0,0,0,0.55)' }}
              >
                {record.tenderNumber}
              </h2>
              <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest bg-white shadow-sm ring-1 ring-slate-200 text-slate-600`}>
                {record.status}
              </span>
            </div>
            <p
              className="text-white/80 font-medium"
              style={{ textShadow: '0 1px 4px rgba(0,0,0,0.4)' }}
            >
              {record.category} • {record.relevantTo}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => navigate(`/clerk/clerk1/tenders/${record.id}/bec-letter`)}
            className="bg-white/50 backdrop-blur-sm border-[#bd5d2a]/30 text-[#bd5d2a] hover:bg-[#bd5d2a]/10"
            leftIcon={<FileText className="w-4 h-4 text-[#bd5d2a]" />}
          >
            BEC Letter
          </Button>
          {isClerk1 && (
            <Button
              variant="outline"
              onClick={() => navigate(`/clerk/clerk1/tenders/${record.id}/opening-sheet`)}
              className="bg-white/50 backdrop-blur-sm border-[#bd5d2a]/30 text-[#bd5d2a] hover:bg-[#bd5d2a]/10"
              leftIcon={<ClipboardList className="w-4 h-4 text-[#bd5d2a]" />}
            >
              Opening Sheet
            </Button>
          )}
          {canEdit && (
            <Button variant="outline" onClick={() => navigate(path(`/records/edit/${record.id}`))} className="bg-white/50 backdrop-blur-sm">
              Edit Record
            </Button>
          )}
          <Button onClick={() => navigate(path('/records'))}>
            Close View
          </Button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar space-y-6">
        {/* 3-Part Completion Progress Header Card */}
        {(() => {
          const comp = record.completion || getPartCompletion(record);
          return (
            <AdminRecordProgressHeader
              tenderNumber={record.tenderNumber}
              stage={record.workflowStage || (record as any).workflow_stage || 'clerk1_pending'}
              completion={comp}
              activeTab="part1"
              lastUpdatedBy={{
                part1: (record as any)?.updatedAt ? { name: 'Clerk 1', date: (record as any).updatedAt } : undefined,
                part2: record.approvedDate ? { name: 'Clerk 2', date: record.approvedDate } : undefined,
                part3: record.bidBondNumber ? { name: 'Clerk 3', date: record.bidStartDate || (record as any)?.updatedAt } : undefined
              }}
            />
          );
        })()}

        {/* Workflow Stepper Card */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-4">Sequential Workflow Status</h3>
          <WorkflowStepper
            currentStage={record.workflowStage || (record as any).workflow_stage || 'clerk1_pending'}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pb-24">

          {/* Main Info Card */}
          <div className="md:col-span-2 space-y-6">
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
              <SectionTitle title="General Information" icon={FileText} />
              <div className="grid grid-cols-1 gap-8">
                <div className="space-y-4">
                  <span className="text-xs font-semibold text-slate-400 uppercase tracking-widest">Description</span>
                  <p className="text-slate-700 leading-relaxed font-medium bg-slate-50 p-4 rounded-xl border border-slate-100">
                    {record.description}
                  </p>
                </div>
                <div className="grid grid-cols-2 lg:grid-cols-3 gap-6 pt-4">
                  <InfoBlock label="Other/Staff" value={record.other} icon={Users} />
                  <InfoBlock
                    label="Opening Sheet Type"
                    value={record.openingSheetType ? getOpeningSheetLabel(record.openingSheetType) : undefined}
                    icon={ClipboardList}
                  />
                  <InfoBlock label="Remark" value={record.remark} icon={Info} />
                  <div className="flex flex-col space-y-1">
                    <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      Delay
                    </span>
                    <span className={`text-sm font-bold ${record.delay ? 'text-red-600' : 'text-slate-800'}`}>
                      {record.delay !== undefined ? `${record.delay} days` : 'N/A'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Documents & Scanned Attachments Section */}
            <RecordDocumentsSection
              recordId={record.id}
              documents={record.documents || []}
              canDelete={canDeleteDocuments}
              canUpload={canUploadDocuments}
              onDocumentsChange={(updatedDocs) => {
                setRecord(prev => prev ? { ...prev, documents: updatedDocs } : null);
              }}
            />

            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
              <SectionTitle title="Timeline & Milestone Dates" icon={Clock} />
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-y-10 gap-x-6">
                <InfoBlock label="Bid Start Date" value={formatDate(record.bidStartDate)} icon={Calendar} />
                <InfoBlock label="Bid Opening Date" value={formatDate(record.bidOpenDate)} icon={Calendar} />
                <InfoBlock label="Bid Closing Date" value={formatDate(record.bidClosingDate)} icon={Calendar} />
                <InfoBlock label="Approved Date" value={formatDate(record.approvedDate)} icon={CheckCircle2} />
                <InfoBlock label="File Sent to BEC" value={formatDate(record.fileSentToTecDate)} icon={FileText} />
                <InfoBlock label="Second Submission" value={formatDate(record.fileSentToTecSecondTime)} icon={FileText} />
              </div>

              <div className="mt-6">
                <BidTimeSchedule
                  tenderId={record.id}
                  tenderNumber={record.tenderNumber}
                  description={record.description}
                  schedule={normalizeTimeScheduleInput(record.timeSchedule, {
                    bidStartDate: record.bidStartDate,
                    paperNoticeDate: (record as any).paperNoticeDate || (record as any).paper_notice_date,
                    bidOpenDate: record.bidOpenDate,
                    bidClosingDate: record.bidClosingDate,
                    fileSentToTecDate: record.fileSentToTecDate,
                    bidValidityFrom: record.bidValidityFrom,
                    bidValidityTo: record.bidValidityTo,
                    bidSecurityValidityFrom: record.bidSecurityValidityFrom,
                    bidSecurityValidityTo: record.bidSecurityValidityTo
                  })}
                  onChange={() => {}}
                  readOnly={true}
                  isLegacyCompletedRecord={Boolean(
                    record.workflowStage &&
                    record.workflowStage !== 'clerk1_pending' &&
                    !(record.timeSchedule?.schemaVersion === 2 || (Array.isArray(record.timeSchedule?.activities) && record.timeSchedule.activities.length > 0))
                  )}
                />
              </div>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
              <SectionTitle title="Selected Bidder Details" icon={Building2} />
              <div className="grid grid-cols-2 gap-y-10 gap-x-6">
                <div className="col-span-2">
                  <InfoBlock
                    label="Awarded Contractor/Supplier"
                    value={
                      (record.awardedSupplier && typeof record.awardedSupplier === 'object' && (record.awardedSupplier as any).name)
                        ? (record.awardedSupplier as any).name
                        : record.awardedTo || undefined
                    }
                    icon={Building2}
                  />
                </div>
                {resolveBidderTenderType(record) === 'material' ? (
                  <>
                    <InfoBlock
                      label="Date of Award"
                      value={formatDate(record.dateOfAward || (record as any).date_of_award)}
                      icon={Calendar}
                    />
                    <InfoBlock
                      label="Delivery Period"
                      value={record.deliveryPeriod || (record as any).delivery_period || '—'}
                      icon={Clock}
                    />
                  </>
                ) : (
                  <>
                    <InfoBlock
                      label="Service Agreement Start"
                      value={formatDate(record.serviceAgreementStartDate)}
                      icon={Calendar}
                    />
                    <InfoBlock
                      label="Service Agreement End"
                      value={formatDate(record.serviceAgreementEndDate)}
                      icon={Calendar}
                    />
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Sidebar Area */}
          <div className="space-y-6">
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
              <SectionTitle title="BEC Committee" icon={Users} />
              <div className="space-y-6">
                <div className="bg-[#bd5d2a]/5 rounded-xl p-4 border border-[#bd5d2a]/10">
                  <span className="text-[10px] font-black text-[#bd5d2a] uppercase tracking-[0.2em] mb-1 block">Committee Number</span>
                  <span className="text-xl font-black text-slate-800">{record.tecCommitteeNumber || 'N/A'}</span>
                </div>
                <div className="space-y-4 pt-2">
                  <div className="flex flex-col">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Chairman</span>
                    <span className="text-sm font-extrabold text-slate-800">{record.tecChairman || 'N/A'}</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Member 1</span>
                    <span className="text-sm font-bold text-slate-700">{record.tecMember1 || 'N/A'}</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Member 2</span>
                    <span className="text-sm font-bold text-slate-700">{record.tecMember2 || 'N/A'}</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Member 3 (Optional)</span>
                    <span className="text-sm font-bold text-slate-700">{record.tecMember3 || '—'}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* BEC Appointment Emails */}
            {record.id && (
              <BecEmailLogCard
                tenderId={record.id}
                committeeNumber={record.tecCommitteeNumber}
              />
            )}

            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
              <SectionTitle title="Guarantees & Bonds" icon={Shield} />
              <div className="space-y-8">
                {record.bidBondRequired ? (
                  <div className="p-3.5 bg-amber-50/70 border border-amber-200/80 rounded-xl space-y-2">
                    <span className="text-xs font-bold text-amber-900 uppercase tracking-wider block">
                      Bid Security Requirements
                    </span>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <span className="text-slate-500 block">Required:</span>
                        <span className="font-semibold text-slate-800">Yes</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Amount (LKR):</span>
                        <span className="font-semibold text-slate-800">
                          {record.bidBondAmount ? Number(record.bidBondAmount).toLocaleString('en-US', { minimumFractionDigits: 2 }) : '—'}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Validity Period:</span>
                        <span className="font-semibold text-slate-800">
                          {record.bidBondValidityDays ? `${record.bidBondValidityDays} days` : '—'}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Expiry Date:</span>
                        <span className="font-semibold text-slate-800">{formatDate(record.bidBondExpiryDate)}</span>
                      </div>
                      {record.bidBondIssuer && (
                        <div className="col-span-2">
                          <span className="text-slate-500 block">Bank / Issuer:</span>
                          <span className="font-semibold text-slate-800">{record.bidBondIssuer}</span>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-600">
                    <span className="font-semibold">Bid Bond Required:</span> No
                  </div>
                )}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-black text-slate-900 uppercase tracking-widest flex items-center gap-2">
                      <div className="w-1.5 h-1.5 rounded-full bg-blue-500"></div>
                      Bid Bond
                    </h4>
                    {record.bidBondNumber && (
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${
                          record.bidBondVerificationStatus === 'verified'
                            ? 'bg-green-100 text-green-800 border-green-200'
                            : record.bidBondVerificationStatus === 'rejected'
                            ? 'bg-red-100 text-red-800 border-red-200'
                            : 'bg-amber-100 text-amber-800 border-amber-200'
                        }`}
                      >
                        {record.bidBondVerificationStatus === 'verified'
                          ? 'Verified'
                          : record.bidBondVerificationStatus === 'rejected'
                          ? 'Rejected'
                          : 'Pending Verification'}
                      </span>
                    )}
                  </div>
                  <div className="space-y-3 pl-3.5 border-l border-slate-100">
                    {!isStandardUser && normalizeBidBondsFromTender(record).length > 0 ? (
                      <BidBondTabs
                        bidBonds={normalizeBidBondsFromTender(record)}
                        onChange={() => {}}
                        readOnly={true}
                        showLegacyBranch={true}
                        activeTabIndex={activeBidBondTabIndex}
                        onTabChange={setActiveBidBondTabIndex}
                      />
                    ) : (
                      <>
                        <InfoBlock label="Bond Number" value={isStandardUser ? '— (Restricted)' : record.bidBondNumber} />
                        <InfoBlock
                          label="Bank / PIV / Cheque"
                          value={
                            isStandardUser
                              ? '— (Restricted)'
                              : formatBondTypeDisplay(record.bidBondType, record.bidBondBank) || '—'
                          }
                        />
                        {resolveBondTypeAndBank(record.bidBondType, record.bidBondBank).bondType !== 'piv' &&
                          Boolean(record.bidBondBranch && record.bidBondBranch.trim()) && (
                          <InfoBlock label="Branch" value={isStandardUser ? '— (Restricted)' : record.bidBondBranch} />
                        )}
                        <InfoBlock label="Validity Expire" value={formatDate(record.bidValidityDate || record.bidValidityPeriod)} />
                      </>
                    )}
                    {record.bidBondVerifiedBy && (
                      <div className="pt-1 text-xs text-slate-500">
                        {record.bidBondVerificationStatus === 'verified' ? 'Verified' : 'Rejected'} by{' '}
                        <span className="font-semibold text-slate-700">{record.bidBondVerifiedBy}</span>
                        {record.bidBondVerifiedAt && (
                          <span> on {new Date(record.bidBondVerifiedAt).toLocaleDateString('en-GB')}</span>
                        )}
                        {record.bidBondVerificationNote && (
                          <p className="mt-1 text-red-600 font-medium">Note: {record.bidBondVerificationNote}</p>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-4">
                  <h4 className="text-xs font-black text-slate-900 uppercase tracking-widest flex items-center gap-2">
                    <div className="w-1.5 h-1.5 rounded-full bg-green-500"></div>
                    Performance Bond
                  </h4>
                  <div className="space-y-3 pl-3.5 border-l border-slate-100">
                    <InfoBlock label="Bond Number" value={record.performanceBondNumber} />
                    <InfoBlock
                      label="Bank / PIV / Cheque"
                      value={formatBondTypeDisplay(record.performanceBondType, record.performanceBondBank) || '—'}
                    />
                    {resolveBondTypeAndBank(record.performanceBondType, record.performanceBondBank).bondType !== 'piv' && (
                      <InfoBlock label="Branch" value={record.performanceBondBranch} />
                    )}
                    <InfoBlock
                      label="Validity Period (Expiry Date)"
                      value={record.performanceBondExpiryDate || (record as any).performanceBondExpiry}
                    />
                    <div className="pt-2">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 block">Bond Remark</span>
                      <p className="text-xs font-medium text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-100 italic">
                        {record.performanceBondRemark || 'No additional remarks'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Workflow Submission History Timeline */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
              <SectionTitle title="Workflow History" icon={Clock} />
              <WorkflowHistoryTimeline
                history={record.workflowHistory || (record as any).workflow_history || []}
              />
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
