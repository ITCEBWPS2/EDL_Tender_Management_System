import { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, FileText, Calendar, Gavel, Shield, AlertCircle, CheckCircle2, Loader2, RefreshCw, ClipboardList, X, UserPlus, Mail, ShieldCheck, AlertTriangle } from 'lucide-react';
import { BankSelect } from '../../components/clerk/BankSelect';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Textarea } from '../../components/ui/Textarea';
import { DatePicker } from '../../components/ui/DatePicker';
import { Department, CategoryItem, Staff } from '../../utils/types';
import {
  isPlCodeRequired,
  PL_CODE_REGEX,
  PL_CODE_PLACEHOLDER,
  PL_CODE_HELP_TEXT,
  PL_CODE_HELP_TEXT_OPTIONAL,
  PL_CODE_ERROR_MESSAGE,
  normalizePlCode
} from '../../config/plCodeRule';
import { apiFetch } from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { WorkflowStageBanner } from '../../components/shared/WorkflowStepper';
import { WorkflowConfirmModal } from '../../components/shared/WorkflowConfirmModal';
import { FormActionBar } from '../../components/shared/FormBottomArea';
import { BecEmailLogCard } from '../../components/records/BecEmailLogCard';
import { MemberSlot } from '../../components/ui/BecMemberPicker';
import { BecCommitteeFields, BecSlotKey, BecFieldKey } from '../../components/shared/BecCommitteeFields';
import { TenderItemsTable, TenderItemRow } from '../../components/clerk/TenderItemsTable';
import { normalizeStoredNumericOnBlur } from '../../utils/amountFormat';
import { buildEdlEmail, validateEdlEmail, getEdlDomain } from '../../utils/edlEmailHelper';
import { extractStaffUnit } from '../../utils/becMember';
import { mapSheetBidderToBidBond } from '../../utils/mapSheetBidderToBidBond';
import { BondType, resolveBondTypeAndBank } from '../../utils/bidSecurity';
import {
  getOpeningSheetForCategory,
  getSection2ValueForCategoryName,
  findCategoryIdForTemplateKey,
  resolveOpeningSheetForTender,
} from '../../config/categoryOpeningSheetMap';
import {
  getRegistryEntry,
  hasOpeningSheetTemplate,
  normalizeRegistryKey,
} from '../../config/openingSheetRegistry';
import { OpeningSheetSection } from '../../components/clerk/OpeningSheetSection';
import { OpeningSheetImportModal } from '../../components/clerk/OpeningSheetImportModal';
import { SheetBidder } from '../../types/openingSheetEmbedded';
import { BidBondTabs } from '../../components/clerk/BidBondTabs';
import { BidBondItem } from '../../types/bidBond';
import { BidTimeSchedule } from '../../components/clerk/BidTimeSchedule';
import { SectionErrorBoundary } from '../../components/clerk/SectionErrorBoundary';
import { getSectionTitle } from '../../config/partSections';
import {
  TimeScheduleData,
  createDefaultTimeSchedule,
  normalizeTimeScheduleInput,
  deriveLegacyDatesFromSchedule
} from '../../config/timeScheduleConfig';

const CLERK1_TENDER_RECORDS_PATH = '/clerk/records';

export function Clerk1TenderFormPage({ embeddedInAdmin = false }: { embeddedInAdmin?: boolean } = {}) {
  const navigate = useNavigate();
  const { id } = useParams();
  const { user } = useAuth();
  const isEdit = !!id;

  // Workflow state
  const [workflowStage, setWorkflowStage] = useState<string>('clerk1_pending');
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [isSubmittingWorkflow, setIsSubmittingWorkflow] = useState(false);

  // Derive role and read-only stage status at the top level
  const isClerk1Role = user?.role === 'clerk1';
  // Rule: Clerk 1 can only edit a tender while it is at stage "clerk1_pending" (including drafts).
  // When isEdit is false (Add Tender), isReadOnlyStage is always false.
  const isReadOnlyStage = Boolean(isEdit && isClerk1Role && workflowStage !== 'clerk1_pending');

  // Form Field States
  const [tenderType, setTenderType] = useState<'T' | 'Q' | null>(isEdit ? 'T' : null);
  const [tenderYear, setTenderYear] = useState<string>(() => new Date().getFullYear().toString());
  const [tenderSeq, setTenderSeq] = useState<string>('');
  const [plCode, setPlCode] = useState<string>('');
  const [tenderItems, setTenderItems] = useState<TenderItemRow[]>([
    { plCode: '', description: '', unitPrice: '' }
  ]);
  const [itemRowErrors, setItemRowErrors] = useState<Record<number, { plCode?: string; description?: string }>>({});
  const [relevantTo, setRelevantTo] = useState<string>('');
  const [category, setCategory] = useState<string>('');
  const [description, setDescription] = useState<string>('');

  // Opening Sheet (Section 2)
  const [openingSheetCategoryId, setOpeningSheetCategoryId] = useState<string>('');
  const [openingSheetType, setOpeningSheetType] = useState<string>('');
  const [openingSheetTypeSource, setOpeningSheetTypeSource] = useState<'auto' | 'manual'>('auto');
  const [openingSheetRemarks, setOpeningSheetRemarks] = useState<string>('');
  const openingSheetOverridden = openingSheetTypeSource === 'manual';
  const [isAutoSelected, setIsAutoSelected] = useState<boolean>(false);
  const [sheetBidders, setSheetBidders] = useState<SheetBidder[]>([]);
  const [recordLoadedVersion, setRecordLoadedVersion] = useState<number>(0);
  const loadedOpeningSheetRef = useRef<{
    openingSheetCategoryId: string;
    openingSheetType: string;
    source: 'auto' | 'manual' | '';
    category: string;
    hasSheetData: boolean;
  } | null>(null);
  const openingSheetHydratedRef = useRef<boolean>(false);

  // Per-type bidders memory to preserve data when switching types
  const [biddersByType, setBiddersByType] = useState<Record<string, SheetBidder[]>>({});

  // Saved documents attached to this tender
  const [savedOpeningDocuments, setSavedOpeningDocuments] = useState<RecordDocument[]>([]);
  const [isExportingOpeningSheet, setIsExportingOpeningSheet] = useState<boolean>(false);

  // Derive suggested opening sheet from current category
  const suggestedOpeningSheet = useMemo(() => {
    return getOpeningSheetForCategory(category);
  }, [category]);

  // Handle Category Change in Section 1 with exact auto-mapping
  const handleCategoryChange = (newCat: string) => {
    setCategory(newCat);
    const nextKey = getSection2ValueForCategoryName(newCat);
    const nextHasTemplate = hasOpeningSheetTemplate(nextKey);
    const nextCatId = findCategoryIdForTemplateKey(nextKey, activeCategories) || nextKey;
    const currentHasBidders = sheetBidders.some(b => b.name?.trim() || b.address?.trim());

    if (openingSheetTypeSource === 'manual' && openingSheetType && openingSheetType !== nextKey) {
      const confirmChange = window.confirm(
        `Change Opening Sheet Type to ${newCat}? Your existing sheet stays saved separately.`
      );
      if (!confirmChange) return;
    } else if (currentHasBidders && openingSheetType && openingSheetType !== nextKey) {
      const confirmChange = window.confirm(
        `Change Opening Sheet Type to ${newCat}? Your existing sheet stays saved separately.`
      );
      if (!confirmChange) return;
    }

    if (openingSheetType && openingSheetType !== nextKey) {
      setBiddersByType(prev => ({ ...prev, [openingSheetType]: sheetBidders }));
    }
    setOpeningSheetCategoryId(nextCatId);
    setOpeningSheetType(nextKey);
    setOpeningSheetTypeSource('auto');
    setIsAutoSelected(nextHasTemplate);
    if (nextHasTemplate) {
      setSheetBidders(biddersByType[nextKey] || []);
    } else {
      setSheetBidders([]);
    }
  };

  const isPlRequired = useMemo(() => isPlCodeRequired(category), [category]);

  // Auto-generation & check state
  const [seqLoading, setSeqLoading] = useState<boolean>(false);
  const [seqError, setSeqError] = useState<string | null>(null);
  const [duplicateError, setDuplicateError] = useState<string | null>(null);
  const [duplicateRecordInfo, setDuplicateRecordInfo] = useState<{
    id: string;
    tenderNumber: string;
    isDraft: boolean;
    workflowStage: string;
    description?: string;
    category?: string;
  } | null>(null);
  const [isCheckingDuplicate, setIsCheckingDuplicate] = useState<boolean>(false);
  const openingSheetActionLockRef = useRef<boolean>(false);
  // Track whether a type has been selected at least once (in add mode)
  const [typeSelected, setTypeSelected] = useState<boolean>(isEdit);
  // Debounce ref for year changes
  const fetchAbortRef = useRef<AbortController | null>(null);
  const checkAbortRef = useRef<AbortController | null>(null);
  const seqEditedManuallyRef = useRef<boolean>(false);
  const tenderSeqRef = useRef<string>('');
  useEffect(() => {
    tenderSeqRef.current = tenderSeq;
  }, [tenderSeq]);

  // Section 3: Time Schedule (auto-derives bidStartDate, paperNoticeDate, bidClosingDate, bidOpenDate, fileSentToTecDate)
  const [timeSchedule, setTimeSchedule] = useState<TimeScheduleData>(() => createDefaultTimeSchedule());
  const [loadedLegacyCompleted, setLoadedLegacyCompleted] = useState<boolean>(false);
  const {
    bidStartDate,
    paperNoticeDate,
    bidClosingDate,
    bidOpenDate,
    fileSentToTecDate
  } = useMemo(() => {
    const d = deriveLegacyDatesFromSchedule(timeSchedule);
    return {
      bidStartDate: d.bidStartDate || '',
      paperNoticeDate: d.paperNoticeDate || '',
      bidClosingDate: d.bidClosingDate || '',
      bidOpenDate: d.bidOpenDate || '',
      fileSentToTecDate: d.fileSentToTecDate || ''
    };
  }, [timeSchedule]);

  // Bid Bond (Section 4) - Array of bid bonds per bidder
  const [bidBonds, setBidBonds] = useState<BidBondItem[]>([]);
  const [activeBidBondTabIndex, setActiveBidBondTabIndex] = useState<number>(0);
  const [bidBondNumber, setBidBondNumber] = useState<string>('');
  const [bidBondType, setBidBondType] = useState<BondType>('');
  const [bidBondBank, setBidBondBank] = useState<string>('');
  const [bidValidityDate, setBidValidityDate] = useState<string>('');
  const [bidBondSource, setBidBondSource] = useState<'manual' | 'opening_sheet'>('manual');
  const [bidBondVerificationStatus, setBidBondVerificationStatus] = useState<string>('pending');
  const [bidBondVerifiedBy, setBidBondVerifiedBy] = useState<string>('');
  const [bidBondVerifiedAt, setBidBondVerifiedAt] = useState<string>('');
  const [bidBondVerificationNote, setBidBondVerificationNote] = useState<string>('');

  // TEC Committee – inline member slots
  const emptySlot = (): MemberSlot => ({ staffId: '', name: '', designation: '', unit: '', email: '' });
  const [committeeNumber, setCommitteeNumber] = useState<string>('');
  const [committeeNumberManuallyEdited, setCommitteeNumberManuallyEdited] = useState<boolean>(false);
  const [chairman, setChairman] = useState<MemberSlot>(emptySlot());
  const [member1, setMember1] = useState<MemberSlot>(emptySlot());
  const [member2, setMember2] = useState<MemberSlot>(emptySlot());
  const [member3, setMember3] = useState<MemberSlot>(emptySlot());

  // Inline new-staff creation modal
  const [inlineNewModalFor, setInlineNewModalFor] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [newDesignation, setNewDesignation] = useState('');
  const [newUnit, setNewUnit] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [emailManuallyEdited, setEmailManuallyEdited] = useState(false);
  const [existingStaffMatch, setExistingStaffMatch] = useState<Staff | null>(null);
  const [newPhone, setNewPhone] = useState('');
  const [newMemberErrors, setNewMemberErrors] = useState<Record<string, string>>({});
  const [isSavingNewMember, setIsSavingNewMember] = useState(false);

  // Inline email-fix modal
  const [editingEmailFor, setEditingEmailFor] = useState<{ slotKey: string; staffId: string; currentEmail: string } | null>(null);
  const [inlineEmailInput, setInlineEmailInput] = useState('');
  const [inlineEmailError, setInlineEmailError] = useState<string | null>(null);
  const [isUpdatingEmail, setIsUpdatingEmail] = useState(false);

  // Dropdown options
  const [departments, setDepartments] = useState<Department[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const activeCategories = useMemo(() => {
    return (categories ?? []).filter(c => !c?.status || c?.status?.toLowerCase() === 'active');
  }, [categories]);
  const [staffList, setStaffList] = useState<Staff[]>([]);
  const [refDataError, setRefDataError] = useState<string | null>(null);
  const [refDataLoading, setRefDataLoading] = useState<boolean>(false);

  // UI status states
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState<boolean>(isEdit);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [validationToast, setValidationToast] = useState<string | null>(null);
  const [emailToast, setEmailToast] = useState<{ message: string; recordId: string } | null>(null);
  const [isDraftRecord, setIsDraftRecord] = useState<boolean>(false);
  const [isDirty, setIsDirty] = useState<boolean>(false);
  const [lastDraftSavedAt, setLastDraftSavedAt] = useState<string | null>(null);
  const currentRecordIdRef = useRef<string | null>(id || null);

  // While a tender is a draft, number segments are editable. Only lock when submitted.
  const isNumberLocked = Boolean(isEdit && !isDraftRecord);

  // Composed Tender Number
  const composedTenderNumber = useMemo(() => {
    const type = tenderType || 'T';
    const formattedSeq = tenderSeq.trim() ? tenderSeq.trim() : 'xxxx';
    const year = tenderYear.trim() || new Date().getFullYear().toString();
    return `WPSII/${type}/${year}/${formattedSeq}`;
  }, [tenderType, tenderYear, tenderSeq]);

  const autoCommitteeNumber = tenderSeq.trim() ? composedTenderNumber : '';

  useEffect(() => {
    if (isReadOnlyStage || isNumberLocked) return;
    if (!committeeNumberManuallyEdited) {
      setCommitteeNumber(autoCommitteeNumber);
    }
  }, [autoCommitteeNumber, committeeNumberManuallyEdited, isReadOnlyStage, isNumberLocked]);

  // ── Auto-suggest sequence number (pre-fill ONLY IF tender already exists) ──
  const fetchNextNumber = useCallback(async (type: 'T' | 'Q', year: string) => {
    // Abort any in-flight request
    if (fetchAbortRef.current) {
      fetchAbortRef.current.abort();
    }
    const controller = new AbortController();
    fetchAbortRef.current = controller;

    setSeqLoading(true);
    setSeqError(null);

    try {
      const res = await apiFetch(
        `/api/tenders/next-number?type=${type}&year=${year}`,
        { signal: controller.signal } as any
      );
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || 'Failed to fetch next number');
      }
      const data = await res.json();
      // Never overwrite a sequence number the user already typed manually
      if (!seqEditedManuallyRef.current && !tenderSeqRef.current.trim()) {
        if (data.nextNumber !== null && data.nextNumber !== undefined) {
          setTenderSeq(String(data.nextNumber));
        } else {
          setTenderSeq('');
        }
      }
      setSeqError(null);
    } catch (err: any) {
      if (err.name === 'AbortError') return; // cancelled – ignore
      setSeqError(err.message || 'Could not fetch next number');
    } finally {
      setSeqLoading(false);
    }
  }, []);

  // Trigger fetch whenever type or year changes (add mode only)
  useEffect(() => {
    if (isEdit || currentRecordIdRef.current) return; // never regenerate in edit mode or when draft exists
    if (!typeSelected || !tenderType) return; // wait until user first clicks T or Q
    const year = tenderYear.trim();
    if (!/^\d{4}$/.test(year)) return; // wait for valid 4-digit year
    fetchNextNumber(tenderType, year);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenderType, tenderYear, typeSelected, isEdit]);

  // Debounced duplicate check as user types
  useEffect(() => {
    if (!tenderType) {
      setDuplicateError(null);
      return;
    }

    const trimmedSeq = tenderSeq.trim();
    const trimmedYear = tenderYear.trim();

    // Only check if we have digits and a valid 4-digit year
    if (!trimmedSeq || !/^\d+$/.test(trimmedSeq) || !/^\d{4}$/.test(trimmedYear)) {
      setDuplicateError(null);
      return;
    }

    const tenderNum = `WPSII/${tenderType}/${trimmedYear}/${trimmedSeq}`;
    const activeRecordId = id || currentRecordIdRef.current;

    if (checkAbortRef.current) {
      checkAbortRef.current.abort();
    }
    const controller = new AbortController();
    checkAbortRef.current = controller;

    const timer = setTimeout(async () => {
      setIsCheckingDuplicate(true);
      try {
        const excludeParam = activeRecordId ? `&excludeId=${encodeURIComponent(activeRecordId)}` : '';
        const res = await apiFetch(
          `/api/tenders/check-number?tenderNumber=${encodeURIComponent(tenderNum)}${excludeParam}`,
          { signal: controller.signal } as any
        );
        if (res.ok) {
          const data = await res.json();
          if (data.exists) {
            const info = data.existingRecord || null;
            setDuplicateRecordInfo(info);
            const statusLabel = info?.isDraft ? 'Draft' : 'Submitted';
            setDuplicateError(`${tenderNum} already exists (${statusLabel})`);
          } else {
            setDuplicateRecordInfo(null);
            setDuplicateError(null);
          }
        }
      } catch (err: any) {
        if (err.name === 'AbortError') return;
      } finally {
        setIsCheckingDuplicate(false);
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [tenderType, tenderYear, tenderSeq, id]);
  // ─────────────────────────────────────────────────────────────────────────

  // Load dropdowns and existing record if editing
  const loadDropdownData = useCallback(async () => {
    setRefDataLoading(true);
    setRefDataError(null);
    let hasFailure = false;
    try {
      const [depRes, catRes, staffRes] = await Promise.all([
        apiFetch('/api/departments').catch(() => null),
        apiFetch('/api/categories').catch(() => null),
        apiFetch('/api/staff').catch(() => null)
      ]);

      if (depRes && depRes.ok) {
        const depData = await depRes.json().catch(() => []);
        setDepartments(Array.isArray(depData) ? depData : []);
      } else {
        hasFailure = true;
      }
      if (catRes && catRes.ok) {
        const catData = await catRes.json().catch(() => []);
        setCategories(Array.isArray(catData) ? catData : []);
      } else {
        hasFailure = true;
      }
      if (staffRes && staffRes.ok) {
        const staffData = await staffRes.json().catch(() => []);
        setStaffList(Array.isArray(staffData) ? staffData : (staffData?.staff || []));
      }

      if (hasFailure) {
        setRefDataError('Some dropdown data (units/categories) failed to load.');
      }
    } catch (err: any) {
      console.error('Failed to load form reference data:', err);
      setRefDataError(err?.message || 'Failed to load reference data.');
    } finally {
      setRefDataLoading(false);
    }
  }, []);

  const loadRecord = useCallback(async () => {
    if (!isEdit || !id) {
      // Ensure navigating to /add after editing/creating another tender starts completely fresh
      currentRecordIdRef.current = null;
      seqEditedManuallyRef.current = false;
      setTenderType(null);
      setTypeSelected(false);
      setTenderYear(new Date().getFullYear().toString());
      setTenderSeq('');
      setPlCode('');
      setRelevantTo('');
      setCategory('');
      setDescription('');
      setOpeningSheetCategoryId('');
      setOpeningSheetType('');
      setOpeningSheetRemarks('');
      setOpeningSheetTypeSource('auto');
      setIsAutoSelected(false);
      loadedOpeningSheetRef.current = null;
      openingSheetHydratedRef.current = false;
      setSheetBidders([]);
      setTimeSchedule(createDefaultTimeSchedule());
      setLoadedLegacyCompleted(false);
      setDuplicateRecordInfo(null);
      setDuplicateError(null);
      setServerError(null);
      setSuccessMessage(null);
      setErrors({});
      setIsDraftRecord(false);
      setIsDirty(false);
      baselineSnapshotRef.current = null;
      return;
    }
    setIsLoading(true);
    setServerError(null);
    try {
      const res = await apiFetch(`/api/records/${id}`);
      if (!res.ok) throw new Error('Failed to fetch tender record');
      const data = await res.json().catch(() => ({}));

      // Check explicit segment fields first if present
      let loadedType: 'T' | 'Q' | null = null;
      let loadedYear = '';
      let loadedSeq = '';

      if (data.tenderType && ['T', 'Q'].includes(String(data.tenderType).toUpperCase())) {
        loadedType = String(data.tenderType).toUpperCase() as 'T' | 'Q';
      }
      if (data.tenderYear) {
        loadedYear = String(data.tenderYear).trim();
      }
      if (data.tenderSeq !== undefined && data.tenderSeq !== null && String(data.tenderSeq).trim() !== '') {
        loadedSeq = String(data.tenderSeq).trim();
      }

      // Parse stored tender number: WPSII / {T|Q} / {yyyy} / {xxxx}
      const tenderStr = (data.tenderNumber || data.tender_number || '').trim();
      if (!tenderStr.startsWith('DRAFT-') && !tenderStr.includes('DRAFT')) {
        const parts = tenderStr.split('/').map((p: string) => p.trim());
        if (parts.length >= 4 && parts[0].toUpperCase() === 'WPSII' && ['T', 'Q'].includes(parts[1].toUpperCase())) {
          if (!loadedType) loadedType = parts[1].toUpperCase() as 'T' | 'Q';
          if (!loadedYear) loadedYear = parts[2];
          if (!loadedSeq) loadedSeq = parts[3];
        } else {
          const match = tenderStr.match(/^WPSII\s*\/\s*([TQ])\s*\/\s*(\d{4})\s*\/\s*(\d+)$/i);
          if (match) {
            if (!loadedType) loadedType = match[1].toUpperCase() as 'T' | 'Q';
            if (!loadedYear) loadedYear = match[2];
            if (!loadedSeq) loadedSeq = match[3];
          } else if (!loadedSeq) {
            // Fallback if record was created outside Clerk 1 format
            loadedSeq = tenderStr;
          }
        }
      }

      if (loadedType) {
        setTenderType(loadedType);
        setTypeSelected(true);
      }
      if (loadedYear) {
        setTenderYear(loadedYear);
      }
      setTenderSeq(loadedSeq);

      const loadedPl = (data.plCode || data.pl_code || '').toUpperCase();
      setPlCode(loadedPl);
      if (Array.isArray(data.items) && data.items.length > 0) {
        setTenderItems(
          data.items.map((it: any) => ({
            plCode: (it.plCode || '').toUpperCase(),
            description: it.description || '',
            quantity: it.quantity !== undefined && it.quantity !== null ? String(it.quantity) : undefined,
            unit: it.unit || undefined,
            unitPrice:
              it.unitPrice !== undefined && it.unitPrice !== null && String(it.unitPrice) !== ''
                ? normalizeStoredNumericOnBlur(it.unitPrice)
                : ''
          }))
        );
      } else if (loadedPl) {
        setTenderItems([
          { plCode: loadedPl, description: data.description || '', unitPrice: '' }
        ]);
      } else {
        setTenderItems([{ plCode: '', description: '', unitPrice: '' }]);
      }
      setRelevantTo(data.relevantTo || data.relevant_to || '');
      setCategory(data.category || '');
      setDescription(data.description || '');

      // Opening Sheet (Section 2)
      const rawCatId = data.openingSheetCategoryId || data.opening_sheet_category_id || '';
      const rawType = data.openingSheetType || data.opening_sheet_type || '';
      const rawSourceRaw = data.openingSheetTypeSource || data.opening_sheet_type_source || '';
      const isOverridden = rawSourceRaw
        ? rawSourceRaw === 'manual'
        : (data.openingSheetOverridden === true || data.opening_sheet_overridden === true);
      const effectiveSource: 'auto' | 'manual' = isOverridden ? 'manual' : 'auto';

      setOpeningSheetCategoryId(rawCatId);
      setOpeningSheetType(normalizeRegistryKey(rawType));
      setOpeningSheetRemarks(data.openingSheetRemarks || data.opening_sheet_remarks || '');
      setOpeningSheetTypeSource(effectiveSource);
      setIsAutoSelected(effectiveSource === 'auto' && hasOpeningSheetTemplate(rawType));

      // Embedded Opening Sheet data & Bidders
      const opData = data.openingSheetData || data.opening_sheet_data || {};
      const parsedBidders = Array.isArray(opData.bidders)
        ? opData.bidders
        : Array.isArray(data.bidders)
          ? data.bidders
          : [];
      setSheetBidders(parsedBidders);

      const hasSheetData = parsedBidders.some((b: any) => b?.name?.trim() || b?.address?.trim());
      loadedOpeningSheetRef.current = {
        openingSheetCategoryId: rawCatId,
        openingSheetType: rawType,
        source: effectiveSource,
        category: data.category || '',
        hasSheetData
      };
      openingSheetHydratedRef.current = false;
      setRecordLoadedVersion((v) => v + 1);

      const rawStage = data.workflowStage || data.workflow_stage || '';
      const rawIsDraft = data.isDraft === true || data.is_draft === true;
      const isNewSchema = Boolean(
        data.timeSchedule?.schemaVersion === 2 ||
        (Array.isArray(data.timeSchedule?.activities) && data.timeSchedule.activities.length > 0)
      );
      setLoadedLegacyCompleted(Boolean(rawStage && rawStage !== 'clerk1_pending' && !rawIsDraft && !isNewSchema));

      setTimeSchedule(
        normalizeTimeScheduleInput(data.timeSchedule, {
          bidStartDate: data.bidStartDate,
          paperNoticeDate: data.paperNoticeDate || data.paper_notice_date,
          bidOpenDate: data.bidOpenDate,
          bidClosingDate: data.bidClosingDate || data.bid_closing_date,
          fileSentToTecDate: data.fileSentToTecDate,
          bidValidityFrom: data.bidValidityFrom || data.bid_validity_from,
          bidValidityTo: data.bidValidityTo || data.bid_validity_to,
          bidSecurityValidityFrom: data.bidSecurityValidityFrom || data.bid_security_validity_from,
          bidSecurityValidityTo: data.bidSecurityValidityTo || data.bid_security_validity_to
        })
      );

      const savedCommitteeNum = (data.tecCommitteeNumber || data.tec_committee_number || '').trim();
      const loadedTenderNum = (data.tenderNumber || '').trim();
      if (!savedCommitteeNum) {
        setCommitteeNumber(loadedTenderNum);
        setCommitteeNumberManuallyEdited(false);
      } else {
        setCommitteeNumber(savedCommitteeNum);
        setCommitteeNumberManuallyEdited(savedCommitteeNum !== loadedTenderNum);
      }

      // Populate MemberSlot states from structured bec object or legacy stored names
      const resolveSlot = (slotObj: any, fallbackName: string): MemberSlot => ({
        staffId: slotObj?.staffId || '',
        name: (slotObj?.name || fallbackName || '').trim(),
        designation: slotObj?.designation || '',
        unit: slotObj?.unit || '',
        email: slotObj?.email || ''
      });
      setChairman(resolveSlot(data.bec?.chairman, data.tecChairman || data.tec_chairman || ''));
      setMember1(resolveSlot(data.bec?.member1, data.tecMember1 || data.tec_member1 || ''));
      setMember2(resolveSlot(data.bec?.member2, data.tecMember2 || data.tec_member2 || ''));
      setMember3(resolveSlot(data.bec?.member3, data.tecMember3 || data.tec_member3 || ''));

      // Populate bid bonds array per bidder
      let loadedBidBonds: BidBondItem[] = [];
      if (Array.isArray(data.bidBonds) && data.bidBonds.length > 0) {
        loadedBidBonds = data.bidBonds.map((b: any) => ({
          bidderId: b.bidderId || '',
          bidderName: b.bidderName || '',
          bidderAddress: b.bidderAddress || '',
          bidBondNumber: b.bidBondNumber || b.reference || '',
          bank: b.bank || b.issuer || '',
          branch: b.branch || '',
          expiryDate: b.expiryDate ? String(b.expiryDate).slice(0, 10) : '',
          source: b.source || 'opening-sheet',
          verification: b.verification || {
            status: b.bidBondVerificationStatus || 'pending',
            verifiedBy: b.bidBondVerifiedBy || '',
            verifiedAt: b.bidBondVerifiedAt || null,
            remark: b.bidBondVerificationNote || ''
          }
        }));
      } else if (Array.isArray(data.bid_bonds) && data.bid_bonds.length > 0) {
        loadedBidBonds = data.bid_bonds.map((b: any) => {
          const resolved = resolveBondTypeAndBank(b.bondType, b.bank || b.issuer || '');
          return {
            bidderId: b.bidderId || '',
            bidderName: b.bidderName || '',
            bidderAddress: b.bidderAddress || '',
            bidBondNumber: b.bidBondNumber || b.reference || '',
            bondType: resolved.bondType,
            bank: resolved.bondType === 'piv' ? '' : resolved.bank,
            expiryDate: b.expiryDate ? String(b.expiryDate).slice(0, 10) : '',
            source: b.source || 'opening-sheet',
            verification: b.verification || {
              status: 'pending',
              remark: ''
            }
          };
        });
      } else if (parsedBidders.length > 0) {
        // Fallback: populate from opening sheet bidders
        const legacyNum = data.bidBondNumber || data.bid_bond_number || '';
        const legacyResolved = resolveBondTypeAndBank(data.bidBondType || data.bid_bond_type, data.bidBondBank || data.bid_bond_bank || '');
        const legacyExp = data.bidValidityDate || data.bidValidityPeriod || data.bid_validity_period;

        loadedBidBonds = parsedBidders.map((pb: SheetBidder, idx: number) => ({
          bidderId: pb.bidderId || `bidder_${Date.now()}_${idx}`,
          bidderName: pb.name || `Bidder ${idx + 1}`,
          bidderAddress: pb.address || '',
          bidBondNumber: idx === 0 ? legacyNum : '',
          bondType: idx === 0 ? legacyResolved.bondType : '',
          bank: idx === 0 && legacyResolved.bondType !== 'piv' ? legacyResolved.bank : '',
          expiryDate: idx === 0 && legacyExp ? String(legacyExp).slice(0, 10) : '',
          source: 'opening-sheet',
          verification: {
            status: 'pending',
            remark: ''
          }
        }));
      }
      setBidBonds(loadedBidBonds);

      const topResolved = resolveBondTypeAndBank(data.bidBondType || data.bid_bond_type, data.bidBondBank || data.bid_bond_bank || '');
      setBidBondNumber(data.bidBondNumber || data.bid_bond_number || '');
      setBidBondType(topResolved.bondType);
      setBidBondBank(topResolved.bondType === 'piv' ? '' : topResolved.bank);
      const valDate = data.bidValidityDate || data.bidValidityPeriod || data.bid_validity_period;
      setBidValidityDate(valDate ? String(valDate).slice(0, 10) : '');
      setBidBondSource(data.bidBondSource === 'opening_sheet' ? 'opening_sheet' : 'manual');
      setBidBondVerificationStatus(data.bidBondVerificationStatus || data.bid_bond_verification_status || 'pending');
      setBidBondVerifiedBy(data.bidBondVerifiedBy || data.bid_bond_verified_by || '');
      setBidBondVerifiedAt(data.bidBondVerifiedAt || data.bid_bond_verified_at || '');
      setBidBondVerificationNote(data.bidBondVerificationNote || data.bid_bond_verification_note || '');

      setWorkflowStage(data.workflowStage || data.workflow_stage || 'clerk1_pending');
      setIsDraftRecord(data.isDraft === true || data.is_draft === true);
      const recId = data.id || data._id || id;
      currentRecordIdRef.current = recId;

      // Load existing saved documents for this tender
      if (recId) {
        apiFetch(`/api/records/${recId}/documents`)
          .then(async res => {
            if (res.ok) {
              const docs = await res.json().catch(() => []);
              const opDocs = (Array.isArray(docs) ? docs : []).filter((d: RecordDocument) =>
                /^Opening_Sheet_/i.test(d.file_name)
              );
              setSavedOpeningDocuments(opDocs);
            }
          })
          .catch(() => { });
      }
    } catch (err: any) {
      console.error('Failed to load record details:', err);
      setServerError(err.message || 'Failed to load tender record');
    } finally {
      setIsLoading(false);
      setIsDirty(false);
      baselineSnapshotRef.current = null;
    }
  }, [id, isEdit]);

  useEffect(() => {
    loadDropdownData();
    loadRecord();
  }, [loadDropdownData, loadRecord]);

  // Enrich loaded BEC slots with staffList metadata (staffId, designation, unit, email) when available
  useEffect(() => {
    if (isLoading || staffList.length === 0) return;

    const enrichSlot = (slot: MemberSlot): { updated: MemberSlot; changed: boolean } => {
      if (!slot.name && !slot.staffId) return { updated: slot, changed: false };
      if (slot.staffId && slot.designation && slot.unit && slot.email) {
        return { updated: slot, changed: false };
      }
      const matched =
        (slot.staffId
          ? staffList.find(s => ((s as any).id || (s as any)._id) === slot.staffId)
          : undefined) ||
        staffList.find(s => s.name.trim().toLowerCase() === slot.name.trim().toLowerCase());
      if (!matched) return { updated: slot, changed: false };

      const nextStaffId = slot.staffId || (matched as any).id || (matched as any)._id || '';
      const nextDesignation = slot.designation || matched.designation || '';
      const nextUnit = slot.unit || extractStaffUnit(matched);
      const nextEmail = slot.email || matched.email || '';
      if (
        nextStaffId === slot.staffId &&
        nextDesignation === slot.designation &&
        nextUnit === (slot.unit || '') &&
        nextEmail === slot.email
      ) {
        return { updated: slot, changed: false };
      }
      return {
        updated: {
          ...slot,
          staffId: nextStaffId,
          designation: nextDesignation,
          unit: nextUnit,
          email: nextEmail
        },
        changed: true
      };
    };

    const rCh = enrichSlot(chairman);
    const rM1 = enrichSlot(member1);
    const rM2 = enrichSlot(member2);
    const rM3 = enrichSlot(member3);

    if (rCh.changed || rM1.changed || rM2.changed || rM3.changed) {
      if (!isDirty) baselineSnapshotRef.current = null;
      if (rCh.changed) setChairman(rCh.updated);
      if (rM1.changed) setMember1(rM1.updated);
      if (rM2.changed) setMember2(rM2.updated);
      if (rM3.changed) setMember3(rM3.updated);
    }
  }, [staffList, isLoading, chairman, member1, member2, member3, isDirty]);

  // ── BEC Committee: inline slot handlers ──────────────────────────────────────
  const setSlot = (slotKey: string, data: MemberSlot) => {
    if (slotKey === 'chairman') setChairman(data);
    else if (slotKey === 'member1') setMember1(data);
    else if (slotKey === 'member2') setMember2(data);
    else if (slotKey === 'member3') setMember3(data);
  };

  const handleSelectStaff = (slotKey: string, staff: Staff) => {
    setSlot(slotKey, {
      staffId: (staff as any).id || (staff as any)._id || '',
      name: staff.name,
      designation: (staff as any).designation || '',
      unit: extractStaffUnit(staff),
      email: (staff as any).email || ''
    });
    setErrors(prev => { const n = { ...prev }; delete n[slotKey]; return n; });
  };

  const handleClearSlot = (slotKey: string) => {
    setSlot(slotKey, { staffId: '', name: '', designation: '', unit: '', email: '' });
  };

  const handleSection4FieldChange = (slotKey: BecSlotKey, field: BecFieldKey, value: string) => {
    const updater = (prev: MemberSlot): MemberSlot => ({
      ...prev,
      [field]: value
    });
    if (slotKey === 'chairman') setChairman(updater);
    else if (slotKey === 'member1') setMember1(updater);
    else if (slotKey === 'member2') setMember2(updater);
    else if (slotKey === 'member3') setMember3(updater);
    setErrors(prev => {
      if (!prev[slotKey]) return prev;
      const n = { ...prev };
      delete n[slotKey];
      return n;
    });
  };

  const handleResetSlotToStaff = (slotKey: BecSlotKey) => {
    const slot =
      slotKey === 'chairman' ? chairman : slotKey === 'member1' ? member1 : slotKey === 'member2' ? member2 : member3;
    if (!slot.staffId) return;
    const staff = staffList.find(s => ((s as any).id || (s as any)._id) === slot.staffId);
    if (!staff) return;
    handleSelectStaff(slotKey, staff);
  };

  const editedSlots = useMemo(() => {
    const checkEdited = (slot: MemberSlot): boolean => {
      if (!slot.staffId) return false;
      const staff = staffList.find(s => ((s as any).id || (s as any)._id) === slot.staffId);
      if (!staff) return false;
      return (
        slot.name.trim() !== (staff.name || '').trim() ||
        (slot.designation || '').trim() !== (staff.designation || '').trim() ||
        (slot.unit || '').trim() !== extractStaffUnit(staff)
      );
    };
    return {
      chairman: checkEdited(chairman),
      member1: checkEdited(member1),
      member2: checkEdited(member2),
      member3: checkEdited(member3)
    };
  }, [chairman, member1, member2, member3, staffList]);

  // Inline new staff member save
  const handleSaveInlineNewMember = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!newName.trim()) errs.name = 'Full Name is required';
    if (!newEmail.trim()) {
      errs.email = 'Email address is required';
    } else {
      const emailCheck = validateEdlEmail(newEmail.trim());
      if (!emailCheck.valid) {
        errs.email = emailCheck.error || 'Invalid email address';
      }
    }
    if (Object.keys(errs).length > 0) { setNewMemberErrors(errs); return; }
    setIsSavingNewMember(true);
    setNewMemberErrors({});
    try {
      const cleanEmail = newEmail.trim().toLowerCase();
      const res = await apiFetch('/api/staff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newName.trim(),
          email: cleanEmail,
          designation: newDesignation.trim(),
          area: newUnit.trim(),
          unit: newUnit.trim(),
          phone: newPhone.trim(),
          source: 'committee'
        })
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 409 && data.existingStaff) {
          setExistingStaffMatch(data.existingStaff);
        }
        throw new Error(data.message || 'Failed to save new staff member');
      }
      const createdStaff: Staff = {
        id: data._id || data.id,
        name: data.name,
        email: data.email || '',
        designation: data.designation || '',
        area: data.area || newUnit.trim(),
        unit: data.unit || data.area || newUnit.trim()
      };
      setStaffList(prev => [createdStaff, ...prev.filter(s => ((s as any).id || (s as any)._id) !== createdStaff.id)]);
      if (inlineNewModalFor) {
        handleSelectStaff(inlineNewModalFor, createdStaff);
      }
      setInlineNewModalFor(null);
      setNewName(''); setNewDesignation(''); setNewUnit(''); setNewEmail(''); setNewPhone('');
      setEmailManuallyEdited(false);
      setExistingStaffMatch(null);
    } catch (err: any) {
      setNewMemberErrors(prev => ({ ...prev, general: err.message || 'Failed to save member' }));
    } finally {
      setIsSavingNewMember(false);
    }
  };

  // Inline email fix save
  const handleSaveInlineEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inlineEmailInput.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inlineEmailInput.trim())) {
      setInlineEmailError('Please enter a valid email address'); return;
    }
    if (!editingEmailFor?.staffId) { setInlineEmailError('Staff ID missing'); return; }
    setIsUpdatingEmail(true);
    setInlineEmailError(null);
    try {
      const cleanEmail = inlineEmailInput.trim().toLowerCase();
      const res = await apiFetch(`/api/staff/${editingEmailFor.staffId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to update email');
      setStaffList(prev => prev.map(s => ((s as any).id || (s as any)._id) === editingEmailFor.staffId ? { ...s, email: cleanEmail } : s));
      const slotKey = editingEmailFor.slotKey;
      if (slotKey === 'chairman') setChairman(prev => ({ ...prev, email: cleanEmail }));
      else if (slotKey === 'member1') setMember1(prev => ({ ...prev, email: cleanEmail }));
      else if (slotKey === 'member2') setMember2(prev => ({ ...prev, email: cleanEmail }));
      else if (slotKey === 'member3') setMember3(prev => ({ ...prev, email: cleanEmail }));
      setEditingEmailFor(null);
      setInlineEmailInput('');
    } catch (err: any) {
      setInlineEmailError(err.message || 'Failed to update email');
    } finally {
      setIsUpdatingEmail(false);
    }
  };

  const mergeSheetBiddersIntoBidBonds = useCallback(
    (rawBidders: any[], sheetBidSecurityAmount?: string) => {
      setBidBonds((prevBonds) => {
        const existingMap = new Map<string, BidBondItem>();
        const manualBonds: BidBondItem[] = [];

        prevBonds.forEach((bond) => {
          if (bond.source === 'manual') {
            manualBonds.push(bond);
          } else if (bond.bidderId) {
            existingMap.set(bond.bidderId, bond);
          }
        });

        const seenIds = new Set<string>();
        const syncedSheetBonds: BidBondItem[] = rawBidders.map((sb, idx) => {
          const mapped = mapSheetBidderToBidBond(sb, idx, sheetBidSecurityAmount);
          seenIds.add(mapped.bidderId);
          const existing = existingMap.get(mapped.bidderId);

          if (existing) {
            const edits = (existing as any).manualEdits || {};
            const nextBondType = edits.bondType ? (existing.bondType || '') : mapped.bondType;
            const nextBank = nextBondType === 'piv' ? '' : (edits.bank ? existing.bank : mapped.bank);
            return {
              ...existing,
              bidderName: edits.bidderName ? existing.bidderName : mapped.bidderName,
              bidderAddress: edits.bidderAddress ? existing.bidderAddress : mapped.bidderAddress,
              bidBondNumber: edits.bidBondNumber ? existing.bidBondNumber : mapped.bidBondNumber,
              bondType: nextBondType,
              bank: nextBank,
              expiryDate: edits.expiryDate ? existing.expiryDate : mapped.expiryDate,
              source: 'opening-sheet',
              removedFromSheet: false
            } as BidBondItem;
          }

          return {
            bidderId: mapped.bidderId,
            bidderName: mapped.bidderName,
            bidderAddress: mapped.bidderAddress,
            bidBondNumber: mapped.bidBondNumber,
            bondType: mapped.bondType,
            bank: mapped.bondType === 'piv' ? '' : mapped.bank,
            expiryDate: mapped.expiryDate,
            source: 'opening-sheet',
            verification: {
              status: 'pending',
              remark: ''
            }
          };
        });

        // Keep removed sheet rows only if they have manual data
        const removedWithData: BidBondItem[] = [];
        existingMap.forEach((bond, bId) => {
          if (!seenIds.has(bId)) {
            const hasManual =
              Boolean((bond as any).manualEdits && Object.values((bond as any).manualEdits).some(Boolean)) ||
              Boolean(bond.bidBondNumber || bond.bondType || bond.bank || bond.expiryDate);
            if (hasManual) {
              removedWithData.push({ ...bond, removedFromSheet: true } as BidBondItem);
            }
          }
        });

        return [...syncedSheetBonds, ...removedWithData, ...manualBonds];
      });
    },
    []
  );

  const [syncingSheet, setSyncingSheet] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  const syncFromOpeningSheet = useCallback(
    async (showToast = false) => {
      if (!id) return;
      setSyncingSheet(true);
      try {
        const res = await apiFetch(`/api/opening-sheets/tender/${id}`);
        if (res.ok) {
          const sheet = await res.json();
          const bidders = Array.isArray(sheet?.bidders) ? sheet.bidders : [];
          if (bidders.length > 0) {
            mergeSheetBiddersIntoBidBonds(bidders, sheet?.bidSecurityAmount || '');
            if (showToast) {
              setSyncMessage(`Updated ${bidders.length} bidder${bidders.length === 1 ? '' : 's'} from the opening sheet`);
              setTimeout(() => setSyncMessage(null), 4000);
            }
          } else if (showToast) {
            setSyncMessage('No bidders found in the saved opening sheet');
            setTimeout(() => setSyncMessage(null), 4000);
          }
        }
      } catch {
        // ignore network errors during background sync
      } finally {
        setSyncingSheet(false);
      }
    },
    [id, mergeSheetBiddersIntoBidBonds]
  );

  useEffect(() => {
    if (!isEdit || !id) return;
    syncFromOpeningSheet(false);
    const onFocus = () => syncFromOpeningSheet(false);
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [isEdit, id, syncFromOpeningSheet]);

  // Sync bid bonds array with opening sheet bidders
  // Stable ID linking: opening sheet bidderId <-> bidBonds bidderId
  useEffect(() => {
    if (isLoading) return;
    if (sheetBidders.length === 0) return;
    mergeSheetBiddersIntoBidBonds(sheetBidders);
  }, [sheetBidders, isLoading, mergeSheetBiddersIntoBidBonds]);

  // Serialize form state for reliable dirty detection without false positives on load
  const getFormStateSnapshot = useCallback(() => {
    return JSON.stringify({
      tenderType,
      tenderYear: tenderYear.trim(),
      tenderSeq: tenderSeq.trim(),
      plCode: normalizePlCode(plCode),
      tenderItems,
      relevantTo: relevantTo.trim(),
      category: category.trim(),
      description: description.trim(),
      openingSheetCategoryId,
      openingSheetType,
      openingSheetTypeSource,
      openingSheetRemarks: openingSheetRemarks ? openingSheetRemarks.trim() : '',
      openingSheetOverridden,
      timeSchedule,
      committeeNumber: committeeNumber.trim(),
      chairman: { staffId: chairman.staffId || '', name: chairman.name || '', designation: chairman.designation || '', unit: chairman.unit || '', email: chairman.email || '' },
      member1: { staffId: member1.staffId || '', name: member1.name || '', designation: member1.designation || '', unit: member1.unit || '', email: member1.email || '' },
      member2: { staffId: member2.staffId || '', name: member2.name || '', designation: member2.designation || '', unit: member2.unit || '', email: member2.email || '' },
      member3: { staffId: member3.staffId || '', name: member3.name || '', designation: member3.designation || '', unit: member3.unit || '', email: member3.email || '' },
      bidBonds: (bidBonds || []).map(b => ({
        bidderId: b.bidderId || '',
        num: b.bidBondNumber || '',
        bondType: b.bondType || '',
        bank: b.bank || '',
        exp: b.expiryDate || ''
      }))
    });
  }, [
    tenderType, tenderYear, tenderSeq, plCode, tenderItems, relevantTo, category, description,
    openingSheetCategoryId, openingSheetType, openingSheetTypeSource, openingSheetRemarks, openingSheetOverridden,
    timeSchedule,
    committeeNumber,
    chairman.staffId, chairman.name, chairman.designation, chairman.unit, chairman.email,
    member1.staffId, member1.name, member1.designation, member1.unit, member1.email,
    member2.staffId, member2.name, member2.designation, member2.unit, member2.email,
    member3.staffId, member3.name, member3.designation, member3.unit, member3.email,
    bidBonds
  ]);

  const baselineSnapshotRef = useRef<string | null>(null);

  useEffect(() => {
    if (isLoading) return;
    const current = getFormStateSnapshot();
    if (baselineSnapshotRef.current === null) {
      baselineSnapshotRef.current = current;
      setIsDirty(false);
      return;
    }
    setIsDirty(current !== baselineSnapshotRef.current);
  }, [getFormStateSnapshot, isLoading]);

  // Warn before leaving with unsaved changes
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  // Safety net: intercept in-app navigation (like sidebar links) when dirty
  useEffect(() => {
    const handleDocumentClick = (e: MouseEvent) => {
      if (!isDirty) return;
      const target = e.target as HTMLElement;
      const anchor = target.closest('a');
      if (anchor && anchor.href && !anchor.target && anchor.origin === window.location.origin) {
        // Skip links within the form or opening sheet section
        if (anchor.closest('#section-opening-sheet') || anchor.closest('form')) return;
        const confirmLeave = window.confirm('You have unsaved changes. Are you sure you want to leave this page?');
        if (!confirmLeave) {
          e.preventDefault();
          e.stopPropagation();
        }
      }
    };
    document.addEventListener('click', handleDocumentClick, true);
    return () => document.removeEventListener('click', handleDocumentClick, true);
  }, [isDirty]);

  // Validate format only for Save Draft
  const validateDraft = () => {
    const draftErrors: Record<string, string> = {};

    // If plCode provided, check format
    const normalizedPl = normalizePlCode(plCode);
    if (normalizedPl && !PL_CODE_REGEX.test(normalizedPl)) {
      draftErrors.plCode = PL_CODE_ERROR_MESSAGE;
    }

    // Committee emails validation (only if email provided)
    if (chairman.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(chairman.email.trim())) {
      draftErrors.chairman = 'Chairman email format is invalid';
    }
    if (member1.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(member1.email.trim())) {
      draftErrors.member1 = 'Member 1 email format is invalid';
    }
    if (member2.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(member2.email.trim())) {
      draftErrors.member2 = 'Member 2 email format is invalid';
    }
    if (member3.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(member3.email.trim())) {
      draftErrors.member3 = 'Member 3 email format is invalid';
    }

    setErrors(draftErrors);
    return draftErrors;
  };

  const buildValidationSummary = (errMap: Record<string, string>): string => {
    const keys = Object.keys(errMap);
    const hasSec1 = keys.some((k) =>
      ['tenderType', 'tenderSeq', 'tenderYear', 'plCode', 'relevantTo', 'category', 'description'].includes(k)
    );
    const hasSec3 = keys.some((k) =>
      [
        'timeScheduleStep1',
        'timeScheduleStep5',
        'timeScheduleStep6',
        'timeScheduleOrder',
        'bidValidityPeriod',
        'bidSecurityValidityPeriod'
      ].includes(k)
    );
    const hasSec4 = keys.some((k) => ['chairman', 'member1', 'member2', 'member3'].includes(k));
    const hasSec5 = keys.some((k) => k.startsWith('bidBonds['));

    if (hasSec4 && !hasSec1 && !hasSec3 && !hasSec5) {
      return 'Please complete Section 4: BEC Committee before submitting';
    }

    const sections: string[] = [];
    if (hasSec1) sections.push('Section 1: Tender Information');
    if (hasSec3) sections.push('Section 3: Time Schedule');
    if (hasSec4) sections.push('Section 4: BEC Committee');
    if (hasSec5) sections.push('Section 5: Bid Bond');

    if (sections.length === 1) {
      return `Please complete ${sections[0]} before submitting`;
    }
    if (sections.length > 1) {
      return `Please complete required fields in ${sections.join(', ')} before submitting`;
    }
    return 'Please complete all required fields before submitting';
  };

  const focusFirstInvalidField = (errMap: Record<string, string>) => {
    setTimeout(() => {
      const selectors: Array<{ match: boolean; selector: string }> = [
        { match: Boolean(errMap.tenderType || errMap.tenderSeq || errMap.tenderYear), selector: '#tender-seq-input' },
        { match: Boolean(errMap.plCode), selector: 'input[placeholder*="A02122"], [data-pl-input]' },
        { match: Boolean(errMap.relevantTo), selector: 'select[name="relevantTo"]' },
        { match: Boolean(errMap.category), selector: 'select[name="category"]' },
        { match: Boolean(errMap.description), selector: 'textarea[name="description"]' },
        {
          match: Boolean(
            errMap.timeScheduleStep1 ||
              errMap.timeScheduleStep5 ||
              errMap.timeScheduleStep6 ||
              errMap.timeScheduleOrder ||
              errMap.bidValidityPeriod ||
              errMap.bidSecurityValidityPeriod
          ),
          selector: '#section-important-dates'
        },
        { match: Boolean(errMap.chairman), selector: '#bec-chairman-name' },
        { match: Boolean(errMap.member1), selector: '#bec-member1-name' },
        { match: Boolean(errMap.member2), selector: '#bec-member2-name' },
        { match: Boolean(errMap.member3), selector: '#bec-member3-name' },
        {
          match: Object.keys(errMap).some((k) => k.startsWith('bidBonds[')),
          selector: '#section-bid-bond'
        }
      ];

      for (const entry of selectors) {
        if (!entry.match) continue;
        const targetEl = document.querySelector(entry.selector) as HTMLElement | null;
        if (targetEl) {
          targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
          if (typeof targetEl.focus === 'function' && ['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON'].includes(targetEl.tagName)) {
            targetEl.focus({ preventScroll: true });
          } else {
            const innerInput = targetEl.querySelector('input:not([disabled]), select:not([disabled]), textarea:not([disabled])') as HTMLElement | null;
            innerInput?.focus?.({ preventScroll: true });
          }
          break;
        }
      }
    }, 30);
  };

  // Form Validation (Full check for Submit)
  const validateFormWithDetails = (): { valid: boolean; errors: Record<string, string> } => {
    const newErrors: Record<string, string> = {};

    // 1. Tender Number validation
    if (!tenderType) {
      newErrors.tenderType = 'Please select T (Tender) or Q (Quotation)';
    }

    if (!tenderSeq.trim()) {
      newErrors.tenderSeq = 'Sequence number is required';
    } else if (!/^\d+$/.test(tenderSeq.trim())) {
      newErrors.tenderSeq = 'Sequence number must contain digits only';
    } else if (tenderSeq.trim().length > 6) {
      newErrors.tenderSeq = 'Sequence number must not exceed 6 digits';
    }

    if (duplicateError) {
      newErrors.tenderSeq = duplicateError;
    }

    if (!tenderYear.trim() || !/^\d{4}$/.test(tenderYear.trim())) {
      newErrors.tenderYear = 'Year must be a 4-digit number (e.g. 2026)';
    }

    // Block save while sequence is still loading or checking
    if (seqLoading) {
      newErrors.tenderSeq = 'Sequence number is still loading, please wait';
    }
    if (isCheckingDuplicate) {
      newErrors.tenderSeq = 'Checking tender number availability, please wait';
    }
    if (seqError) {
      newErrors.tenderSeq = 'Please fix the sequence number error before saving';
    }

    // 2. PL Code / Items validation
    const nextRowErrors: Record<number, { plCode?: string; description?: string }> = {};
    if (isPlRequired) {
      if (!tenderItems || tenderItems.length === 0) {
        newErrors.plCode = 'At least one item with a PL Code is required';
      } else {
        const seenCodes = new Set<string>();
        tenderItems.forEach((row, idx) => {
          const code = normalizePlCode(row.plCode);
          if (!code) {
            nextRowErrors[idx] = { ...nextRowErrors[idx], plCode: 'PL Code is required' };
          } else if (!PL_CODE_REGEX.test(code)) {
            nextRowErrors[idx] = { ...nextRowErrors[idx], plCode: PL_CODE_ERROR_MESSAGE };
          } else if (seenCodes.has(code)) {
            nextRowErrors[idx] = { ...nextRowErrors[idx], plCode: 'PL code already added' };
          } else {
            seenCodes.add(code);
          }
          if (!row.description || !row.description.trim()) {
            nextRowErrors[idx] = { ...nextRowErrors[idx], description: 'Description is required' };
          }
        });
        if (Object.keys(nextRowErrors).length > 0) {
          newErrors.plCode = 'Please fix the item PL Code / Description errors above';
        }
      }
    }
    setItemRowErrors(nextRowErrors);

    // 3. Relevant To (Unit)
    if (!relevantTo.trim()) {
      newErrors.relevantTo = 'Please select a Unit';
    }

    // 4. Category
    if (!category.trim()) {
      newErrors.category = 'Please select a Category';
    }

    // 5. Description
    if (!description.trim()) {
      newErrors.description = 'Description is required';
    }

    // Section 2: Opening Sheet validation (optional or if sheet type selected)
    // Keep it non-blocking if empty, but if type is selected bidders can be entered

    // 6. Section 3: Time Schedule validation (rows 1, 5, 6 + Bid Validity & Bid Security Validity + chronological order)
    const scheduleActivities = Array.isArray(timeSchedule?.activities) ? timeSchedule.activities : [];
    const s1 = scheduleActivities.find((a) => a.id === 1)?.date || '';
    const s5 = scheduleActivities.find((a) => a.id === 5)?.date || '';
    const s6 = scheduleActivities.find((a) => a.id === 6)?.date || '';
    const bvFrom = timeSchedule?.bidValidity?.from || '';
    const bvTo = timeSchedule?.bidValidity?.to || '';
    const bsvFrom = timeSchedule?.bidSecurityValidity?.from || '';
    const bsvTo = timeSchedule?.bidSecurityValidity?.to || '';

    if (!loadedLegacyCompleted) {
      if (!s1) newErrors.timeScheduleStep1 = 'Initiation of Bid date (Activity 1) is required';
      if (!s5) newErrors.timeScheduleStep5 = 'Publishing of Bid date (Activity 5) is required';
      if (!s6) newErrors.timeScheduleStep6 = 'Closing of Bid date (Activity 6) is required';
      if (!bvFrom || !bvTo) {
        newErrors.bidValidityPeriod = 'Bid Validity Period (From and To) is required';
      }
      if (!bsvFrom || !bsvTo) {
        newErrors.bidSecurityValidityPeriod = 'Bid Security Validity Period (From and To) is required';
      }
    }

    if (s1 && s5 && s5 < s1) {
      newErrors.timeScheduleOrder = 'Publishing of Bid date cannot be earlier than Initiation of Bid date.';
    } else if (s5 && s6 && s6 <= s5) {
      newErrors.timeScheduleOrder = 'Closing of Bid date must be after Publishing of Bid date.';
    }
    if (bvFrom && bvTo && bvTo <= bvFrom) {
      newErrors.bidValidityPeriod = 'Bid Validity Period "To" date must be after "From" date.';
    }
    if (bsvFrom && bsvTo && bsvTo <= bsvFrom) {
      newErrors.bidSecurityValidityPeriod = 'Bid Security Validity Period "To" date must be after "From" date.';
    }

    // 7. BEC Committee validation: Chairman, Member 1, Member 2 are required (name at minimum); duplicate check
    if (!chairman.name || !chairman.name.trim()) {
      newErrors.chairman = 'Chairman is required';
    } else if (chairman.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(chairman.email.trim())) {
      newErrors.chairman = 'Chairman email format is invalid';
    }

    if (!member1.name || !member1.name.trim()) {
      newErrors.member1 = 'Member 1 is required';
    } else if (member1.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(member1.email.trim())) {
      newErrors.member1 = 'Member 1 email format is invalid';
    }

    if (!member2.name || !member2.name.trim()) {
      newErrors.member2 = 'Member 2 is required';
    } else if (member2.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(member2.email.trim())) {
      newErrors.member2 = 'Member 2 email format is invalid';
    }

    if (member3.name && member3.name.trim()) {
      if (member3.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(member3.email.trim())) {
        newErrors.member3 = 'Member 3 email format is invalid';
      }
    }

    // Duplicate committee member check
    const namesList = [
      { role: 'Chairman', slot: chairman, key: 'chairman' },
      { role: 'Member 1', slot: member1, key: 'member1' },
      { role: 'Member 2', slot: member2, key: 'member2' },
      ...(member3.name && member3.name.trim() ? [{ role: 'Member 3', slot: member3, key: 'member3' }] : [])
    ];

    const seenIds = new Set<string>();
    const seenNames = new Set<string>();

    for (const item of namesList) {
      const staffId = item.slot.staffId ? item.slot.staffId.trim() : '';
      const normName = item.slot.name ? item.slot.name.trim().toLowerCase() : '';

      if (staffId && seenIds.has(staffId)) {
        newErrors[item.key] = `${item.role} cannot be the same person as another committee member`;
      } else if (normName && seenNames.has(normName)) {
        newErrors[item.key] = `${item.role} cannot be the same person as another committee member`;
      }

      if (staffId) seenIds.add(staffId);
      if (normName) seenNames.add(normName);
    }

    // 8. Section 5: Bid Bond validation per bidder (required for Submit to Clerk 2)
    let firstInvalidBidderIndex: number | null = null;
    bidBonds.forEach((bond, idx) => {
      let hasBidderError = false;
      if (!bond.bidBondNumber || !bond.bidBondNumber.trim()) {
        newErrors[`bidBonds[${idx}].bidBondNumber`] = 'Bid Bond Number is required';
        hasBidderError = true;
      }
      const resolvedBond = resolveBondTypeAndBank(bond.bondType, bond.bank);
      if (resolvedBond.bondType === 'bank' || resolvedBond.bondType === 'cheque') {
        if (!resolvedBond.bank) {
          newErrors[`bidBonds[${idx}].bank`] = 'Select the bank';
          hasBidderError = true;
        }
      } else if (resolvedBond.bondType === 'piv') {
        // PIV does not require a bank
      } else if (!resolvedBond.bank) {
        newErrors[`bidBonds[${idx}].bank`] = 'Select the bank';
        hasBidderError = true;
      }
      if (!bond.expiryDate) {
        newErrors[`bidBonds[${idx}].expiryDate`] = 'Bid Bond Expired on is required';
        hasBidderError = true;
      } else if (s6 && String(bond.expiryDate).slice(0, 10) < s6) {
        newErrors[`bidBonds[${idx}].expiryDate`] = 'Bid Bond expiry date must not be before Closing of Bid (Step 6) date';
        hasBidderError = true;
      }

      if (hasBidderError && firstInvalidBidderIndex === null) {
        firstInvalidBidderIndex = idx;
      }
    });

    if (firstInvalidBidderIndex !== null) {
      setActiveBidBondTabIndex(firstInvalidBidderIndex);
    }

    setErrors(newErrors);
    return { valid: Object.keys(newErrors).length === 0, errors: newErrors };
  };

  const validateForm = () => validateFormWithDetails().valid;

  // Save Record Internal helper
  const saveRecordInternal = async (opts: { isDraft?: boolean; isAutoSave?: boolean; overrideOpeningSheetType?: string; explicitTenderNumber?: string; skipEditNavigation?: boolean } = {}): Promise<any> => {
    const isDraft = opts.isDraft ?? false;
    const isAutoSave = opts.isAutoSave ?? false;
    const activeSheetType = opts.overrideOpeningSheetType !== undefined ? opts.overrideOpeningSheetType : openingSheetType;

    if (!isAutoSave) {
      setServerError(null);
      setSuccessMessage(null);
    }

    if (isDraft) {
      // Drafts allow partial data without blocking validation
    } else {
      if (!validateForm() || !tenderType) {
        return null;
      }
    }

    if (!isAutoSave) {
      setIsSaving(true);
    }

    const resolvedType = tenderType || 'T';
    const resolvedYear = tenderYear.trim() || new Date().getFullYear().toString();
    const resolvedSeq = tenderSeq.trim();
    let finalTenderNumber = opts.explicitTenderNumber || '';
    if (!finalTenderNumber && resolvedSeq) {
      finalTenderNumber = `WPSII/${resolvedType}/${resolvedYear}/${resolvedSeq}`;
    }

    const formattedItems = isPlRequired
      ? tenderItems
          .map(row => {
            const rawPrice = String(row.unitPrice || '').replace(/,/g, '').trim();
            const parsedPrice = rawPrice !== '' && Number.isFinite(Number(rawPrice)) ? Number(rawPrice) : null;
            return {
              plCode: normalizePlCode(row.plCode),
              description: row.description.trim(),
              quantity:
                row.quantity !== undefined && row.quantity !== '' && Number.isFinite(Number(row.quantity))
                  ? Number(row.quantity)
                  : null,
              unit: row.unit ? row.unit.trim() : '',
              unitPrice: parsedPrice
            };
          })
          .filter(it => it.plCode || it.description)
      : [];

    const payload: any = {
      tenderType: resolvedType,
      tenderYear: resolvedYear,
      tenderSeq: resolvedSeq,
      plCode: formattedItems[0]?.plCode || normalizePlCode(plCode),
      items: formattedItems,
      relevantTo: relevantTo.trim(),
      category: category.trim(),
      description: description.trim(),
      openingSheetCategoryId,
      openingSheetType: activeSheetType || '',
      openingSheetTypeSource,
      openingSheetRemarks: openingSheetRemarks ? openingSheetRemarks.trim() : '',
      openingSheetOverridden,
      openingSheetData: {
        sheetType: activeSheetType || '',
        remarks: openingSheetRemarks ? openingSheetRemarks.trim() : '',
        bidders: sheetBidders
      },
      bidders: sheetBidders,
      bidStartDate: bidStartDate || null,
      paperNoticeDate: paperNoticeDate || null,
      bidClosingDate: bidClosingDate || null,
      bidOpenDate: bidOpenDate || null,
      fileSentToTecDate: fileSentToTecDate || null,
      bidValidityFrom: timeSchedule?.bidValidity?.from || null,
      bidValidityTo: timeSchedule?.bidValidity?.to || null,
      bidSecurityValidityFrom: timeSchedule?.bidSecurityValidity?.from || null,
      bidSecurityValidityTo: timeSchedule?.bidSecurityValidity?.to || null,
      timeSchedule,
      tecCommitteeNumber: committeeNumber || '',
      tecChairman: chairman.name || '',
      tecMember1: member1.name || '',
      tecMember2: member2.name || '',
      tecMember3: member3.name || '',
      bec: (() => {
        const toBecSlotPayload = (slot: MemberSlot) => {
          const hasAny =
            Boolean(slot.staffId?.trim()) ||
            Boolean(slot.name?.trim()) ||
            Boolean(slot.designation?.trim()) ||
            Boolean(slot.unit?.trim()) ||
            Boolean(slot.email?.trim());
          return hasAny ? { ...slot, unit: slot.unit || '' } : null;
        };
        return {
          chairman: toBecSlotPayload(chairman),
          member1: toBecSlotPayload(member1),
          member2: toBecSlotPayload(member2),
          member3: toBecSlotPayload(member3)
        };
      })(),
      bidBonds: bidBonds.map(({ branch: _omitBranch, ...rest }) => {
        const normType = rest.bondType || '';
        return {
          ...rest,
          bondType: normType,
          bank: normType === 'piv' || !normType ? '' : (rest.bank || '')
        };
      }),
      bidBondNumber: bidBonds[0]?.bidBondNumber ? bidBonds[0].bidBondNumber.trim() : (bidBondNumber ? bidBondNumber.trim() : ''),
      bidBondType: bidBonds[0]?.bondType !== undefined ? (bidBonds[0].bondType || '') : bidBondType,
      bidBondBank:
        (bidBonds[0]?.bondType || bidBondType) === 'piv'
          ? ''
          : (bidBonds[0]?.bank ? bidBonds[0].bank.trim() : (bidBondBank ? bidBondBank.trim() : '')),
      bidValidityDate: bidBonds[0]?.expiryDate || bidValidityDate || null,
      bidValidityPeriod: bidBonds[0]?.expiryDate || bidValidityDate || null,
      bidBondSource,
      workflowStage: 'clerk1_pending',
      isDraft
    };

    if (finalTenderNumber) {
      payload.tenderNumber = finalTenderNumber;
    }

    const activeId = currentRecordIdRef.current;
    const targetUrl = activeId ? `/api/records/${activeId}` : '/api/records';
    const method = activeId ? 'PUT' : 'POST';

    try {
      const res = await apiFetch(targetUrl, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const savedData = await res.json().catch(() => ({}));

      if (!res.ok) {
        if (!isAutoSave) {
          if ((res.status === 409 || res.status === 400) && savedData.message && savedData.message.toLowerCase().includes('already exists')) {
            const info = savedData.existingRecord || null;
            setDuplicateRecordInfo(info);
            const statusLabel = info?.isDraft ? 'Draft' : 'Submitted';
            setDuplicateError(`${finalTenderNumber} already exists (${statusLabel})`);
            setServerError(`Tender Number "${finalTenderNumber}" already exists (${statusLabel}). Please use a unique sequence number or open the existing tender.`);
          } else {
            setServerError(savedData.message || 'Failed to save tender record. Please review the form and try again.');
          }
        }
        return null;
      }

      const recordId = savedData._id || savedData.id || activeId;
      if (recordId) {
        currentRecordIdRef.current = recordId;
        if (!activeId && !isEdit && !opts.skipEditNavigation) {
          navigate(`/clerk/clerk1/tenders/edit/${recordId}`, { replace: true });
        }
      }

      setIsDirty(false);
      baselineSnapshotRef.current = getFormStateSnapshot();
      setIsDraftRecord(isDraft);

      const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setLastDraftSavedAt(nowTime);

      if (isDraft) {
        setSuccessMessage(`Draft saved (${nowTime})`);
      } else {
        const emailSummary = savedData.emailSummary;
        let toastMsg = isEdit
          ? 'Tender record updated successfully!'
          : `Tender record created successfully! Number: ${finalTenderNumber}`;

        if (emailSummary && typeof emailSummary.total === 'number') {
          const { sent = 0, failed = 0, total = 0 } = emailSummary;
          if (total > 0) {
            toastMsg = `Tender saved. BEC emails sent to ${sent} of ${total} members${failed > 0 ? `, ${failed} failed` : ''}.`;
          }
        }

        setSuccessMessage(toastMsg);
        if (recordId) {
          setEmailToast({ message: toastMsg, recordId });
        }
      }

      return savedData;
    } catch (err: any) {
      console.error('Error saving tender record:', err);
      if (!isAutoSave) {
        setServerError(err.message || 'A network error occurred while saving the tender record.');
      }
      return null;
    } finally {
      if (!isAutoSave) {
        setIsSaving(false);
      }
    }
  };

  const handleSaveDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    const draftErrors = validateDraft();
    if (Object.keys(draftErrors).length > 0) {
      const msg = Object.values(draftErrors)[0] || 'Please fix the invalid field format before saving draft.';
      setValidationToast(msg);
      setServerError(msg);
      focusFirstInvalidField(draftErrors);
      return;
    }
    setValidationToast(null);
    await saveRecordInternal({ isDraft: true });
  };

  // Handle user interaction with Opening Sheet Type dropdown inside Section 2 (value = canonical template key or 'other')
  const handleOpeningSheetCategorySelection = useCallback((selectedVal: string) => {
    const resolvedFromCat = !getRegistryEntry(selectedVal)
      ? activeCategories.find((c) => String(c.id || (c as any)._id || '') === selectedVal)
      : undefined;
    const nextKey = resolvedFromCat
      ? getSection2ValueForCategoryName(resolvedFromCat.name)
      : normalizeRegistryKey(selectedVal);

    if (nextKey === openingSheetType) return;

    const entry = getRegistryEntry(nextKey);
    const nextHasTemplate = hasOpeningSheetTemplate(nextKey);
    const nextLabel = entry?.label || resolvedFromCat?.name || nextKey;
    const currentHasBidders = sheetBidders.some(b => b.name?.trim() || b.address?.trim());

    if (currentHasBidders && hasOpeningSheetTemplate(openingSheetType) && openingSheetType !== nextKey) {
      const confirmSwitch = window.confirm(
        `Change Opening Sheet Type to ${nextLabel}? Your existing sheet stays saved separately.`
      );
      if (!confirmSwitch) return;
    }

    if (hasOpeningSheetTemplate(openingSheetType)) {
      setBiddersByType(prev => ({ ...prev, [openingSheetType]: sheetBidders }));
    }

    const nextCatId = findCategoryIdForTemplateKey(nextKey, activeCategories) || nextKey;
    setOpeningSheetCategoryId(nextCatId);
    setOpeningSheetType(nextKey);
    setOpeningSheetTypeSource('manual');
    setIsAutoSelected(false);
    setSheetBidders(nextHasTemplate ? (biddersByType[nextKey] || []) : []);

    if (errors.openingSheetType) {
      setErrors(prev => {
        const next = { ...prev };
        delete next.openingSheetType;
        return next;
      });
    }
  }, [openingSheetType, activeCategories, sheetBidders, biddersByType, errors.openingSheetType]);

  const handleResetOpeningSheetToAuto = useCallback(() => {
    const nextKey = getSection2ValueForCategoryName(category);
    const nextHasTemplate = hasOpeningSheetTemplate(nextKey);
    const nextCatId = findCategoryIdForTemplateKey(nextKey, activeCategories) || nextKey;
    const currentHasBidders = sheetBidders.some(b => b.name?.trim() || b.address?.trim());

    if (currentHasBidders && hasOpeningSheetTemplate(openingSheetType) && openingSheetType !== nextKey) {
      const confirmSwitch = window.confirm(
        `Change Opening Sheet Type to ${category}? Your existing sheet stays saved separately.`
      );
      if (!confirmSwitch) return;
    }

    if (hasOpeningSheetTemplate(openingSheetType) && openingSheetType !== nextKey) {
      setBiddersByType(prev => ({ ...prev, [openingSheetType]: sheetBidders }));
    }
    setOpeningSheetCategoryId(nextCatId);
    setOpeningSheetType(nextKey);
    setOpeningSheetTypeSource('auto');
    setIsAutoSelected(nextHasTemplate);
    setSheetBidders(nextHasTemplate ? (biddersByType[nextKey] || []) : []);
  }, [category, activeCategories, openingSheetType, sheetBidders, biddersByType]);

  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importTenderId, setImportTenderId] = useState<string>('');
  const [isOpeningSheetActionRunning, setIsOpeningSheetActionRunning] = useState(false);

  // Scroll to Section 3 or specified section if returned from opening sheet
  useEffect(() => {
    const scrollTarget = sessionStorage.getItem('return_scroll_to');
    if (scrollTarget) {
      sessionStorage.removeItem('return_scroll_to');
      setTimeout(() => {
        const el = document.getElementById(scrollTarget);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 350);
      return;
    }
    const params = new URLSearchParams(window.location.search);
    if (params.get('returnTo') === 'section3' || window.location.hash === '#section-important-dates') {
      setTimeout(() => {
        const el = document.getElementById('section-important-dates');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 350);
    } else if (params.get('returnTo') === 'section2' || window.location.hash === '#section-opening-sheet') {
      setTimeout(() => {
        const el = document.getElementById('section-opening-sheet');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 350);
    }
  }, []);

  // Handle Open button in Section 2
  const handleOpenOpeningSheet = useCallback(async () => {
    // 1. Sequence number validation: must not be empty
    const trimmedSeq = tenderSeq.trim();
    if (!trimmedSeq) {
      setErrors(prev => ({ ...prev, tenderSeq: 'Enter the tender number to continue' }));
      setServerError('Enter the tender number to continue');
      const seqInput = document.getElementById('tender-seq-input') || (document.querySelector('input[name="tenderSeq"]') as HTMLElement);
      if (seqInput) {
        seqInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
        seqInput.focus?.();
      }
      return;
    }

    if (!hasOpeningSheetTemplate(openingSheetType)) {
      setErrors(prev => ({ ...prev, openingSheetType: 'Choose a type that has a sheet template' }));
      return;
    }
    if (openingSheetActionLockRef.current || isOpeningSheetActionRunning) return;

    const effectiveType = tenderType || 'T';
    if (!tenderType) {
      setTenderType('T');
      setTypeSelected(true);
    }
    const effectiveYear = tenderYear.trim() || new Date().getFullYear().toString();
    const finalTenderNumber = `WPSII/${effectiveType}/${effectiveYear}/${trimmedSeq}`;

    if (duplicateError) {
      setServerError(duplicateError);
      return;
    }

    openingSheetActionLockRef.current = true;
    setIsOpeningSheetActionRunning(true);
    let activeId = id || currentRecordIdRef.current;

    try {
      const saved = await saveRecordInternal({ isDraft: true, explicitTenderNumber: finalTenderNumber, skipEditNavigation: true });
      if (!saved) {
        return;
      }
      activeId = saved._id || saved.id || currentRecordIdRef.current;
      if (activeId) {
        currentRecordIdRef.current = activeId;
        sessionStorage.setItem('return_scroll_to', 'section-important-dates');
        if (!id) {
          window.history.replaceState(null, '', `/clerk/clerk1/tenders/edit/${activeId}`);
        }
        navigate(`/clerk/clerk1/tenders/${activeId}/opening-sheet?template=${encodeURIComponent(openingSheetType)}`);
      } else {
        setServerError('Could not resolve tender ID to open the opening sheet.');
      }
    } catch (err: any) {
      setServerError(err?.message || 'Failed to open opening sheet.');
    } finally {
      openingSheetActionLockRef.current = false;
      setIsOpeningSheetActionRunning(false);
    }
  }, [id, openingSheetType, isOpeningSheetActionRunning, tenderSeq, tenderType, tenderYear, duplicateError, saveRecordInternal, navigate]);

  // Handle Import button in Section 2
  const handleOpenImportModal = useCallback(async () => {
    // 1. Sequence number validation: must not be empty
    const trimmedSeq = tenderSeq.trim();
    if (!trimmedSeq) {
      setErrors(prev => ({ ...prev, tenderSeq: 'Enter the tender number to continue' }));
      setServerError('Enter the tender number to continue');
      const seqInput = document.getElementById('tender-seq-input') || (document.querySelector('input[name="tenderSeq"]') as HTMLElement);
      if (seqInput) {
        seqInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
        seqInput.focus?.();
      }
      return;
    }

    if (!hasOpeningSheetTemplate(openingSheetType)) {
      setErrors(prev => ({ ...prev, openingSheetType: 'Choose a type that has a sheet template' }));
      return;
    }
    if (isOpeningSheetActionRunning) return;

    const effectiveType = tenderType || 'T';
    if (!tenderType) {
      setTenderType('T');
      setTypeSelected(true);
    }
    const effectiveYear = tenderYear.trim() || new Date().getFullYear().toString();
    const finalTenderNumber = `WPSII/${effectiveType}/${effectiveYear}/${trimmedSeq}`;

    if (duplicateError) {
      setServerError(duplicateError);
      return;
    }

    setIsOpeningSheetActionRunning(true);
    let activeId = id || currentRecordIdRef.current;

    try {
      const saved = await saveRecordInternal({ isDraft: true, explicitTenderNumber: finalTenderNumber, skipEditNavigation: true });
      if (!saved) {
        setIsOpeningSheetActionRunning(false);
        return;
      }
      activeId = saved._id || saved.id || currentRecordIdRef.current;

      if (activeId) {
        currentRecordIdRef.current = activeId;
        sessionStorage.setItem('active_tender_draft_id', activeId);
        sessionStorage.setItem('return_scroll_to', 'section-important-dates');
        setImportTenderId(activeId);
        setIsImportModalOpen(true);
      } else {
        setServerError('Could not resolve tender ID to import opening sheet.');
      }
    } catch (err: any) {
      setServerError(err?.message || 'Failed to open import modal.');
    } finally {
      setIsOpeningSheetActionRunning(false);
    }
  }, [id, openingSheetType, isOpeningSheetActionRunning, tenderSeq, tenderType, tenderYear, duplicateError, saveRecordInternal]);

  // Handle Export of Opening Sheet & Save Versioned Document
  const handleExportOpeningSheet = useCallback(async (format: 'pdf' | 'docx' | 'xlsx' = 'pdf') => {
    // If tender not saved yet, prompt draft save first
    let activeId = currentRecordIdRef.current || id;
    if (!activeId) {
      const confirmSaveDraft = window.confirm(
        'The tender record must be saved as a draft before exporting and attaching the opening sheet document. Save draft now?'
      );
      if (!confirmSaveDraft) return;

      const saved = await saveRecordInternal({ isDraft: true });
      if (!saved) return;
      activeId = saved._id || saved.id;
    }

    if (!activeId) return;

    setIsExportingOpeningSheet(true);
    try {
      // Call the export-and-save endpoint
      const res = await apiFetch(`/api/tenders/${activeId}/opening-sheet/export-and-save?format=${format}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sheetType: openingSheetType,
          bidders: sheetBidders,
          remarks: openingSheetRemarks
        })
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.message || `Export failed (${res.status})`);
      }

      // Read file blob and trigger browser download
      const blob = await res.blob();
      const contentDisp = res.headers.get('Content-Disposition') || '';
      const filenameMatch = contentDisp.match(/filename="?([^"]+)"?/);
      const downloadFileName = filenameMatch
        ? filenameMatch[1]
        : `Opening_Sheet_${openingSheetType}_${new Date().toISOString().slice(0, 10)}.${format}`;

      const blobUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = downloadFileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(blobUrl);

      // Refresh saved documents list for this tender
      const docsRes = await apiFetch(`/api/records/${activeId}/documents`);
      if (docsRes.ok) {
        const docs = await docsRes.json().catch(() => []);
        const opDocs = (Array.isArray(docs) ? docs : []).filter((d: RecordDocument) =>
          /^Opening_Sheet_/i.test(d.file_name)
        );
        setSavedOpeningDocuments(opDocs);
      }

      setSuccessMessage(`Opening Sheet exported and saved to tender as "${downloadFileName}".`);
    } catch (err: any) {
      console.error('Export opening sheet error:', err);
      setServerError(err.message || 'Failed to export and save opening sheet.');
    } finally {
      setIsExportingOpeningSheet(false);
    }
  }, [id, openingSheetType, sheetBidders, openingSheetRemarks]);

  // Handle Download of an existing saved document
  const handleDownloadSavedDoc = useCallback(async (doc: RecordDocument) => {
    const activeId = currentRecordIdRef.current || id;
    const docId = doc._id || doc.id;
    if (!activeId || !docId) return;

    try {
      const res = await apiFetch(`/api/records/${activeId}/documents/${docId}/download`);
      if (!res.ok) throw new Error('Download failed');
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.file_name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      setServerError(err.message || 'Failed to download saved document');
    }
  }, [id]);

  // Handle Delete of an existing saved document
  const handleDeleteSavedDoc = useCallback(async (doc: RecordDocument) => {
    const activeId = currentRecordIdRef.current || id;
    const docId = doc._id || doc.id;
    if (!activeId || !docId) return;

    const confirmDel = window.confirm(`Are you sure you want to delete "${doc.file_name}"?`);
    if (!confirmDel) return;

    try {
      const res = await apiFetch(`/api/records/${activeId}/documents/${docId}`, {
        method: 'DELETE'
      });
      if (!res.ok) throw new Error('Failed to delete document');

      setSavedOpeningDocuments(prev => prev.filter(d => (d._id || d.id) !== docId));
      setSuccessMessage(`Document "${doc.file_name}" deleted.`);
    } catch (err: any) {
      setServerError(err.message || 'Failed to delete document');
    }
  }, [id]);

  // Autosave: runs 30 seconds after last change when dirty and tender exists
  useEffect(() => {
    if (!isDirty || !currentRecordIdRef.current || isReadOnlyStage) return;

    const autoSaveTimer = setTimeout(() => {
      saveRecordInternal({ isDraft: true, isAutoSave: true });
    }, 30000);

    return () => clearTimeout(autoSaveTimer);
  }, [isDirty, isReadOnlyStage]);

  const handleConfirmWorkflowSubmit = async () => {
    setServerError(null);
    let targetId = id;
    if (!isEdit) {
      // Must save first to get ID
      const saved = await saveRecordInternal();
      if (!saved) {
        setIsSubmitModalOpen(false);
        return;
      }
      targetId = saved._id || saved.id;
    } else {
      // Save any pending edits
      const saved = await saveRecordInternal();
      if (!saved) {
        setIsSubmitModalOpen(false);
        return;
      }
    }

    if (!targetId) {
      setServerError('Record ID not found for submission.');
      setIsSubmitModalOpen(false);
      return;
    }

    setIsSubmittingWorkflow(true);
    try {
      const res = await apiFetch(`/api/tenders/${targetId}/workflow/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.errors && typeof data.errors === 'object') {
          setErrors(prev => ({ ...prev, ...data.errors }));
          focusFirstInvalidField(data.errors);
        }
        const errMsg = data.message || 'Failed to submit tender to Clerk 2.';
        setValidationToast(errMsg);
        setServerError(errMsg);
        setIsSubmitModalOpen(false);
        return;
      }

      setSuccessMessage('Sent to Clerk 2');
      setIsSubmitModalOpen(false);
      setTimeout(() => {
        navigate(CLERK1_TENDER_RECORDS_PATH, { replace: true });
      }, 1200);
    } catch (err: any) {
      console.error('Workflow submit error:', err);
      setServerError(err.message || 'Network error submitting to Clerk 2.');
    } finally {
      setIsSubmittingWorkflow(false);
    }
  };

  const activeDepartments = useMemo(() => {
    return (departments ?? []).filter(d => !d?.status || d?.status?.toLowerCase() === 'active');
  }, [departments]);

  // Hydrate openingSheetCategoryId & openingSheetType once both record and activeCategories have loaded
  useEffect(() => {
    if (recordLoadedVersion === 0 || activeCategories.length === 0 || openingSheetHydratedRef.current) {
      return;
    }
    const raw = loadedOpeningSheetRef.current;
    if (!raw) return;
    openingSheetHydratedRef.current = true;

    const resolved = resolveOpeningSheetForTender({
      category: raw.category,
      openingSheetCategoryId: raw.openingSheetCategoryId,
      openingSheetType: raw.openingSheetType,
      openingSheetTypeSource: raw.source,
      categories: activeCategories,
    });

    const nextCatId =
      findCategoryIdForTemplateKey(resolved.selectedKey, activeCategories) ||
      raw.openingSheetCategoryId ||
      resolved.selectedKey;
    setOpeningSheetCategoryId(nextCatId);
    setOpeningSheetType(resolved.selectedKey);
    setOpeningSheetTypeSource(resolved.source);
    setIsAutoSelected(resolved.source === 'auto' && hasOpeningSheetTemplate(resolved.selectedKey));
    baselineSnapshotRef.current = null;
  }, [activeCategories, recordLoadedVersion]);

  // selectedIdentifiers to prevent duplicate member selection
  const selectedIdentifiers = useMemo(() => {
    const ids = new Set<string>();
    [chairman, member1, member2, member3].forEach(slot => {
      if (slot.staffId) ids.add(slot.staffId);
      else if (slot.name) ids.add(slot.name.trim().toLowerCase());
    });
    return ids;
  }, [chairman, member1, member2, member3]);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center p-12 min-h-[400px]">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#8B0A2B]"></div>
        <p className="mt-4 text-slate-600 font-medium">Loading tender record details...</p>
      </div>
    );
  }

  return (
    <div className={embeddedInAdmin ? 'w-full space-y-4 pb-8' : 'max-w-5xl mx-auto space-y-4 pb-8'}>
      {/* Toast Notification with link to record view */}
      {emailToast && (
        <div className="fixed bottom-6 right-6 z-50 max-w-md bg-slate-900 text-white rounded-xl p-4 shadow-2xl border border-slate-700 flex items-start gap-3 animate-in slide-in-from-bottom-5">
          <div className="p-2 bg-emerald-500/20 text-emerald-400 rounded-lg flex-shrink-0 mt-0.5">
            <Mail className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <h5 className="font-bold text-sm text-white">Tender Saved</h5>
            <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">{emailToast.message}</p>
            <div className="mt-2.5 flex items-center gap-3">
              <button
                type="button"
                onClick={() => navigate(`/clerk/records/view/${emailToast.recordId}`)}
                className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 underline"
              >
                View Tender Record &rarr;
              </button>
              <button
                type="button"
                onClick={() => setEmailToast(null)}
                className="text-xs text-slate-400 hover:text-white"
              >
                Dismiss
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setEmailToast(null)}
            className="text-slate-400 hover:text-white p-1 rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Workflow Stage Banner if submitted or not in clerk1_pending */}
      {isEdit && (
        <WorkflowStageBanner userRole={user?.role} stage={workflowStage} />
      )}

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
      {!embeddedInAdmin && (
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate(CLERK1_TENDER_RECORDS_PATH)}
              className="p-1.5 hover:bg-white/10 rounded-lg text-white/80 hover:text-white transition-colors"
              title="Back"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <div className="flex items-center gap-2">
                <h1
                  className="text-[22px] font-bold text-white tracking-tight leading-tight"
                  style={{ textShadow: '0 1px 6px rgba(0,0,0,0.55)' }}
                >
                  {isEdit ? 'Edit Tender Record' : 'Create New Tender'}
                </h1>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-white/20 text-white border border-white/30 backdrop-blur-sm">
                  {user?.role === 'super_admin' ? 'Super Admin' : user?.role === 'admin' ? 'Admin' : 'Clerk 1'}
                </span>
                {isDraftRecord && (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/30 text-amber-200 border border-amber-400/50 backdrop-blur-sm">
                    Draft
                  </span>
                )}
              </div>
              <p
                className="text-white/70 text-[13px] mt-0.5 font-normal"
                style={{ textShadow: '0 1px 4px rgba(0,0,0,0.4)' }}
              >
                {isEdit ? `Editing record: ${composedTenderNumber}` : 'Enter new tender information, critical dates, and BEC committee'}
              </p>
            </div>
          </div>
        </div>
      )}

        {isEdit && id && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate(`/clerk/clerk1/tenders/${id}/bec-letter`)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/95 hover:bg-white text-slate-800 text-[13px] font-semibold shadow-sm border border-white/40 transition-colors"
            >
              <FileText className="w-3.5 h-3.5 text-[#8B0A2B]" />
              <span>BEC Letter</span>
            </button>
            <button
              type="button"
              onClick={() =>
                navigate(
                  `/clerk/clerk1/tenders/${id}/opening-sheet${
                    openingSheetType ? `?template=${encodeURIComponent(openingSheetType)}` : ''
                  }`
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/95 hover:bg-white text-slate-800 text-[13px] font-semibold shadow-sm border border-white/40 transition-colors"
            >
              <ClipboardList className="w-3.5 h-3.5 text-[#8B0A2B]" />
              <span>Opening Sheet</span>
            </button>
          </div>
        )}
      </div>

      {/* Status Messages */}
      {serverError && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-start justify-between gap-2.5 shadow-sm">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-red-600" />
            <div className="text-[13px] font-medium">
              {serverError}
              {duplicateRecordInfo?.id && (
                <span className="ml-2 inline-flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => navigate(`/clerk/clerk1/tenders/edit/${duplicateRecordInfo.id}`)}
                    className="underline font-semibold text-red-900 hover:text-red-700 cursor-pointer"
                  >
                    {duplicateRecordInfo.isDraft ? 'Continue editing that draft' : 'Open that tender'}
                  </button>
                </span>
              )}
            </div>
          </div>
          {isEdit && (
            <button
              type="button"
              onClick={() => loadRecord()}
              className="flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded bg-red-100 hover:bg-red-200 text-red-800 transition-colors flex-shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Retry
            </button>
          )}
        </div>
      )}

      {refDataError && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 flex items-center justify-between gap-2.5 shadow-sm">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0 text-amber-600" />
            <span className="text-[13px] font-medium">{refDataError}</span>
          </div>
          <button
            type="button"
            onClick={() => loadDropdownData()}
            disabled={refDataLoading}
            className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded bg-amber-100 hover:bg-amber-200 text-amber-900 transition-colors flex-shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refDataLoading ? 'animate-spin' : ''}`} />
            Retry
          </button>
        </div>
      )}

      {successMessage && (
        <div className="p-3 rounded-xl bg-green-50 border border-green-200 text-green-700 flex items-center gap-2.5 shadow-sm">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-green-600" />
          <div className="text-[13px] font-medium">{successMessage}</div>
        </div>
      )}

      {validationToast && (
        <div
          role="alert"
          className="fixed top-5 right-5 z-50 max-w-md bg-red-50 border border-red-300 text-red-800 px-4 py-3 rounded-xl shadow-lg flex items-start gap-2.5 animate-in fade-in slide-in-from-top-2 duration-150"
        >
          <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
          <div className="text-xs font-semibold leading-relaxed flex-1">{validationToast}</div>
          <button
            type="button"
            onClick={() => setValidationToast(null)}
            className="text-red-500 hover:text-red-700 p-0.5 rounded"
            aria-label="Dismiss validation error"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <form noValidate onSubmit={handleSaveDraft} className={`space-y-4 ${isReadOnlyStage ? 'opacity-70 pointer-events-none select-none' : ''}`}>
        {/* SECTION 1: Tender Information */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 md:p-5 space-y-4">
          <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 bg-[#FFF6E5] rounded-lg text-[#8B0A2B] flex items-center justify-center flex-shrink-0">
                <FileText className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-[16px] font-bold text-slate-900 leading-snug">Section 1: Tender Information</h2>
                <p className="text-[11px] text-slate-500">Core tender classification and identifying metadata</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Tender Number Structured Input */}
            <div className="space-y-1.5 md:col-span-2">
              <label className="block text-sm font-medium text-slate-700">
                Tender Number <span className="text-red-500">*</span>
              </label>

              <div className="flex flex-wrap items-center gap-2 p-2 bg-slate-50 border border-slate-300 rounded-lg">
                {/* Prefix */}
                <span className="font-semibold text-slate-700 px-2 py-1 text-sm bg-white rounded border border-slate-200">
                  WPSII /
                </span>

                {/* Type Toggle: T (Tender) vs Q (Quotation) */}
                <div className="inline-flex rounded-md shadow-sm" role="group">
                  <button
                    type="button"
                    disabled={isNumberLocked}
                    onClick={() => {
                      if (isNumberLocked) return;
                      setTenderType('T');
                      setTypeSelected(true);
                    }}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-l-md border transition-colors ${tenderType === 'T'
                      ? 'bg-[#8B0A2B] text-white border-[#8B0A2B]'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      } ${isNumberLocked ? 'cursor-not-allowed opacity-75' : ''}`}
                  >
                    T (Tender)
                  </button>
                  <button
                    type="button"
                    disabled={isNumberLocked}
                    onClick={() => {
                      if (isNumberLocked) return;
                      setTenderType('Q');
                      setTypeSelected(true);
                    }}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-r-md border border-l-0 transition-colors ${tenderType === 'Q'
                      ? 'bg-[#8B0A2B] text-white border-[#8B0A2B]'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      } ${isNumberLocked ? 'cursor-not-allowed opacity-75' : ''}`}
                  >
                    Q (Quotation)
                  </button>
                </div>

                <span className="text-slate-400 font-bold">/</span>

                {/* Year Input */}
                <input
                  type="text"
                  maxLength={4}
                  value={tenderYear}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, '').slice(0, 4);
                    setTenderYear(val);
                  }}
                  disabled={isNumberLocked}
                  placeholder="YYYY"
                  className={`w-20 px-2.5 py-1.5 text-sm border rounded focus:ring-2 focus:ring-[#8B0A2B] focus:outline-none text-center font-medium ${isNumberLocked
                    ? 'bg-slate-100 text-slate-500 border-slate-200 cursor-not-allowed'
                    : 'bg-white border-slate-300'
                    }`}
                />

                <span className="text-slate-400 font-bold">/</span>

                {/* Sequence Number – editable number input */}
                <div className="relative">
                  <input
                    id="tender-seq-input"
                    name="tenderSeq"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    disabled={isNumberLocked}
                    value={seqLoading ? '' : tenderSeq}
                    onChange={(e) => {
                      // Keep digits only, max 6, preserve leading zeros exactly as typed
                      seqEditedManuallyRef.current = true;
                      const cleanVal = e.target.value.replace(/\D/g, '').slice(0, 6);
                      setTenderSeq(cleanVal);
                      if (errors.tenderSeq) {
                        setErrors(prev => {
                          const updated = { ...prev };
                          delete updated.tenderSeq;
                          return updated;
                        });
                      }
                      if (serverError === 'Enter the tender number to continue') {
                        setServerError(null);
                      }
                    }}
                    placeholder="xxxx"
                    className={`w-24 px-2.5 py-1.5 text-sm border rounded text-center font-medium focus:ring-2 focus:ring-[#8B0A2B] focus:outline-none ${isNumberLocked
                      ? 'bg-slate-100 text-slate-500 border-slate-200 cursor-not-allowed'
                      : duplicateError
                        ? 'bg-red-50 border-red-400 text-red-900 focus:ring-red-400'
                        : seqError
                          ? 'bg-red-50 border-red-400 text-slate-800'
                          : 'bg-white border-slate-300 text-slate-800'
                      }`}
                  />
                  {seqLoading && (
                    <span className="absolute inset-0 flex items-center justify-center bg-white/70 rounded">
                      <Loader2 className="w-4 h-4 animate-spin text-[#8B0A2B]" />
                    </span>
                  )}
                  {isCheckingDuplicate && !seqLoading && (
                    <span className="absolute right-1.5 top-1/2 -translate-y-1/2">
                      <Loader2 className="w-3 h-3 animate-spin text-slate-400" />
                    </span>
                  )}
                </div>

                {!isNumberLocked && seqError && (
                  <button
                    type="button"
                    onClick={() => tenderType && fetchNextNumber(tenderType, tenderYear)}
                    className="flex items-center gap-1 text-[11px] text-red-600 hover:text-red-800 font-medium"
                    title={seqError}
                  >
                    <RefreshCw className="w-3 h-3" />
                    Retry
                  </button>
                )}

                <div className="ml-auto text-xs text-slate-500 font-mono bg-white px-2.5 py-1 rounded border border-slate-200">
                  Formatted: <span className="font-bold text-slate-800">{composedTenderNumber}</span>
                </div>
              </div>

              {/* Duplicate error message */}
              {duplicateError && !isNumberLocked && (
                <p className="text-xs text-red-600 mt-1 flex flex-wrap items-center gap-1.5 font-medium">
                  <AlertCircle className="w-3.5 h-3.5 text-red-600 flex-shrink-0" />
                  <span>{duplicateError}</span>
                  {duplicateRecordInfo?.id && (
                    <button
                      type="button"
                      onClick={() => navigate(`/clerk/clerk1/tenders/edit/${duplicateRecordInfo.id}`)}
                      className="underline font-semibold text-[#8B0A2B] hover:text-[#6b0720] cursor-pointer"
                    >
                      {duplicateRecordInfo.isDraft ? 'Continue editing that draft' : 'Open that tender'}
                    </button>
                  )}
                </p>
              )}

              {/* Sequence error message */}
              {seqError && !isNumberLocked && !duplicateError && (
                <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" />
                  {seqError}
                </p>
              )}

              {(errors.tenderType || errors.tenderSeq || errors.tenderYear) && !seqError && !duplicateError && (
                <p className="text-xs text-red-500 mt-1">
                  {errors.tenderType || errors.tenderSeq || errors.tenderYear}
                </p>
              )}
            </div>

            {/* Tender Items & PL Codes (Materials / Poles tenders only) */}
            {isPlRequired && (
              <TenderItemsTable
                items={tenderItems}
                onChange={next => {
                  setTenderItems(next);
                  if (errors.plCode) {
                    setErrors(prev => {
                      const u = { ...prev };
                      delete u.plCode;
                      return u;
                    });
                  }
                  setItemRowErrors({});
                }}
                disabled={isReadOnlyStage}
                error={errors.plCode}
                rowErrors={itemRowErrors}
              />
            )}

            {/* Relevant to (Unit) */}
            <div>
              <Select
                label="Relevant to (Unit) *"
                name="relevantTo"
                value={relevantTo}
                onChange={(e) => {
                  setRelevantTo(e.target.value);
                  if (errors.relevantTo) {
                    setErrors(prev => {
                      const next = { ...prev };
                      delete next.relevantTo;
                      return next;
                    });
                  }
                }}
                error={errors.relevantTo}
                options={[
                  { value: '', label: 'Select Unit...' },
                  ...(activeDepartments ?? []).map(d => ({ value: d?.name ?? '', label: `${d?.code ? `[${d.code}] ` : ''}${d?.name ?? ''}` }))
                ]}
              />
            </div>

            {/* Category */}
            <div>
              <Select
                label="Category *"
                name="category"
                value={category}
                onChange={(e) => {
                  const newCat = e.target.value;
                  handleCategoryChange(newCat);
                  const requiresPl = isPlCodeRequired(newCat);
                  const currentPl = normalizePlCode(plCode);
                  setErrors(prev => {
                    const next = { ...prev };
                    if (!requiresPl) {
                      if (!currentPl || PL_CODE_REGEX.test(currentPl)) {
                        delete next.plCode;
                      }
                    } else {
                      if (!currentPl) {
                        next.plCode = `PL Code is required for ${newCat.trim()} tenders`;
                      } else if (!PL_CODE_REGEX.test(currentPl)) {
                        next.plCode = PL_CODE_ERROR_MESSAGE;
                      } else {
                        delete next.plCode;
                      }
                    }
                    delete next.category;
                    return next;
                  });
                }}
                error={errors.category}
                options={[
                  { value: '', label: 'Select Category...' },
                  ...(activeCategories ?? []).map(c => ({ value: c?.name ?? '', label: c?.name ?? '' }))
                ]}
              />
            </div>

            {/* Description */}
            <div className="md:col-span-2">
              <Textarea
                label="Description *"
                name="description"
                rows={3}
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  if (errors.description) {
                    setErrors(prev => {
                      const next = { ...prev };
                      delete next.description;
                      return next;
                    });
                  }
                }}
                error={errors.description}
                placeholder="Enter a detailed description of the tender procurement..."
              />
            </div>
          </div>
        </div>

        {/* SECTION 2: Opening Sheet */}
        <OpeningSheetSection
          tenderId={id || currentRecordIdRef.current || undefined}
          categories={activeCategories}
          openingSheetCategoryId={openingSheetCategoryId}
          onOpeningSheetCategoryChange={handleOpeningSheetCategorySelection}
          openingSheetType={openingSheetType}
          onOpeningSheetTypeChange={handleOpeningSheetCategorySelection}
          openingSheetTypeSource={openingSheetTypeSource}
          selectedSection1CategoryName={category}
          onResetToAuto={handleResetOpeningSheetToAuto}
          disabled={isReadOnlyStage}
          canOpen={hasOpeningSheetTemplate(openingSheetType)}
          openDisabledReason="Select a category / opening sheet type first"
          isOpening={isOpeningSheetActionRunning}
          error={errors.openingSheetType}
          isOverridden={openingSheetOverridden}
          suggestedSheetType={suggestedOpeningSheet}
          isAutoSelected={isAutoSelected}
          onOpenSheet={handleOpenOpeningSheet}
          onImportSheet={handleOpenImportModal}
        />

        {/* SECTION 3: Time Schedule */}
        <div id="section-important-dates" className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 md:p-5 space-y-4">
          <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 bg-[#FFF6E5] rounded-lg text-[#8B0A2B] flex items-center justify-center flex-shrink-0">
                <Calendar className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-[16px] font-bold text-slate-900 leading-snug">{getSectionTitle('part1', 2)}</h2>
                <p className="text-[11px] text-slate-500">Required tender time schedule details</p>
              </div>
            </div>
          </div>

          <SectionErrorBoundary sectionName={getSectionTitle('part1', 2)}>
          <BidTimeSchedule
            tenderId={currentRecordIdRef.current}
            tenderNumber={composedTenderNumber}
            description={description}
            schedule={timeSchedule}
            onChange={(next) => {
              setTimeSchedule(next);
              if (
                errors.timeScheduleStep1 ||
                errors.timeScheduleStep5 ||
                errors.timeScheduleStep6 ||
                errors.timeScheduleOrder ||
                errors.bidValidityPeriod ||
                errors.bidSecurityValidityPeriod
              ) {
                setErrors((prev) => {
                  const u = { ...prev };
                  delete u.timeScheduleStep1;
                  delete u.timeScheduleStep5;
                  delete u.timeScheduleStep6;
                  delete u.timeScheduleOrder;
                  delete u.bidValidityPeriod;
                  delete u.bidSecurityValidityPeriod;
                  return u;
                });
              }
            }}
            readOnly={isReadOnlyStage}
            stepErrors={{
              1: errors.timeScheduleStep1,
              5: errors.timeScheduleStep5,
              6: errors.timeScheduleStep6
            }}
            orderError={errors.timeScheduleOrder}
            validityErrors={{
              bidValidity: errors.bidValidityPeriod,
              bidSecurityValidity: errors.bidSecurityValidityPeriod
            }}
            isLegacyCompletedRecord={loadedLegacyCompleted}
          />
          </SectionErrorBoundary>
        </div>

        {/* SECTION 4: BEC Committee */}
        <div id="section-bec-committee" className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 md:p-5 space-y-4">
          <div className="border-b border-slate-100 pb-3 flex items-center gap-2.5">
            <div className="w-8 h-8 bg-emerald-50 rounded-lg text-emerald-600 flex items-center justify-center flex-shrink-0">
              <Gavel className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-[16px] font-bold text-slate-900 leading-snug">Section 4: BEC Committee</h2>
              <p className="text-[11px] text-slate-500">Select committee members with verified emails for BEC notification</p>
            </div>
          </div>

          {/* Committee Number (auto-label) */}
          <div>
            <Input
              label="Committee Number"
              placeholder={composedTenderNumber && composedTenderNumber !== 'WPSII/' ? `e.g. ${composedTenderNumber}` : 'e.g. WPSII/T/2026/001'}
              value={committeeNumber}
              onChange={e => {
                const val = e.target.value;
                setCommitteeNumber(val);
                if (val.trim() === '') {
                  setCommitteeNumberManuallyEdited(false);
                } else {
                  setCommitteeNumberManuallyEdited(val.trim() !== autoCommitteeNumber);
                }
              }}
              error={errors.committeeNumber}
              disabled={isReadOnlyStage}
            />
            {committeeNumberManuallyEdited && autoCommitteeNumber ? (
              <p className="text-xs text-slate-500 mt-1">
                Tender number is <span className="font-medium text-slate-700">{autoCommitteeNumber}</span>.{' '}
                {!embeddedInAdmin && !isReadOnlyStage && (
                  <button
                    type="button"
                    onClick={() => {
                      setCommitteeNumber(autoCommitteeNumber);
                      setCommitteeNumberManuallyEdited(false);
                    }}
                    className="text-blue-600 hover:underline font-medium"
                  >
                    Use tender number
                  </button>
                )}
              </p>
            ) : !committeeNumberManuallyEdited && autoCommitteeNumber && committeeNumber === autoCommitteeNumber ? (
              <p className="text-xs text-slate-400 mt-1">Auto-filled from tender number</p>
            ) : (
              <p className="text-xs text-slate-400 mt-1">Enter a committee reference number (optional)</p>
            )}
          </div>

          {/* Shared BEC Committee Cards (Chairman, Member 1, Member 2, Member 3) */}
          <BecCommitteeFields
            slots={{ chairman, member1, member2, member3 }}
            staffList={staffList as Staff[]}
            selectedStaffIds={selectedIdentifiers}
            errors={errors}
            showEmailRow
            editedSlots={editedSlots}
            onFieldChange={handleSection4FieldChange}
            onSelectStaff={handleSelectStaff}
            onClearSlot={handleClearSlot}
            onResetSlotToStaff={handleResetSlotToStaff}
            onAddNewStaff={slotKey => {
              setInlineNewModalFor(slotKey);
              setNewName('');
              setNewDesignation('');
              setNewUnit('');
              setNewEmail('');
              setNewPhone('');
              setEmailManuallyEdited(false);
              setExistingStaffMatch(null);
              setNewMemberErrors({});
            }}
            onFixEmail={slotKey => {
              const target =
                slotKey === 'chairman' ? chairman : slotKey === 'member1' ? member1 : slotKey === 'member2' ? member2 : member3;
              setEditingEmailFor({ slotKey, staffId: target.staffId, currentEmail: target.email || '' });
              setInlineEmailInput(target.email || '');
              setInlineEmailError(null);
            }}
            disabled={isReadOnlyStage}
            footerNote="Selected from staff list. You can edit name, designation and unit if needed."
          />
        </div>

        {/* ═══════════════════════════════════════════════════════════
            SECTION 4: BID BOND (One per bidder, synced with opening sheet)
            ═══════════════════════════════════════════════════════════ */}
        {isEdit && id && !isReadOnlyStage && (
          <div className="flex items-center justify-end gap-2 mb-2">
            {syncMessage && (
              <span className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-md">
                {syncMessage}
              </span>
            )}
            <button
              type="button"
              disabled={syncingSheet}
              onClick={() => syncFromOpeningSheet(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncingSheet ? 'animate-spin' : ''}`} />
              {syncingSheet ? 'Syncing...' : 'Sync from opening sheet'}
            </button>
          </div>
        )}
        <BidBondTabs
          bidBonds={bidBonds}
          onChange={setBidBonds}
          readOnly={isReadOnlyStage}
          errors={errors}
          activeTabIndex={activeBidBondTabIndex}
          onTabChange={setActiveBidBondTabIndex}
        />

        {/* BEC Appointment Emails Log (when editing existing record or after saved) */}
        {isEdit && id && (
          <BecEmailLogCard
            tenderId={id}
            committeeNumber={committeeNumber}
          />
        )}

        {/* Action Bar (Cancel / Save Draft / Submit to Clerk 2) */}
        {!embeddedInAdmin && !isReadOnlyStage && (
          <FormActionBar
            onCancel={() => navigate(CLERK1_TENDER_RECORDS_PATH)}
            cancelLabel="Cancel"
            cancelDisabled={isSaving || isSubmittingWorkflow}
            submitLabel="Save Draft"
            isSubmitting={isSaving}
            statusText={
              lastDraftSavedAt ? (
                <span className="text-slate-600 font-medium">
                  Draft saved at {lastDraftSavedAt}
                  {isDirty && <span className="ml-2 text-amber-700 font-semibold">• Unsaved changes</span>}
                </span>
              ) : undefined
            }
            isDirty={isDirty}
            workflowSubmitLabel="Submit to Clerk 2"
            onWorkflowSubmit={() => {
              const result = validateFormWithDetails();
              if (!result.valid || !tenderType) {
                const errMap = !tenderType && !result.errors.tenderType
                  ? { ...result.errors, tenderType: 'Please select T (Tender) or Q (Quotation)' }
                  : result.errors;
                setErrors(errMap);
                const summary = buildValidationSummary(errMap);
                setValidationToast(summary);
                setServerError(summary);
                focusFirstInvalidField(errMap);
                return;
              }
              setValidationToast(null);
              setIsSubmitModalOpen(true);
            }}
            isWorkflowSubmitting={isSubmittingWorkflow}
          />
        )}
      </form>

      {/* Workflow Confirmation Modal */}
      <WorkflowConfirmModal
        isOpen={isSubmitModalOpen}
        title="Submit to Clerk 2"
        message="After submitting you can't edit this record. Continue?"
        confirmLabel="Continue & Submit"
        isSubmitting={isSubmittingWorkflow}
        onConfirm={handleConfirmWorkflowSubmit}
        onCancel={() => setIsSubmitModalOpen(false)}
      />

      {/* Inline New Staff Member Modal */}
      {inlineNewModalFor && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-[#8B0A2B]" />
                <h4 className="text-base font-bold text-slate-800">Add New Staff Member</h4>
              </div>
              <button type="button" onClick={() => setInlineNewModalFor(null)} className="text-slate-400 hover:text-slate-600 p-1 rounded">
                <X className="w-4 h-4" />
              </button>
            </div>
            {newMemberErrors.general && (
              <div className="p-2.5 bg-red-50 text-red-600 rounded text-xs space-y-1.5">
                <div>{newMemberErrors.general}</div>
                {existingStaffMatch && (
                  <button
                    type="button"
                    onClick={() => {
                      if (inlineNewModalFor) {
                        handleSelectStaff(inlineNewModalFor, existingStaffMatch);
                      }
                      setInlineNewModalFor(null);
                      setExistingStaffMatch(null);
                      setNewName(''); setNewEmail(''); setNewDesignation(''); setNewUnit(''); setNewPhone('');
                    }}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#8B0A2B] bg-[#FFF6E5] px-2.5 py-1 rounded hover:underline"
                  >
                    Select existing staff "{existingStaffMatch.name}" instead
                  </button>
                )}
              </div>
            )}
            <form onSubmit={handleSaveInlineNewMember} className="space-y-3">
              <Input
                label="Full Name *"
                placeholder="e.g. Eng. Nimal Perera"
                value={newName}
                onChange={e => {
                  const val = e.target.value;
                  setNewName(val);
                  if (!emailManuallyEdited) {
                    const suggested = buildEdlEmail(val);
                    setNewEmail(suggested.email);
                  }
                  if (newMemberErrors.name) {
                    setNewMemberErrors(prev => { const n = { ...prev }; delete n.name; return n; });
                  }
                }}
                error={newMemberErrors.name}
                autoFocus
              />
              <div>
                <Input
                  label="Email Address *"
                  type="email"
                  placeholder="e.g. nimal.perera@edl.lk"
                  value={newEmail}
                  onChange={e => {
                    setNewEmail(e.target.value);
                    setEmailManuallyEdited(true);
                    if (newMemberErrors.email) {
                      setNewMemberErrors(prev => { const n = { ...prev }; delete n.email; return n; });
                    }
                  }}
                  error={newMemberErrors.email}
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Official EDL email format: <span className="font-mono text-slate-700">firstname.secondname@{getEdlDomain()}</span>
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Input label="Designation" placeholder="e.g. Chief Engineer" value={newDesignation} onChange={e => setNewDesignation(e.target.value)} />
                <Input label="Unit" placeholder="e.g. Homagama" value={newUnit} onChange={e => setNewUnit(e.target.value)} />
                <Input label="Phone (Optional)" placeholder="e.g. 0771234567" value={newPhone} onChange={e => setNewPhone(e.target.value)} />
              </div>
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button type="button" onClick={() => setInlineNewModalFor(null)} disabled={isSavingNewMember} className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition">Cancel</button>
                <button type="submit" disabled={isSavingNewMember} className="px-4 py-2 text-sm font-semibold text-white bg-[#8B0A2B] hover:bg-[#A50D32] rounded-lg transition disabled:opacity-60">
                  {isSavingNewMember ? 'Saving...' : 'Save & Select'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Inline Fix Email Modal */}
      {editingEmailFor && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-2xl border border-slate-200 space-y-3 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#8B0A2B]" />
                <h4 className="text-sm font-bold text-slate-800">Add Email Address</h4>
              </div>
              <button type="button" onClick={() => setEditingEmailFor(null)} className="text-slate-400 hover:text-slate-600 p-1 rounded">
                <X className="w-4 h-4" />
              </button>
            </div>
            {inlineEmailError && <div className="p-2 bg-red-50 text-red-600 rounded text-xs">{inlineEmailError}</div>}
            <form onSubmit={handleSaveInlineEmail} className="space-y-3">
              <Input label="Email Address *" type="email" placeholder="e.g. user@ceb.lk" value={inlineEmailInput} onChange={e => setInlineEmailInput(e.target.value)} autoFocus />
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button type="button" onClick={() => setEditingEmailFor(null)} disabled={isUpdatingEmail} className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition">Cancel</button>
                <button type="submit" disabled={isUpdatingEmail} className="px-4 py-2 text-sm font-semibold text-white bg-[#8B0A2B] hover:bg-[#A50D32] rounded-lg transition disabled:opacity-60">
                  {isUpdatingEmail ? 'Saving...' : 'Update Email'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {isImportModalOpen && importTenderId && (
        <OpeningSheetImportModal
          isOpen={isImportModalOpen}
          onClose={() => setIsImportModalOpen(false)}
          tenderId={importTenderId}
          sheetType={openingSheetType}
          onImportSuccess={(count) => {
            showToast(`Successfully imported ${count} row(s) into Opening Sheet.`, 'success');
          }}
          onOpenOpeningSheet={() => {
            localStorage.setItem('last_selected_opening_tender', importTenderId);
            navigate(`/clerk/clerk1/tenders/${importTenderId}/opening-sheet?template=${encodeURIComponent(openingSheetType)}`);
          }}
        />
      )}
    </div>
  );
}
