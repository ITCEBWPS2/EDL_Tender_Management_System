import { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  FileText,
  ClipboardList,
  AlertCircle,
  CheckCircle2,
  Clock,
  Edit2
} from 'lucide-react';
import { Clerk1Sections } from '../../components/records/sections/Clerk1Sections';
import { Clerk2Sections } from '../../components/records/sections/Clerk2Sections';
import { Clerk3Sections } from '../../components/records/sections/Clerk3Sections';
import { FormStatusRemarkSection, FormActionBar } from '../../components/shared/FormBottomArea';
import { Department, CategoryItem, BidOpeningCommittee, Supplier, Record as TmsRecord } from '../../utils/types';
import { apiFetch } from '../../utils/api';
import { isPlCodeRequired, PL_CODE_REGEX, normalizePlCode } from '../../config/plCodeRule';
import { useCan } from '../../hooks/useCan';
import { getPartCompletion, RecordCompletion, PartStatus } from '../../utils/partCompletion';
import { WorkflowStepper, WorkflowHistoryTimeline } from '../../components/shared/WorkflowStepper';
import { ReturnNoteModal } from '../../components/shared/ReturnNoteModal';
import { AdminRecordProgressHeader, PartStatusBanner } from '../../components/shared/AdminRecordProgressHeader';
import {
  TimeScheduleRow,
  createDefaultTimeSchedule,
  recalculateTimeSchedule
} from '../../config/timeScheduleConfig';

interface AdminCombinedRecordPageProps {
  initialMode?: 'create' | 'edit' | 'view';
}

export function AdminCombinedRecordPage({ initialMode }: AdminCombinedRecordPageProps) {
  const navigate = useNavigate();
  const { id: paramId } = useParams();

  // Mode detection:
  // If route is /admin/records/add -> create
  // If route is /admin/records/edit/:id or /admin/records/:id/edit -> edit
  // If route is /admin/records/:id or /admin/records/view/:id -> view
  const currentPath = window.location.pathname;
  const isCreateRoute = currentPath.endsWith('/records/add');
  const isEditRoute = currentPath.includes('/edit');

  const [activeTab, setActiveTab] = useState<'part1' | 'part2' | 'part3'>('part1');
  const [recordId, setRecordId] = useState<string | null>(paramId || null);

  // Derived mode: 'create' if no recordId, else depending on route / initialMode
  const mode = useMemo(() => {
    if (initialMode) return initialMode;
    if (isCreateRoute && !recordId) return 'create';
    if (isEditRoute) return 'edit';
    return 'view';
  }, [initialMode, isCreateRoute, recordId, isEditRoute]);

  const isViewOnlyPage = mode === 'view';

  // -------------------------------------------------------------
  // PERMISSIONS (MODULE LEVEL)
  // -------------------------------------------------------------
  const canViewPart1 = useCan('tender_information', 'view');
  const canEditPart1Perm = useCan('tender_information', 'edit');
  const canEditPart1 = canEditPart1Perm && !isViewOnlyPage;

  const canViewPart2 = useCan('bidder_details', 'view');
  const canEditPart2Perm = useCan('bidder_details', 'edit');
  const canEditPart2 = canEditPart2Perm && !isViewOnlyPage;

  const canViewBonds = useCan('bonds', 'view');
  const canViewRemarks = useCan('remarks_status', 'view');
  const canViewPart3 = canViewBonds || canViewRemarks;

  const canEditBonds = useCan('bonds', 'edit');
  const canEditRemarks = useCan('remarks_status', 'edit');
  const canEditPart3 = (canEditBonds || canEditRemarks) && !isViewOnlyPage;

  const canAnyEdit = canEditPart1Perm || canEditPart2Perm || canEditBonds;

  // -------------------------------------------------------------
  // RECORD DATA STATE
  // -------------------------------------------------------------
  const [fullRecord, setFullRecord] = useState<TmsRecord | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(!!paramId);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveAllProgress, setSaveAllProgress] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Workflow Return & Reopen Modal state
  const [returnModalOpen, setReturnModalOpen] = useState(false);
  const [returnModalMode, setReturnModalMode] = useState<'return' | 'reopen'>('return');
  const [isReturningWorkflow, setIsReturningWorkflow] = useState(false);

  // Track pristine/dirty states
  const [isPart1Dirty, setIsPart1Dirty] = useState<boolean>(false);
  const [isPart2Dirty, setIsPart2Dirty] = useState<boolean>(false);
  const [isPart3Dirty, setIsPart3Dirty] = useState<boolean>(false);

  // PART 1 (Clerk 1) Field States
  const [tenderType, setTenderType] = useState<'T' | 'Q' | null>('T');
  const [tenderYear, setTenderYear] = useState<string>(() => new Date().getFullYear().toString());
  const [tenderSeq, setTenderSeq] = useState<string>('');
  const [plCode, setPlCode] = useState<string>('');
  const [relevantTo, setRelevantTo] = useState<string>('');
  const [category, setCategory] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [bidStartDate, setBidStartDate] = useState<string>('');
  const [bidClosingDate, setBidClosingDate] = useState<string>('');
  const [bidOpenDate, setBidOpenDate] = useState<string>('');
  const [fileSentToTecDate, setFileSentToTecDate] = useState<string>('');
  const [timeSchedule, setTimeSchedule] = useState<TimeScheduleRow[]>(() => createDefaultTimeSchedule());
  const [bidValidityFrom, setBidValidityFrom] = useState<string>('');
  const [bidValidityTo, setBidValidityTo] = useState<string>('');
  const [bidSecurityValidityFrom, setBidSecurityValidityFrom] = useState<string>('');
  const [bidSecurityValidityTo, setBidSecurityValidityTo] = useState<string>('');
  const [committeeNumber, setCommitteeNumber] = useState<string>('');
  const [tecChairman, setTecChairman] = useState<string>('');
  const [tecMember1, setTecMember1] = useState<string>('');
  const [tecMember2, setTecMember2] = useState<string>('');
  const [tecMember3, setTecMember3] = useState<string>('');
  // Part 1 Bid Bond (moved to Clerk 1 / Part 1)
  const [bidBondNumber, setBidBondNumber] = useState<string>('');
  const [bidBondBank, setBidBondBank] = useState<string>('');
  const [bidBondBranch, setBidBondBranch] = useState<string>('');
  const [bidValidityDate, setBidValidityDate] = useState<string>('');

  // Auto sequence generation states (for create mode)
  const [seqLoading, setSeqLoading] = useState<boolean>(false);
  const [seqError, setSeqError] = useState<string | null>(null);
  const [duplicateError, setDuplicateError] = useState<string | null>(null);
  const [isCheckingDuplicate, setIsCheckingDuplicate] = useState<boolean>(false);
  const [typeSelected, setTypeSelected] = useState<boolean>(!!paramId);
  const fetchAbortRef = useRef<AbortController | null>(null);
  const checkAbortRef = useRef<AbortController | null>(null);

  // PART 2 (Clerk 2) Field States
  const [bidderTenderType, setBidderTenderType] = useState<'service_civil' | 'material' | ''>('');
  const [approvedDate, setApprovedDate] = useState<string>('');
  const [fileSentToTecSecondTime, setFileSentToTecSecondTime] = useState<string>('');
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>('');
  const [agreementStartDate, setAgreementStartDate] = useState<string>('');
  const [agreementEndDate, setAgreementEndDate] = useState<string>('');
  const [dateOfAward, setDateOfAward] = useState<string>('');
  const [deliveryPeriod, setDeliveryPeriod] = useState<string>('');

  // PART 3 (Clerk 3) Field States
  const [performanceBondNumber, setPerformanceBondNumber] = useState<string>('');
  const [performanceBondBank, setPerformanceBondBank] = useState<string>('');
  const [performanceBondBranch, setPerformanceBondBranch] = useState<string>('');
  const [performanceBondExpiryDate, setPerformanceBondExpiryDate] = useState<string>('');
  const [status, setStatus] = useState<string>('Under Evaluation');
  const [remark, setRemark] = useState<string>('');
  const [finalRemark, setFinalRemark] = useState<string>('');
  const [skipWorkflowToCompleted, setSkipWorkflowToCompleted] = useState<boolean>(false);

  // Dropdown reference datasets
  const [departments, setDepartments] = useState<Department[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [committees, setCommittees] = useState<BidOpeningCommittee[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);

  // Validation errors
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Status options
  const statusOptions = [
    { value: 'Under Evaluation', label: 'Under Evaluation' },
    { value: 'Doc Review', label: 'Doc Review' },
    { value: 'Negotiate or Clarification', label: 'Negotiate or Clarification' },
    { value: 'Re-evaluation', label: 'Re-evaluation' },
    { value: 'Reject', label: 'Reject' },
    { value: 'Awarded', label: 'Awarded' },
    { value: 'Cancel', label: 'Cancel' },
    { value: 'Close', label: 'Close' },
    { value: 'Retender', label: 'Retender' },
    { value: 'In PPC', label: 'In PPC' }
  ];

  // Composed Tender Number
  const composedTenderNumber = useMemo(() => {
    if (fullRecord?.tenderNumber && (mode !== 'create' || !!recordId)) {
      return fullRecord.tenderNumber;
    }
    const type = tenderType || 'T';
    const formattedSeq = tenderSeq.trim() ? tenderSeq.trim() : 'xxxx';
    const year = tenderYear.trim() || new Date().getFullYear().toString();
    return `WPSII/${type}/${year}/${formattedSeq}`;
  }, [fullRecord?.tenderNumber, mode, recordId, tenderType, tenderYear, tenderSeq]);

  // Unsaved changes warning
  useEffect(() => {
    const hasUnsaved = isPart1Dirty || isPart2Dirty || isPart3Dirty;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasUnsaved) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isPart1Dirty, isPart2Dirty, isPart3Dirty]);

  // Fetch reference lists (departments, categories, committees, suppliers)
  useEffect(() => {
    const fetchReferences = async () => {
      try {
        const [deptRes, catRes, commRes, supRes] = await Promise.all([
          apiFetch('/api/departments'),
          apiFetch('/api/categories'),
          apiFetch('/api/bid-opening-committees'),
          apiFetch('/api/suppliers')
        ]);

        if (deptRes.ok) {
          const dData = await deptRes.json();
          setDepartments(Array.isArray(dData) ? dData : []);
        }
        if (catRes.ok) {
          const cData = await catRes.json();
          setCategories(Array.isArray(cData) ? cData : []);
        }
        if (commRes.ok) {
          const comData = await commRes.json();
          setCommittees(Array.isArray(comData) ? comData : []);
        }
        if (supRes.ok) {
          const sData = await supRes.json();
          setSuppliers(
            Array.isArray(sData)
              ? sData.map((s: any) => ({ ...s, id: s._id || s.id }))
              : []
          );
        }
      } catch (err) {
        console.error('Failed to load reference datasets', err);
      }
    };
    fetchReferences();
  }, []);

  // Fetch record details when editing or viewing
  const loadRecord = useCallback(async (idToLoad: string) => {
    setIsLoading(true);
    setServerError(null);
    try {
      const res = await apiFetch(`/api/records/${idToLoad}`);
      if (!res.ok) {
        throw new Error('Failed to load tender record');
      }
      const data = await res.json();
      const rec: TmsRecord = {
        ...data,
        id: data._id || data.id
      };
      setFullRecord(rec);

      // Populate Part 1
      const tenderStr = (rec.tenderNumber || '').trim();
      const parts = tenderStr.split('/').map(p => p.trim());
      if (parts.length >= 4 && parts[0].toUpperCase() === 'WPSII' && ['T', 'Q'].includes(parts[1].toUpperCase())) {
        setTenderType(parts[1].toUpperCase() as 'T' | 'Q');
        setTenderYear(parts[2]);
        setTenderSeq(parts[3]);
      } else {
        const numMatch = rec.tenderNumber ? rec.tenderNumber.match(/^WPSII\/([TQ])\/(\d{4})\/(\d+)$/i) : null;
        if (numMatch) {
          setTenderType(numMatch[1] as 'T' | 'Q');
          setTenderYear(numMatch[2]);
          setTenderSeq(numMatch[3]);
        }
      }
      setPlCode(rec.plCode || '');
      setRelevantTo(rec.relevantTo || '');
      setCategory(rec.category || '');
      setDescription(rec.description || '');
      setBidStartDate(rec.bidStartDate ? String(rec.bidStartDate).slice(0, 10) : '');
      setBidClosingDate(rec.bidClosingDate ? String(rec.bidClosingDate).slice(0, 10) : '');
      setBidOpenDate(rec.bidOpenDate ? String(rec.bidOpenDate).slice(0, 10) : '');
      setFileSentToTecDate(rec.fileSentToTecDate ? String(rec.fileSentToTecDate).slice(0, 10) : '');
      if (Array.isArray(rec.timeSchedule) && rec.timeSchedule.length > 0) {
        setTimeSchedule(recalculateTimeSchedule(rec.timeSchedule));
      } else {
        setTimeSchedule(createDefaultTimeSchedule());
      }
      setBidValidityFrom(rec.bidValidityFrom ? String(rec.bidValidityFrom).slice(0, 10) : '');
      setBidValidityTo(rec.bidValidityTo ? String(rec.bidValidityTo).slice(0, 10) : '');
      setBidSecurityValidityFrom(rec.bidSecurityValidityFrom ? String(rec.bidSecurityValidityFrom).slice(0, 10) : '');
      setBidSecurityValidityTo(rec.bidSecurityValidityTo ? String(rec.bidSecurityValidityTo).slice(0, 10) : '');
      setCommitteeNumber(rec.tecCommitteeNumber || '');
      setTecChairman(rec.tecChairman || '');
      setTecMember1(rec.tecMember1 || '');
      setTecMember2(rec.tecMember2 || '');
      setTecMember3(rec.tecMember3 || '');

      // Populate Part 1 Bid Bond
      setBidBondNumber(rec.bidBondNumber || '');
      setBidBondBank(rec.bidBondBank || '');
      setBidBondBranch(rec.bidBondBranch || '');
      setBidValidityDate(rec.bidValidityDate || (rec.bidValidityPeriod ? String(rec.bidValidityPeriod).slice(0, 10) : ''));

      // Populate Part 2
      setBidderTenderType(
        rec.bidderTenderType || (rec as any).bidder_tender_type || ''
      );
      setApprovedDate(rec.approvedDate ? String(rec.approvedDate).slice(0, 10) : '');
      setFileSentToTecSecondTime(
        rec.fileSentToTecSecondTime ? String(rec.fileSentToTecSecondTime).slice(0, 10) : ''
      );
      const supplierVal = rec.awardedSupplier;
      if (supplierVal && typeof supplierVal === 'object' && (supplierVal as any)._id) {
        setSelectedSupplierId((supplierVal as any)._id);
      } else if (typeof supplierVal === 'string') {
        setSelectedSupplierId(supplierVal);
      } else {
        setSelectedSupplierId('');
      }
      setAgreementStartDate(
        rec.serviceAgreementStartDate ? String(rec.serviceAgreementStartDate).slice(0, 10) : ''
      );
      setAgreementEndDate(
        rec.serviceAgreementEndDate ? String(rec.serviceAgreementEndDate).slice(0, 10) : ''
      );
      setDateOfAward(
        rec.dateOfAward ? String(rec.dateOfAward).slice(0, 10) : ((rec as any).date_of_award ? String((rec as any).date_of_award).slice(0, 10) : '')
      );
      setDeliveryPeriod(rec.deliveryPeriod || (rec as any).delivery_period || '');

      // Populate Part 3
      setPerformanceBondNumber(rec.performanceBondNumber || '');
      setPerformanceBondBank(rec.performanceBondBank || '');
      setPerformanceBondBranch(rec.performanceBondBranch || '');
      const pbExp = rec.performanceBondExpiryDate || rec.performanceBondExpiry || '';
      setPerformanceBondExpiryDate(pbExp ? String(pbExp).slice(0, 10) : '');
      setStatus(rec.status || 'Under Evaluation');
      setRemark(rec.remark || '');
      setFinalRemark(rec.finalRemark || '');

      // Reset dirty flags after successful load
      setIsPart1Dirty(false);
      setIsPart2Dirty(false);
      setIsPart3Dirty(false);
    } catch (err: any) {
      setServerError(err.message || 'Error loading tender record');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (paramId) {
      loadRecord(paramId);
    }
  }, [paramId, loadRecord]);

  // Next sequence number auto-fetch for create mode
  const fetchNextNumber = useCallback(async (type: 'T' | 'Q', year: string) => {
    if (fetchAbortRef.current) fetchAbortRef.current.abort();
    const controller = new AbortController();
    fetchAbortRef.current = controller;

    setSeqLoading(true);
    setSeqError(null);
    try {
      const res = await apiFetch(`/api/tenders/next-number?type=${type}&year=${year}`, {
        signal: controller.signal
      } as any);
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.message || 'Failed to fetch next number');
      }
      const data = await res.json();
      if (data.nextNumber !== null && data.nextNumber !== undefined) {
        setTenderSeq(String(data.nextNumber));
      } else {
        setTenderSeq('');
      }
      setSeqError(null);
    } catch (err: any) {
      if (err.name === 'AbortError') return;
      setSeqError(err.message || 'Could not fetch next number');
    } finally {
      setSeqLoading(false);
    }
  }, []);

  useEffect(() => {
    if (mode !== 'create' || recordId) return;
    if (!typeSelected || !tenderType) return;
    const year = tenderYear.trim();
    if (!/^\d{4}$/.test(year)) return;
    fetchNextNumber(tenderType, year);
  }, [tenderType, tenderYear, typeSelected, mode, recordId, fetchNextNumber]);

  // Duplicate sequence check
  useEffect(() => {
    if (mode !== 'create' || !tenderType || recordId) {
      setDuplicateError(null);
      return;
    }
    const trimmedSeq = tenderSeq.trim();
    const trimmedYear = tenderYear.trim();
    if (!trimmedSeq || !/^\d+$/.test(trimmedSeq) || !/^\d{4}$/.test(trimmedYear)) {
      setDuplicateError(null);
      return;
    }

    const tenderNum = `WPSII/${tenderType}/${trimmedYear}/${trimmedSeq}`;
    if (checkAbortRef.current) checkAbortRef.current.abort();
    const controller = new AbortController();
    checkAbortRef.current = controller;

    const timer = setTimeout(async () => {
      setIsCheckingDuplicate(true);
      try {
        const res = await apiFetch(`/api/tenders/check-duplicate?tenderNumber=${encodeURIComponent(tenderNum)}`, {
          signal: controller.signal
        } as any);
        if (res.ok) {
          const data = await res.json();
          if (data.exists) {
            setDuplicateError(`${tenderNum} already exists`);
          } else {
            setDuplicateError(null);
          }
        }
      } catch (err: any) {
        if (err.name === 'AbortError') return;
      } finally {
        setIsCheckingDuplicate(false);
      }
    }, 400);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [tenderSeq, tenderYear, tenderType, mode, recordId]);

  // Handle committee select change
  const handleCommitteeChange = (num: string) => {
    setCommitteeNumber(num);
    setIsPart1Dirty(true);
    const comm = committees.find(
      (c) => (c.committeeNumber || (c as any).committee_number) === num
    );
    if (comm) {
      setTecChairman(comm.member1 || (comm as any).member1 || '');
      setTecMember1(comm.member2 || (comm as any).member2 || '');
      setTecMember2(comm.member3 || (comm as any).member3 || '');
      setTecMember3(comm.member4 || (comm as any).member4 || '');
    } else {
      setTecChairman('');
      setTecMember1('');
      setTecMember2('');
      setTecMember3('');
    }
  };

  // Compute live Part statuses and complete details
  const currentRecordSnapshot: Partial<TmsRecord> = useMemo(() => ({
    tenderNumber: composedTenderNumber,
    plCode,
    relevantTo,
    category,
    description,
    bidStartDate,
    bidClosingDate,
    bidOpenDate,
    tecCommitteeNumber: committeeNumber,
    bidBondNumber,
    bidBondBank,
    bidBondBranch,
    bidValidityPeriod: bidValidityDate,
    bidValidityDate,
    approvedDate,
    fileSentToTecSecondTime,
    awardedSupplier: selectedSupplierId as any,
    serviceAgreementStartDate: agreementStartDate,
    serviceAgreementEndDate: agreementEndDate,
    dateOfAward,
    deliveryPeriod,
    performanceBondNumber,
    performanceBondBank,
    performanceBondBranch,
    performanceBondExpiryDate,
    status: status as any,
    remark,
    finalRemark
  }), [
    composedTenderNumber, plCode, relevantTo, category, description,
    bidStartDate, bidClosingDate, bidOpenDate, committeeNumber,
    bidBondNumber, bidBondBank, bidBondBranch, bidValidityDate,
    approvedDate, fileSentToTecSecondTime, selectedSupplierId, agreementStartDate, agreementEndDate,
    performanceBondNumber, performanceBondBank, performanceBondBranch, performanceBondExpiryDate, status, remark, finalRemark
  ]);

  const liveCompletion: RecordCompletion = useMemo(() => {
    return getPartCompletion(currentRecordSnapshot);
  }, [currentRecordSnapshot]);

  const part1BadgeStatus: PartStatus = liveCompletion.part1.status;
  const part2BadgeStatus: PartStatus = liveCompletion.part2.status;
  const part3BadgeStatus: PartStatus = liveCompletion.part3.status;

  const renderBadge = (statusVal: PartStatus) => {
    switch (statusVal) {
      case 'completed':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
            Completed
          </span>
        );
      case 'in_progress':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#FEF9C3] text-[#A16207] border border-[#FDE047]">
            <span className="w-1.5 h-1.5 rounded-full bg-yellow-600" />
            In progress
          </span>
        );
      case 'not_filled':
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#FEF9C3] text-[#A16207] border border-[#FDE047]">
            <span className="w-1.5 h-1.5 rounded-full bg-yellow-600" />
            Not filled
          </span>
        );
    }
  };

  // -------------------------------------------------------------
  // SAVE HANDLERS PER PART
  // -------------------------------------------------------------

  const savePart1 = async (isDraftSave = true): Promise<string> => {
    // Validation
    const newErrors: Record<string, string> = {};
    const normPl = normalizePlCode(plCode);

    if (!isDraftSave) {
      if (!tenderType) newErrors.tenderType = 'Tender type is required';
      if (!tenderSeq.trim()) newErrors.tenderSeq = 'Sequence number is required';
      if (isPlCodeRequired(category)) {
        if (!normPl) {
          newErrors.plCode = `PL Code is required for ${category.trim()} tenders`;
        } else if (!PL_CODE_REGEX.test(normPl)) {
          newErrors.plCode = 'PL Code must be one letter followed by 4 digits (for example A0012)';
        }
      } else {
        if (normPl && !PL_CODE_REGEX.test(normPl)) {
          newErrors.plCode = 'PL Code must be one letter followed by 4 digits (for example A0012)';
        }
      }
      if (!relevantTo.trim()) newErrors.relevantTo = 'Relevant unit is required';
      if (!category.trim()) newErrors.category = 'Category is required';
      if (!description.trim()) newErrors.description = 'Description is required';

      if (Object.keys(newErrors).length > 0) {
        setErrors(newErrors);
        throw new Error('Please fill in all required fields in Part 1.');
      }
    } else {
      // In draft save, check format only if plCode supplied
      if (normPl && !PL_CODE_REGEX.test(normPl)) {
        newErrors.plCode = 'PL Code must be one letter followed by 4 digits (for example A0012)';
        setErrors(newErrors);
        throw new Error('PL Code format is invalid.');
      }
    }

    let finalTenderNumber: string | undefined = undefined;
    if (tenderType && tenderSeq.trim()) {
      finalTenderNumber = `WPSII/${tenderType}/${tenderYear.trim()}/${tenderSeq.trim()}`;
    }

    const payload: any = {
      plCode: normalizePlCode(plCode),
      relevantTo: relevantTo.trim(),
      category: category.trim(),
      description: description.trim(),
      bidStartDate: bidStartDate || null,
      bidClosingDate: bidClosingDate || null,
      bidOpenDate: bidOpenDate || null,
      fileSentToTecDate: fileSentToTecDate || null,
      tecCommitteeNumber: committeeNumber || '',
      tecChairman: tecChairman || '',
      tecMember1: tecMember1 || '',
      tecMember2: tecMember2 || '',
      tecMember3: tecMember3 || '',
      bidBondNumber: bidBondNumber ? bidBondNumber.trim() : '',
      bidBondBank: bidBondBank ? bidBondBank.trim() : '',
              bidBondBranch: bidBondBranch ? bidBondBranch.trim() : '',
      bidValidityPeriod: bidValidityDate || null,
      bidValidityDate: bidValidityDate || null,
      timeSchedule,
      bidValidityFrom: bidValidityFrom || null,
      bidValidityTo: bidValidityTo || null,
      bidSecurityValidityFrom: bidSecurityValidityFrom || null,
      bidSecurityValidityTo: bidSecurityValidityTo || null,
      isDraft: isDraftSave
    };

    if (finalTenderNumber) {
      payload.tenderNumber = finalTenderNumber;
    }

    const targetId = recordId || fullRecord?.id;
    const url = targetId ? `/api/records/${targetId}` : '/api/records';
    const method = targetId ? 'PUT' : 'POST';

    const res = await apiFetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || 'Failed to save Part 1 (Tender Information).');
    }

    const savedId = data._id || data.id || targetId;
    setRecordId(savedId);
    setIsPart1Dirty(false);
    return savedId;
  };

  const savePart2 = async (targetId: string) => {
    if (!targetId) throw new Error('Cannot save Part 2 without a saved Tender Record ID.');

    let dateErr: string | null = null;
    if (agreementStartDate && agreementEndDate) {
      const s = new Date(agreementStartDate);
      const e = new Date(agreementEndDate);
      if (e < s) {
        dateErr = 'End date cannot be earlier than start date.';
      }
    }
    if (dateErr) {
      throw new Error(dateErr);
    }

    const payload: any = {
      approvedDate: approvedDate || null,
      fileSentToTecSecondTime: fileSentToTecSecondTime || null,
      bidderTenderType: bidderTenderType || '',
      serviceAgreementStartDate: agreementStartDate || null,
      serviceAgreementEndDate: agreementEndDate || null,
      dateOfAward: dateOfAward || null,
      deliveryPeriod: deliveryPeriod ? deliveryPeriod.trim() : '',
      awardedSupplier: selectedSupplierId || null,
      _adminPartUpdate: 'Part 2 (Award and Bidder Details)'
    };

    const res = await apiFetch(`/api/records/${targetId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || 'Failed to save Part 2 (Award and Bidder Details).');
    }

    setIsPart2Dirty(false);
  };

  const savePart3 = async (targetId: string) => {
    if (!targetId) throw new Error('Cannot save Part 3 without a saved Tender Record ID.');

    const payload: any = {
      performanceBondNumber: performanceBondNumber ? performanceBondNumber.trim() : '',
      performanceBondBank: performanceBondBank ? performanceBondBank.trim() : '',
      performanceBondBranch: performanceBondBranch ? performanceBondBranch.trim() : '',
      performanceBondExpiryDate: performanceBondExpiryDate || null,
      status: status || 'Under Evaluation',
      remark: remark ? remark.trim() : '',
      finalRemark: finalRemark ? finalRemark.trim() : '',
      _adminPartUpdate: 'Part 3 (Bonds & Remarks)'
    };

    // Use /api/records/:id so all Part 3 fields, status, and remarks save atomically
    const res = await apiFetch(`/api/records/${targetId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || 'Failed to save Part 3 (Bonds & Remarks).');
    }

    setIsPart3Dirty(false);
  };

  // Helper to check if Part 1 required fields are filled
  const isPart1Valid = () => {
    const plValid = isPlCodeRequired(category)
      ? !!plCode.trim() && PL_CODE_REGEX.test(normalizePlCode(plCode))
      : !plCode.trim() || PL_CODE_REGEX.test(normalizePlCode(plCode));
    return !!(
      tenderType &&
      tenderSeq.trim() &&
      plValid &&
      relevantTo.trim() &&
      category.trim() &&
      description.trim()
    );
  };

  // Helper to check if a part has any user data entered
  const hasPart2Data = () => {
    return !!(
      approvedDate ||
      fileSentToTecSecondTime ||
      selectedSupplierId ||
      agreementStartDate ||
      agreementEndDate ||
      dateOfAward ||
      deliveryPeriod
    );
  };

  const hasPart3Data = () => {
    return !!(
      performanceBondNumber.trim() ||
      performanceBondBank.trim() ||
      remark.trim() ||
      finalRemark.trim() ||
      (status && status !== 'Under Evaluation')
    );
  };

  // Handle single "Save This Part"
  const handleSaveThisPart = async () => {
    setServerError(null);
    setSuccessMessage(null);
    setIsSaving(true);
    try {
      if (activeTab === 'part1') {
        const savedId = await savePart1();
        setSuccessMessage('Part 1: Tender Details saved successfully.');
        await loadRecord(savedId);
      } else if (activeTab === 'part2') {
        let targetId = recordId || fullRecord?.id;
        if (!targetId) {
          // If no record exists yet, save Part 1 as draft so record exists
          targetId = await savePart1(true);
        }
        await savePart2(targetId);
        setSuccessMessage('Part 2: Award and Bidder Details saved successfully.');
        await loadRecord(targetId);
      } else if (activeTab === 'part3') {
        let targetId = recordId || fullRecord?.id;
        if (!targetId) {
          // If no record exists yet, save Part 1 as draft so record exists
          targetId = await savePart1(true);
        }
        await savePart3(targetId);
        setSuccessMessage('Part 3: Bonds & Remarks saved successfully.');
        await loadRecord(targetId);
      }
    } catch (err: any) {
      setServerError(err.message || 'An error occurred while saving.');
    } finally {
      setIsSaving(false);
    }
  };

  // Handle "Save All Parts" sequentially
  const handleSaveAllParts = async () => {
    setServerError(null);
    setSuccessMessage(null);
    setIsSaving(true);
    setSaveAllProgress('Saving Part 1...');
    try {
      let currentId = recordId || fullRecord?.id;

      // 1. Part 1 (create record or save edits)
      if (isPart1Dirty || !currentId) {
        currentId = await savePart1();
      }

      // 2. Part 2 (save if has data or is dirty)
      if (currentId && (isPart2Dirty || hasPart2Data())) {
        setSaveAllProgress('Saving Part 2...');
        await savePart2(currentId);
      }

      // 3. Part 3 (save if has data or is dirty)
      if (currentId && (isPart3Dirty || hasPart3Data())) {
        setSaveAllProgress('Saving Part 3...');
        await savePart3(currentId);
      }

      // Optional: If admin checked "Mark parts as completed (skip clerk workflow)"
      if (currentId && skipWorkflowToCompleted) {
        setSaveAllProgress('Completing record...');
        await apiFetch(`/api/records/${currentId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            workflowStage: 'completed',
            _adminPartUpdate: 'Workflow status set to completed'
          })
        });
      }

      setSuccessMessage('All parts saved successfully.');
      if (currentId) {
        await loadRecord(currentId);
      }
    } catch (err: any) {
      setServerError(err.message || 'Error occurred during sequential save. Process stopped.');
    } finally {
      setIsSaving(false);
      setSaveAllProgress(null);
    }
  };

  // Workflow Return / Reopen handler
  const handleWorkflowReturnConfirm = async (note: string) => {
    const targetId = recordId || fullRecord?.id;
    if (!targetId) return;

    setIsReturningWorkflow(true);
    setServerError(null);
    try {
      const res = await apiFetch(`/api/tenders/${targetId}/workflow/return`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ note })
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setServerError(data.message || 'Failed to return workflow stage.');
        return;
      }

      setSuccessMessage(
        returnModalMode === 'reopen'
          ? 'Record reopened successfully and returned to Clerk 3.'
          : 'Record returned to previous clerk with your note.'
      );
      setReturnModalOpen(false);
      await loadRecord(targetId);
    } catch (err: any) {
      console.error('Workflow return error:', err);
      setServerError(err.message || 'Network error executing return action.');
    } finally {
      setIsReturningWorkflow(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center p-12 min-h-[400px]">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#bd5d2a]"></div>
        <p className="mt-4 text-slate-600 font-medium">Loading combined tender record...</p>
      </div>
    );
  }

  const effectiveRecordId = recordId || fullRecord?.id;

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-24">
      {/* ─────────────────────────────────────────────────────────────
          PAGE HEADER
          ───────────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/admin/records')}
            className="p-2 hover:bg-white/10 rounded-lg text-white/80 hover:text-white transition-colors"
            title="Back to Records"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1
                className="text-2xl font-bold text-white tracking-tight"
                style={{ textShadow: '0 1px 6px rgba(0,0,0,0.55)' }}
              >
                {mode === 'create'
                  ? 'Add New Record'
                  : mode === 'edit'
                    ? `Edit Record: ${composedTenderNumber}`
                    : `Record Details: ${composedTenderNumber}`}
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-white/20 text-white border border-white/30 backdrop-blur-sm">
                Admin Combined
              </span>
            </div>
            <p
              className="text-white/80 text-sm mt-0.5 font-normal"
              style={{ textShadow: '0 1px 4px rgba(0,0,0,0.4)' }}
            >
              Complete all parts of the tender record (Clerk 1, Clerk 2, Clerk 3)
            </p>
          </div>
        </div>

        {/* Action button shortcuts (BEC Letter, Opening Sheet, Edit Toggle) */}
        {effectiveRecordId && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate(`/clerk/clerk1/tenders/${effectiveRecordId}/bec-letter`)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white/95 hover:bg-white text-slate-800 text-sm font-semibold shadow-sm border border-white/40 transition-colors"
            >
              <FileText className="w-4 h-4 text-[#bd5d2a]" />
              <span>BEC Letter</span>
            </button>
            <button
              type="button"
              onClick={() => navigate(`/clerk/clerk1/tenders/${effectiveRecordId}/opening-sheet`)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white/95 hover:bg-white text-slate-800 text-sm font-semibold shadow-sm border border-white/40 transition-colors"
            >
              <ClipboardList className="w-4 h-4 text-[#bd5d2a]" />
              <span>Opening Sheet</span>
            </button>
            {isViewOnlyPage && canAnyEdit && (
              <button
                type="button"
                onClick={() => navigate(`/admin/records/${effectiveRecordId}/edit`)}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#bd5d2a] hover:bg-[#a34e22] text-white text-sm font-semibold shadow-sm transition-colors"
              >
                <Edit2 className="w-4 h-4" />
                <span>Edit Record</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* ─────────────────────────────────────────────────────────────
          PROGRESS HEADER CARD: LIVE COMPLETION STEPPER & METRICS
          ───────────────────────────────────────────────────────────── */}
      <AdminRecordProgressHeader
        tenderNumber={composedTenderNumber}
        stage={fullRecord?.workflowStage || 'clerk1_pending'}
        completion={liveCompletion}
        activeTab={activeTab}
        onTabChange={(tab) => {
          setActiveTab(tab);
        }}
        lastUpdatedBy={{
          part1: (fullRecord as any)?.updatedAt ? { name: 'Clerk 1', date: (fullRecord as any).updatedAt } : undefined,
          part2: fullRecord?.approvedDate ? { name: 'Clerk 2', date: fullRecord.approvedDate } : undefined,
          part3: fullRecord?.bidBondNumber ? { name: 'Clerk 3', date: fullRecord.bidStartDate || (fullRecord as any)?.updatedAt } : undefined
        }}
      />

      {/* ─────────────────────────────────────────────────────────────
          TENDER HEADER STRIP
          ───────────────────────────────────────────────────────────── */}
      <div className="bg-white/95 backdrop-blur-md rounded-xl p-4 shadow-sm border border-slate-200/80 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <div>
            <span className="text-xs uppercase tracking-wider font-semibold text-slate-400 block">
              Tender Number
            </span>
            <span className="font-bold text-slate-900 text-base">{composedTenderNumber}</span>
          </div>

          <div className="h-8 w-px bg-slate-200 hidden sm:block" />

          <div>
            <span className="text-xs uppercase tracking-wider font-semibold text-slate-400 block">
              PL Code
            </span>
            <span className="font-mono font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
              {plCode || '—'}
            </span>
          </div>

          <div className="h-8 w-px bg-slate-200 hidden sm:block" />

          <div>
            <span className="text-xs uppercase tracking-wider font-semibold text-slate-400 block">
              Category
            </span>
            <span className="font-semibold text-slate-800">{category || '—'}</span>
          </div>

          <div className="h-8 w-px bg-slate-200 hidden sm:block" />

          <div>
            <span className="text-xs uppercase tracking-wider font-semibold text-slate-400 block">
              Unit
            </span>
            <span className="font-semibold text-slate-800">{relevantTo || '—'}</span>
          </div>
        </div>

        <div>
          <span className="text-xs uppercase tracking-wider font-semibold text-slate-400 block mb-0.5">
            Current Status
          </span>
          <span className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-amber-100 text-amber-800 border border-amber-200">
            {status || 'Under Evaluation'}
          </span>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          SEQUENTIAL WORKFLOW STEPPER & RETURN/REOPEN ACTIONS
          ───────────────────────────────────────────────────────────── */}
      {effectiveRecordId && (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Workflow Status & Control
            </span>

            <div className="flex items-center gap-2">
              {fullRecord?.workflowStage === 'completed' ? (
                <button
                  type="button"
                  onClick={() => {
                    setReturnModalMode('reopen');
                    setReturnModalOpen(true);
                  }}
                  className="px-3 py-1.5 text-xs font-bold rounded-lg bg-amber-500 hover:bg-amber-600 text-white shadow-sm transition-colors"
                >
                  Reopen Record
                </button>
              ) : fullRecord?.workflowStage && fullRecord.workflowStage !== 'clerk1_pending' ? (
                <button
                  type="button"
                  onClick={() => {
                    setReturnModalMode('return');
                    setReturnModalOpen(true);
                  }}
                  className="px-3 py-1.5 text-xs font-bold rounded-lg bg-red-600 hover:bg-red-700 text-white shadow-sm transition-colors"
                >
                  Return to Previous Clerk
                </button>
              ) : null}
            </div>
          </div>

          <WorkflowStepper
            currentStage={fullRecord?.workflowStage || 'clerk1_pending'}
          />
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          MESSAGES / FEEDBACK
          ───────────────────────────────────────────────────────────── */}
      {serverError && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-start gap-3 shadow-sm">
          <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5 text-red-600" />
          <div className="text-sm font-medium">{serverError}</div>
        </div>
      )}

      {successMessage && (
        <div className="p-4 rounded-xl bg-green-50 border border-green-200 text-green-700 flex items-center gap-3 shadow-sm">
          <CheckCircle2 className="w-5 h-5 flex-shrink-0 text-green-600" />
          <div className="text-sm font-medium">{successMessage}</div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          3 TABS NAVIGATION
          ───────────────────────────────────────────────────────────── */}
      <div className="flex border-b border-white/20 gap-2 overflow-x-auto pb-1">
        {/* TAB 1 */}
        {canViewPart1 && (
          <button
            type="button"
            onClick={() => setActiveTab('part1')}
            className={`flex items-center gap-2.5 px-5 py-3 rounded-t-xl font-semibold text-sm transition-all shadow-sm ${activeTab === 'part1'
                ? 'bg-white text-slate-900 border-t-2 border-[#bd5d2a]'
                : 'bg-white/70 hover:bg-white text-slate-600 hover:text-slate-900'
              }`}
          >
            <span className="px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider bg-amber-100 text-[#bd5d2a] border border-amber-200">
              Clerk 1
            </span>
            <span>Part 1: Tender Details</span>
            {renderBadge(part1BadgeStatus)}
          </button>
        )}

        {/* TAB 2 */}
        {canViewPart2 && (
          <button
            type="button"
            onClick={() => setActiveTab('part2')}
            className={`flex items-center gap-2.5 px-5 py-3 rounded-t-xl font-semibold text-sm transition-all shadow-sm ${activeTab === 'part2'
                ? 'bg-white text-slate-900 border-t-2 border-[#bd5d2a]'
                : 'bg-white/70 hover:bg-white text-slate-600 hover:text-slate-900'
              }`}
          >
            <span className="px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider bg-blue-100 text-blue-700 border border-blue-200">
              Clerk 2
            </span>
            <span>Part 2: Award & Bidder Details</span>
            {renderBadge(part2BadgeStatus)}
          </button>
        )}

        {/* TAB 3 */}
        {canViewPart3 && (
          <button
            type="button"
            onClick={() => setActiveTab('part3')}
            className={`flex items-center gap-2.5 px-5 py-3 rounded-t-xl font-semibold text-sm transition-all shadow-sm ${activeTab === 'part3'
                ? 'bg-white text-slate-900 border-t-2 border-[#bd5d2a]'
                : 'bg-white/70 hover:bg-white text-slate-600 hover:text-slate-900'
              }`}
          >
            <span className="px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-200">
              Clerk 3
            </span>
            <span>Part 3: Bonds & Status</span>
            {renderBadge(part3BadgeStatus)}
          </button>
        )}
      </div>

      {/* ─────────────────────────────────────────────────────────────
          TAB CONTENT AREAS
          ───────────────────────────────────────────────────────────── */}
      <div>
        {/* TAB 1: CLERK 1 SECTIONS */}
        {activeTab === 'part1' && canViewPart1 && (
          <div className="space-y-4">
            <PartStatusBanner partDetail={liveCompletion.part1} />
            {(fullRecord as any)?.updatedAt && (
              <div className="flex items-center gap-1.5 text-xs text-white/80 font-medium">
                <Clock className="w-3.5 h-3.5" />
                <span>Last updated by Clerk 1 on {new Date((fullRecord as any).updatedAt).toLocaleString()}</span>
              </div>
            )}
            <Clerk1Sections
              readOnly={!canEditPart1}
              isEdit={mode !== 'create' || !!recordId}
              sectionTitles={{
                tenderInfo: 'Section 1: Tender Information',
                importantDates: 'Section 2: Important Dates',
                becCommittee: 'Section 3: BEC Committee'
              }}
              tenderType={tenderType}
              onTenderTypeChange={(t) => {
                setTenderType(t);
                setTypeSelected(true);
                setIsPart1Dirty(true);
              }}
              tenderYear={tenderYear}
              onTenderYearChange={(y) => {
                setTenderYear(y);
                setIsPart1Dirty(true);
              }}
              tenderSeq={tenderSeq}
              onTenderSeqChange={(s) => {
                setTenderSeq(s);
                setIsPart1Dirty(true);
                if (errors.tenderSeq) {
                  setErrors((prev) => {
                    const u = { ...prev };
                    delete u.tenderSeq;
                    return u;
                  });
                }
              }}
              composedTenderNumber={composedTenderNumber}
              seqLoading={seqLoading}
              seqError={seqError}
              duplicateError={duplicateError}
              isCheckingDuplicate={isCheckingDuplicate}
              typeSelected={typeSelected}
              onRetryNextNumber={() => tenderType && fetchNextNumber(tenderType, tenderYear)}
              plCode={plCode}
              onPlCodeChange={(c) => {
                setPlCode(c);
                setIsPart1Dirty(true);
                if (errors.plCode) {
                  setErrors((prev) => {
                    const u = { ...prev };
                    delete u.plCode;
                    return u;
                  });
                }
              }}
              relevantTo={relevantTo}
              onRelevantToChange={(r) => {
                setRelevantTo(r);
                setIsPart1Dirty(true);
                if (errors.relevantTo) {
                  setErrors((prev) => {
                    const u = { ...prev };
                    delete u.relevantTo;
                    return u;
                  });
                }
              }}
              category={category}
              onCategoryChange={(cat) => {
                setCategory(cat);
                setIsPart1Dirty(true);
                if (errors.category) {
                  setErrors((prev) => {
                    const u = { ...prev };
                    delete u.category;
                    return u;
                  });
                }
              }}
              description={description}
              onDescriptionChange={(d) => {
                setDescription(d);
                setIsPart1Dirty(true);
                if (errors.description) {
                  setErrors((prev) => {
                    const u = { ...prev };
                    delete u.description;
                    return u;
                  });
                }
              }}
              bidStartDate={bidStartDate}
              onBidStartDateChange={(d) => {
                setBidStartDate(d);
                setIsPart1Dirty(true);
              }}
              bidClosingDate={bidClosingDate}
              onBidClosingDateChange={(d) => {
                setBidClosingDate(d);
                setIsPart1Dirty(true);
              }}
              bidOpenDate={bidOpenDate}
              onBidOpenDateChange={(d) => {
                setBidOpenDate(d);
                setIsPart1Dirty(true);
              }}
              fileSentToTecDate={fileSentToTecDate}
              onFileSentToTecDateChange={(d) => {
                setFileSentToTecDate(d);
                setIsPart1Dirty(true);
              }}
              timeSchedule={timeSchedule}
              onTimeScheduleChange={(rows) => {
                setTimeSchedule(rows);
                setIsPart1Dirty(true);
              }}
              bidValidityFrom={bidValidityFrom}
              onBidValidityFromChange={(v) => {
                setBidValidityFrom(v);
                setIsPart1Dirty(true);
              }}
              bidValidityTo={bidValidityTo}
              onBidValidityToChange={(v) => {
                setBidValidityTo(v);
                setIsPart1Dirty(true);
              }}
              bidSecurityValidityFrom={bidSecurityValidityFrom}
              onBidSecurityValidityFromChange={(v) => {
                setBidSecurityValidityFrom(v);
                setIsPart1Dirty(true);
              }}
              bidSecurityValidityTo={bidSecurityValidityTo}
              onBidSecurityValidityToChange={(v) => {
                setBidSecurityValidityTo(v);
                setIsPart1Dirty(true);
              }}
              committeeNumber={committeeNumber}
              onCommitteeNumberChange={handleCommitteeChange}
              tecChairman={tecChairman}
              tecMember1={tecMember1}
              tecMember2={tecMember2}
              tecMember3={tecMember3}
              bidBondNumber={bidBondNumber}
              onBidBondNumberChange={(v) => {
                setBidBondNumber(v);
                setIsPart1Dirty(true);
              }}
              bidBondBank={bidBondBank}
              onBidBondBankChange={(v) => {
                setBidBondBank(v);
                setIsPart1Dirty(true);
              }}
              bidBondBranch={bidBondBranch}
              onBidBondBranchChange={(v) => {
                setBidBondBranch(v);
                setIsPart1Dirty(true);
              }}
              bidValidityDate={bidValidityDate}
              onBidValidityDateChange={(v) => {
                setBidValidityDate(v);
                setIsPart1Dirty(true);
              }}
              departments={departments}
              categories={categories}
              committees={committees}
              recordId={recordId || undefined}
              errors={errors}
            />
          </div>
        )}

        {/* TAB 2: CLERK 2 SECTIONS */}
        {activeTab === 'part2' && canViewPart2 && (
          <div className="space-y-4">
            <PartStatusBanner partDetail={liveCompletion.part2} />
            {(fullRecord as any)?.updatedAt && (
              <div className="flex items-center gap-1.5 text-xs text-white/80 font-medium">
                <Clock className="w-3.5 h-3.5" />
                <span>Last updated by Clerk 2 on {new Date((fullRecord as any).updatedAt).toLocaleString()}</span>
              </div>
            )}
            <Clerk2Sections
              readOnly={!canEditPart2}
              category={category}
              sectionTitles={{
                importantDates: 'Section 4: Important Dates',
                bidderDetails: 'Section 5: Bidder Details'
              }}
              bidderTenderType={bidderTenderType}
              onBidderTenderTypeChange={(t) => {
                setBidderTenderType(t);
                setIsPart2Dirty(true);
              }}
              approvedDate={approvedDate}
              onApprovedDateChange={(d) => {
                setApprovedDate(d);
                setIsPart2Dirty(true);
              }}
              fileSentToTecSecondTime={fileSentToTecSecondTime}
              onFileSentToTecSecondTimeChange={(d) => {
                setFileSentToTecSecondTime(d);
                setIsPart2Dirty(true);
              }}
              selectedSupplierId={selectedSupplierId}
              onSelectedSupplierIdChange={(id) => {
                setSelectedSupplierId(id);
                setIsPart2Dirty(true);
              }}
              agreementStartDate={agreementStartDate}
              onAgreementStartDateChange={(d) => {
                setAgreementStartDate(d);
                setIsPart2Dirty(true);
              }}
              agreementEndDate={agreementEndDate}
              onAgreementEndDateChange={(d) => {
                setAgreementEndDate(d);
                setIsPart2Dirty(true);
              }}
              dateOfAward={dateOfAward}
              onDateOfAwardChange={(d) => {
                setDateOfAward(d);
                setIsPart2Dirty(true);
              }}
              deliveryPeriod={deliveryPeriod}
              onDeliveryPeriodChange={(p) => {
                setDeliveryPeriod(p);
                setIsPart2Dirty(true);
              }}
              suppliers={suppliers}
              onSupplierAdded={(newSup) => setSuppliers((prev) => [...prev, newSup])}
              onSuccessMessage={setSuccessMessage}
              onErrorMessage={setServerError}
            />
          </div>
        )}

        {/* TAB 3: CLERK 3 SECTIONS */}
        {activeTab === 'part3' && canViewPart3 && (
          <div className="space-y-6">
            <PartStatusBanner partDetail={liveCompletion.part3} />
            {(fullRecord as any)?.updatedAt && (
              <div className="flex items-center gap-1.5 text-xs text-white/80 font-medium">
                <Clock className="w-3.5 h-3.5" />
                <span>Last updated by Clerk 3 on {new Date((fullRecord as any).updatedAt).toLocaleString()}</span>
              </div>
            )}
            <Clerk3Sections
              readOnly={!canEditPart3}
              sectionTitles={{
                performanceBond: 'Section 6: Performance Bond'
              }}
              performanceBondNumber={performanceBondNumber}
              onPerformanceBondNumberChange={(v) => {
                setPerformanceBondNumber(v);
                setIsPart3Dirty(true);
              }}
              performanceBondBank={performanceBondBank}
              onPerformanceBondBankChange={(v) => {
                setPerformanceBondBank(v);
                setIsPart3Dirty(true);
              }}
              performanceBondBranch={performanceBondBranch}
              onPerformanceBondBranchChange={(v) => {
                setPerformanceBondBranch(v);
                setIsPart3Dirty(true);
              }}
              performanceBondExpiryDate={performanceBondExpiryDate}
              onPerformanceBondExpiryDateChange={(v) => {
                setPerformanceBondExpiryDate(v);
                setIsPart3Dirty(true);
              }}
            />

            {/* Status & Remarks Section */}
            <FormStatusRemarkSection
              status={status}
              onStatusChange={(s) => {
                setStatus(s);
                setIsPart3Dirty(true);
              }}
              statusOptions={statusOptions}
              statusDisabled={!canEditPart3}
              remark={remark}
              onRemarkChange={(r) => {
                setRemark(r);
                setIsPart3Dirty(true);
              }}
              remarkDisabled={!canEditPart3}
              finalRemark={finalRemark}
              onFinalRemarkChange={(fr) => {
                setFinalRemark(fr);
                setIsPart3Dirty(true);
              }}
              finalRemarkDisabled={!canEditPart3}
            />
          </div>
        )}
      </div>

      {/* Optional: Skip workflow to completed checkbox when all parts completed or in progress */}
      {!isViewOnlyPage && (
        <div className="flex items-center justify-end px-2">
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700 bg-white/80 backdrop-blur-sm px-3.5 py-2 rounded-lg border border-slate-200 shadow-sm cursor-pointer hover:bg-white transition-colors">
            <input
              type="checkbox"
              checked={skipWorkflowToCompleted}
              onChange={(e) => setSkipWorkflowToCompleted(e.target.checked)}
              className="rounded border-slate-300 text-[#bd5d2a] focus:ring-[#bd5d2a] h-4 w-4"
            />
            <span>Mark parts as completed (skip clerk workflow)</span>
          </label>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          STICKY BOTTOM ACTION BAR (Matching width of cards)
          ───────────────────────────────────────────────────────────── */}
      <FormActionBar
        onCancel={() => navigate('/admin/records')}
        cancelLabel="Cancel"
        cancelDisabled={isSaving}
        submitLabel={isSaving && saveAllProgress ? saveAllProgress : 'Save All Parts'}
        onSubmit={handleSaveAllParts}
        isSubmitting={isSaving}
        submitDisabled={isSaving}
        hideSubmit={isViewOnlyPage}
        secondaryAction={
          !isViewOnlyPage
            ? {
              label: isSaving && !saveAllProgress ? 'Saving...' : 'Save This Part',
              onClick: handleSaveThisPart,
              disabled: isSaving,
              variant: 'outline'
            }
            : undefined
        }
        statusText={
          isPart1Dirty || isPart2Dirty || isPart3Dirty ? (
            <span className="text-amber-700 font-semibold flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
              Unsaved changes in active session
            </span>
          ) : (
            <span>All changes saved or up-to-date</span>
          )
        }
        extraActions={
          isViewOnlyPage && canAnyEdit && effectiveRecordId ? (
            <button
              type="button"
              onClick={() => navigate(`/admin/records/${effectiveRecordId}/edit`)}
              className="flex items-center gap-2 px-5 py-2 text-sm font-bold text-white bg-[#bd5d2a] hover:bg-[#a34e22] rounded-lg transition-colors shadow-md"
            >
              <Edit2 className="w-4 h-4" />
              <span>Edit Record</span>
            </button>
          ) : null
        }
      />

      {/* Workflow History Timeline Section */}
      {effectiveRecordId && (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-4">
          <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-3 flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#bd5d2a]" />
            <span>Workflow History & Audit Trail</span>
          </h3>
          <WorkflowHistoryTimeline
            history={fullRecord?.workflowHistory || (fullRecord as any)?.workflow_history || []}
          />
        </div>
      )}

      {/* Return / Reopen Note Modal */}
      <ReturnNoteModal
        isOpen={returnModalOpen}
        mode={returnModalMode}
        currentStage={fullRecord?.workflowStage}
        isSubmitting={isReturningWorkflow}
        onConfirm={handleWorkflowReturnConfirm}
        onCancel={() => setReturnModalOpen(false)}
      />
    </div>
  );
}
