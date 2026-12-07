import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  Download,
  Save,
  ArrowLeft,
  AlertCircle,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Printer,
  ExternalLink,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  RotateCcw,
  Bold,
  Underline,
  Eye,
  EyeOff,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { DatePicker } from '../../components/ui/DatePicker';
import { apiFetch } from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { normalizeRole } from '../../config/roles';
import { parseIsoToLocalDate } from '../../utils/date';
import { Staff } from '../../utils/types';
import { BecMemberFields, extractStaffUnit, formatBecMember } from '../../utils/becMember';
import { BecCommitteeFields, BecSlotKey, BecFieldKey } from '../../components/shared/BecCommitteeFields';
import {
  BEC_LETTER_FOOTER,
  LETTER_FONT_FAMILY,
  LETTER_FONT_PT,
  LETTER_PAGE,
  LETTER_SPACING,
  SpaceAfterOption
} from '../../config/becLetterFooter';
import {
  BidCallingVariant,
  BID_CALLING_VARIANTS,
  getBidCallingTemplate,
  formatClosingTimeForVariant
} from '../../utils/becBidParagraph';

export interface BodyParagraph {
  id: string;
  text: string;
  bold?: boolean;
  underline?: boolean;
  type: 'text' | 'membersBlock';
  spaceAfter?: SpaceAfterOption;
}

export interface BecLetterData {
  tenderId: string;
  tenderNumber: string;
  tenderDescription: string;
  unitName?: string;
  category?: string;
  hasCommittee: boolean;
  committeeNumber?: string;
  tenderDates?: {
    bidStartDate: string | null;
    bidOpenDate: string | null;
    bidClosingDate: string | null;
    fileSentToTecDate: string | null;
    paperNoticeDate: string | null;
  };
  letterDate: string;
  letterDateLong: string;
  referenceNo: string;
  subjectLine1?: string;
  subjectLine2?: string;
  copyToText?: string;
  showMembersBlock?: boolean;
  bodyParagraphs?: BodyParagraph[];
  chairmanName: string;
  chairmanDesignation: string;
  chairmanUnit?: string;
  chairmanEmail?: string;
  chairmanStaffId?: string;
  member1Name: string;
  member1Designation: string;
  member1Unit?: string;
  member1Email?: string;
  member1StaffId?: string;
  member2Name: string;
  member2Designation: string;
  member2Unit?: string;
  member2Email?: string;
  member2StaffId?: string;
  member3Name: string;
  member3Designation: string;
  member3Unit?: string;
  member3Email?: string;
  member3StaffId?: string;
  section4Bec?: {
    chairman?: BecMemberFields;
    member1?: BecMemberFields;
    member2?: BecMemberFields;
    member3?: BecMemberFields;
  };
  becOverridden?: string[];
  paperNoticeDate: string | null;
  paperNoticeDateFormatted: string;
  emailedDate?: string | null;
  emailedDateFormatted?: string;
  bidCallingVariant?: BidCallingVariant;
  closingTime: string;
  bidClosingDate: string | null;
  bidClosingDateFormatted: string;
  closingDay?: string;
  closingWeekday: string;
  reportDueDate: string | null;
  reportDueDateFormatted: string;
  signatoryName: string;
  signatoryTitle: string;
  signatoryOffice: string;
  footerRef: string;
  officeAddress: string[];
  generatedBy?: string;
  generatedAt?: string | null;
  isSaved?: boolean;
}

const DEFAULT_PARAGRAPHS: BodyParagraph[] = [
  {
    id: 'p1',
    text: 'You are here by appointed to serve as the Chairman of the BEC in respect of the above bid.',
    bold: false,
    underline: false,
    type: 'text'
  },
  {
    id: 'p2',
    text: 'The other members of the BEC are as follows:',
    bold: false,
    underline: false,
    type: 'text'
  },
  {
    id: 'p_members',
    text: '',
    bold: false,
    underline: false,
    type: 'membersBlock'
  },
  {
    id: 'p3',
    text: 'Paper notice published on {paperNoticeDate} and the bids will be closed at {closingTime} on {closingDay} {bidClosingDate}.',
    bold: false,
    underline: false,
    type: 'text'
  },
  {
    id: 'p4',
    text: 'Accordingly, please forward the report of the BEC to Chairman, Provincial Procurement Committee (WPS II) or Director (WPSII) under confidential cover, on or before {reportDueDate}.',
    bold: false,
    underline: false,
    type: 'text'
  }
];

const AVAILABLE_PLACEHOLDERS = [
  { label: 'Tender Number', code: '{tenderNumber}' },
  { label: 'Tender Description', code: '{tenderDescription}' },
  { label: 'Bid Closing Date (dd.mm.yyyy)', code: '{bidClosingDate}' },
  { label: 'Closing Time', code: '{closingTime}' },
  { label: 'Closing Day of Week', code: '{closingDay}' },
  { label: 'Paper Notice Date (dd.mm.yyyy)', code: '{paperNoticeDate}' },
  { label: 'Letters Emailed Date (dd.mm.yyyy)', code: '{emailedDate}' },
  { label: 'Report Due Date (dd.mm.yyyy)', code: '{reportDueDate}' },
  { label: 'Chairman (Formatted)', code: '{chairman}' },
  { label: 'Chairman Name', code: '{chairmanName}' },
  { label: 'Chairman Designation', code: '{chairmanDesignation}' },
  { label: 'Chairman Unit', code: '{chairmanUnit}' },
  { label: 'Unit / Division', code: '{unitName}' }
];

const WEEKDAY_OPTIONS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday'
] as const;

export function BecLetterPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const canonicalRole = normalizeRole(user?.role);
  const isClerk = canonicalRole === 'clerk1' || canonicalRole === 'clerk2' || canonicalRole === 'clerk3';
  const canSave = canonicalRole === 'clerk1' || canonicalRole === 'admin' || canonicalRole === 'super_admin';

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isExportingDocx, setIsExportingDocx] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // Form State
  const [formData, setFormData] = useState<BecLetterData | null>(null);
  // Debounced state for live preview to ensure smooth typing
  const [previewData, setPreviewData] = useState<BecLetterData | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  // UI collapsible state for Letter Body section (expanded by default)
  const [isLetterBodyExpanded, setIsLetterBodyExpanded] = useState<boolean>(true);
  // Inline validation state for editable tender fields
  const [tenderNoTouched, setTenderNoTouched] = useState(false);
  const [closingDateTouched, setClosingDateTouched] = useState(false);
  const [closingDateInputValid, setClosingDateInputValid] = useState(true);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [staffList, setStaffList] = useState<Staff[]>([]);

  const textareaRefs = useRef<{ [key: string]: HTMLTextAreaElement | null }>({});
  const tenderDescRef = useRef<HTMLTextAreaElement | null>(null);
  const letterSheetRef = useRef<HTMLDivElement | null>(null);
  const letterFlowRef = useRef<HTMLDivElement | null>(null);
  const [letterScale, setLetterScale] = useState<number>(1);
  const [isOverflowingOnePage, setIsOverflowingOnePage] = useState<boolean>(false);
  const [fitCompactLevel, setFitCompactLevel] = useState<0 | 1 | 2 | 3>(0);

  const adjustDescriptionHeight = useCallback(() => {
    const el = tenderDescRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const lineHeight = 18;
    const minHeight = lineHeight * 2 + 16; // 2 rows + vertical padding
    const maxHeight = lineHeight * 4 + 16; // 4 rows + vertical padding
    const nextHeight = Math.min(Math.max(el.scrollHeight, minHeight), maxHeight);
    el.style.height = `${nextHeight}px`;
  }, []);

  useEffect(() => {
    if (isClerk) {
      adjustDescriptionHeight();
    }
  }, [formData?.tenderDescription, isClerk, adjustDescriptionHeight]);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  // Debounce formData -> previewData by 150ms
  useEffect(() => {
    if (!formData) return;
    const timer = setTimeout(() => {
      setPreviewData(formData);
    }, 150);
    return () => clearTimeout(timer);
  }, [formData]);

  // Scale-to-fit 1 A4 page measurement (ResizeObserver + document.fonts.ready + 100ms debounce)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const measureFit = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        const sheet = letterSheetRef.current;
        const flow = letterFlowRef.current;
        if (!sheet || !flow) return;
        const sheetStyle = window.getComputedStyle(sheet);
        const padTop = parseFloat(sheetStyle.paddingTop) || 0;
        const padBottom = parseFloat(sheetStyle.paddingBottom) || 0;
        const footerEl = sheet.querySelector('.letter-page-footer') as HTMLElement | null;
        const footerH = footerEl ? footerEl.offsetHeight + 8 : 32;
        const availableHeight = sheet.clientHeight - padTop - padBottom - footerH;
        const contentHeight = flow.scrollHeight;
        if (availableHeight > 0 && contentHeight > availableHeight) {
          if (fitCompactLevel < 3) {
            setFitCompactLevel(prev => (prev < 3 ? ((prev + 1) as 0 | 1 | 2 | 3) : prev));
            return;
          }
          const rawScale = availableHeight / contentHeight;
          setLetterScale(Math.max(0.92, rawScale));
          setIsOverflowingOnePage(contentHeight * 0.92 > availableHeight);
        } else {
          setLetterScale(1);
          setIsOverflowingOnePage(false);
        }
      }, 100);
    };

    measureFit();
    if (typeof document !== 'undefined' && (document as any).fonts?.ready) {
      (document as any).fonts.ready.then(measureFit).catch(() => {});
    }
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && letterFlowRef.current) {
      observer = new ResizeObserver(measureFit);
      observer.observe(letterFlowRef.current);
    }
    return () => {
      if (timer) clearTimeout(timer);
      if (observer) observer.disconnect();
    };
  }, [previewData, fitCompactLevel]);

  useEffect(() => {
    setFitCompactLevel(0);
  }, [previewData]);

  // Format Helper: date to YYYY-MM-DD for input[type="date"] (safe timezone handling)
  const toDateInputString = (dateVal: any): string => {
    if (!dateVal) return '';
    try {
      if (typeof dateVal === 'string' && /^\d{4}-\d{2}-\d{2}/.test(dateVal)) {
        return dateVal.slice(0, 10);
      }
      const d = new Date(dateVal);
      if (isNaN(d.getTime())) return '';
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    } catch {
      return '';
    }
  };

  // Parse ISO YYYY-MM-DD safely in local time to prevent UTC timezone day shifts
  const toLocalCalendarDate = (dateVal: string | null | undefined): Date | null => {
    if (!dateVal) return null;
    const trimmed = String(dateVal).trim();
    if (/^\d{4}-\d{2}-\d{2}(?:T00:00:00(?:\.0+)?Z?)?$/.test(trimmed)) {
      return parseIsoToLocalDate(trimmed);
    }
    const d = new Date(trimmed);
    return isNaN(d.getTime()) ? null : d;
  };

  // Format Helper: date to "September 30, 2026"
  const formatLongDate = (dateVal: string): string => {
    if (!dateVal) return '';
    const d = toLocalCalendarDate(dateVal);
    if (!d) return dateVal;
    return d.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  // Format Helper: date to "dd.mm.yyyy"
  const formatDotDate = (dateVal: string | null): string => {
    if (!dateVal) return '';
    const d = toLocalCalendarDate(dateVal);
    if (!d) return '';
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}.${month}.${year}`;
  };

  const getWeekday = (dateVal: string | null): string => {
    if (!dateVal) return '';
    const d = toLocalCalendarDate(dateVal);
    if (!d) return '';
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    return days[d.getDay()];
  };

  // Helper to replace placeholders for live preview cleanly without dangling text like "on ."
  const replacePreviewPlaceholders = (text: string, data: BecLetterData): string => {
    if (!text) return '';
    const paperDate = data.paperNoticeDateFormatted || formatDotDate(data.paperNoticeDate) || '';
    const emailedDate = data.emailedDateFormatted || formatDotDate(data.emailedDate || null) || '';
    const closingDate = data.bidClosingDateFormatted || formatDotDate(data.bidClosingDate) || '';
    const closingTime = formatClosingTimeForVariant(data.closingTime, data.bidCallingVariant);
    const closingDay = data.closingDay || data.closingWeekday || getWeekday(data.bidClosingDate) || '';
    const reportDueDate = data.reportDueDateFormatted || formatDotDate(data.reportDueDate) || '';

    let res = text;

    // Clean handling if closing date or paper date is not provided
    if (!closingDate && !closingTime) {
      res = res.replace(/and the bids will be closed at \{closingTime\} on \{closingDay\} \{bidClosingDate\}\.?/gi, '');
      res = res.replace(/the bids will be closed at \{closingTime\} on \{closingDay\} \{bidClosingDate\}\.?/gi, '');
    } else if (!closingDate) {
      res = res.replace(/at \{closingTime\} on \{closingDay\} \{bidClosingDate\}/gi, `at ${closingTime}`);
      res = res.replace(/on \{closingDay\} \{bidClosingDate\}/gi, '');
      res = res.replace(/at \{closingTime\} on \{bidClosingDate\}/gi, `at ${closingTime}`);
    }
    if (!paperDate) {
      res = res.replace(/Paper notice published on \{paperNoticeDate\} and the bids/gi, 'The bids');
      res = res.replace(/published on \{paperNoticeDate\}/gi, '');
    }

    if (!reportDueDate) {
      res = res.replace(/, on or before \{reportDueDate\}\./gi, ' under confidential cover.');
      res = res.replace(/on or before \{reportDueDate\}\./gi, '');
    }

    const formattedChairman = formatBecMember({
      name: data.chairmanName,
      designation: data.chairmanDesignation,
      unit: data.chairmanUnit
    });

    res = res
      .replace(/\{tenderNumber\}/g, data.tenderNumber || '')
      .replace(/\{tenderDescription\}/g, data.tenderDescription || '')
      .replace(/\{bidClosingDate\}/g, closingDate)
      .replace(/\{closingTime\}/g, closingTime)
      .replace(/\{closingDay\}/g, closingDay)
      .replace(/\{paperNoticeDate\}/g, paperDate)
      .replace(/\{emailedDate\}/g, emailedDate)
      .replace(/\{reportDueDate\}/g, reportDueDate)
      .replace(/\{chairman\}/g, formattedChairman)
      .replace(/\{chairmanName\}/g, data.chairmanName || '')
      .replace(/\{chairmanDesignation\}/g, data.chairmanDesignation || '')
      .replace(/\{chairmanUnit\}/g, data.chairmanUnit || '')
      .replace(/\{unitName\}/g, data.unitName || '');

    // Remove unparsed curly placeholders
    res = res.replace(/\{[a-zA-Z0-9_-]+\}/g, '');

    // Clean up any remaining dangling prepositions before periods
    res = res.replace(/\s+on\s*\./g, '.');
    res = res.replace(/\s+at\s*\./g, '.');
    res = res.replace(/\s+before\s*\./g, '.');
    res = res.replace(/\s+\./g, '.');
    res = res.replace(/[ \t]{2,}/g, ' ');
    return res.trim();
  };

  // Load merged BEC Letter data
  const loadData = useCallback(async (resetToTender: boolean = false) => {
    if (!id) return;
    setIsLoading(true);
    setFetchError(null);
    try {
      const url = resetToTender
        ? `/api/tenders/${id}/bec-letter?reset=true`
        : `/api/tenders/${id}/bec-letter`;
      const res = await apiFetch(url);
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.message || `Failed to fetch letter data (HTTP ${res.status})`);
      }
      const data: BecLetterData = await res.json();
      if (!data.bodyParagraphs || data.bodyParagraphs.length === 0) {
        data.bodyParagraphs = JSON.parse(JSON.stringify(DEFAULT_PARAGRAPHS));
      }
      if (data.showMembersBlock === undefined) {
        data.showMembersBlock = true;
      }
      if (data.subjectLine1 === undefined) {
        data.subjectLine1 = 'Appointment of Bid Evaluation Committee';
      }
      if (data.subjectLine2 === undefined) {
        data.subjectLine2 = `Tender for ${data.tenderDescription || ''}`;
      }
      const normalizedClosingIso = toDateInputString(data.bidClosingDate);
      data.bidClosingDate = normalizedClosingIso || null;
      data.bidClosingDateFormatted = formatDotDate(normalizedClosingIso);
      const resolvedDay = data.closingDay || data.closingWeekday || getWeekday(normalizedClosingIso);
      data.closingDay = resolvedDay;
      data.closingWeekday = resolvedDay;

      setTenderNoTouched(false);
      setClosingDateTouched(false);
      setClosingDateInputValid(true);
      setSubmitAttempted(false);
      setFormData(data);
      setPreviewData(data);
      if (resetToTender) {
        showToast('Reset letter fields to tender data successfully.');
      }
    } catch (err: any) {
      console.error('Failed to load BEC letter data:', err);
      setFetchError(err.message || 'Could not load BEC appointment letter.');
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData(false);
  }, [loadData]);

  useEffect(() => {
    let active = true;
    apiFetch('/api/staff')
      .then(async res => {
        if (!res || !res.ok) return;
        const json = await res.json().catch(() => []);
        if (active) {
          const list = Array.isArray(json) ? json : (json?.staff || []);
          setStaffList(list);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const getSlotFieldProp = (slotKey: BecSlotKey, field: BecFieldKey): keyof BecLetterData => {
    const cap = field.charAt(0).toUpperCase() + field.slice(1);
    return `${slotKey}${cap}` as keyof BecLetterData;
  };

  const handleBecFieldChange = (slotKey: BecSlotKey, field: BecFieldKey, value: string) => {
    const prop = getSlotFieldProp(slotKey, field);
    const overrideKey = `${slotKey}.${field}`;
    setFormData(prev => {
      if (!prev) return prev;
      const nextOverridden = new Set(prev.becOverridden || []);
      nextOverridden.add(overrideKey);
      return {
        ...prev,
        [prop]: value,
        becOverridden: Array.from(nextOverridden)
      };
    });
  };

  const handleResetBecField = (slotKey: BecSlotKey, field: BecFieldKey) => {
    const prop = getSlotFieldProp(slotKey, field);
    const overrideKey = `${slotKey}.${field}`;
    setFormData(prev => {
      if (!prev) return prev;
      const s4Slot = prev.section4Bec?.[slotKey];
      const syncedVal = s4Slot ? (s4Slot[field] || '') : '';
      const nextOverridden = (prev.becOverridden || []).filter(k => k !== overrideKey);
      const updated: BecLetterData = {
        ...prev,
        [prop]: syncedVal,
        becOverridden: nextOverridden
      };
      if (field === 'name' && s4Slot) {
        (updated as any)[`${slotKey}Email`] = s4Slot.email || '';
        (updated as any)[`${slotKey}StaffId`] = s4Slot.staffId || '';
      }
      return updated;
    });
  };

  const handleSelectBecStaff = (slotKey: BecSlotKey, staff: Staff) => {
    const staffId = staff.id || (staff as any)._id || '';
    const name = (staff.name || '').trim();
    const designation = (staff.designation || '').trim();
    const unit = extractStaffUnit(staff);
    const email = (staff.email || '').trim();

    setFormData(prev => {
      if (!prev) return prev;
      const s4Slot = prev.section4Bec?.[slotKey];
      const nextOverridden = new Set(prev.becOverridden || []);

      if (s4Slot && s4Slot.name === name) nextOverridden.delete(`${slotKey}.name`);
      else nextOverridden.add(`${slotKey}.name`);

      if (s4Slot && (s4Slot.designation || '') === designation) nextOverridden.delete(`${slotKey}.designation`);
      else nextOverridden.add(`${slotKey}.designation`);

      if (s4Slot && (s4Slot.unit || '') === unit) nextOverridden.delete(`${slotKey}.unit`);
      else nextOverridden.add(`${slotKey}.unit`);

      return {
        ...prev,
        [`${slotKey}Name`]: name,
        [`${slotKey}Designation`]: designation,
        [`${slotKey}Unit`]: unit,
        [`${slotKey}Email`]: email,
        [`${slotKey}StaffId`]: staffId,
        becOverridden: Array.from(nextOverridden)
      };
    });
  };

  // Handle Form field changes
  const handleChange = (field: keyof BecLetterData, value: any) => {
    setFormData(prev => {
      if (!prev) return prev;
      const updated = { ...prev, [field]: value };

      if (field === 'letterDate') {
        updated.letterDateLong = formatLongDate(value);
      }
      if (field === 'paperNoticeDate') {
        updated.paperNoticeDateFormatted = formatDotDate(value);
      }
      if (field === 'emailedDate') {
        updated.emailedDateFormatted = formatDotDate(value);
      }
      if (field === 'reportDueDate') {
        updated.reportDueDateFormatted = formatDotDate(value);
      }
      if (field === 'bidClosingDate') {
        const iso = toDateInputString(value);
        const computedDay = getWeekday(iso);
        updated.bidClosingDate = iso || null;
        updated.bidClosingDateFormatted = formatDotDate(iso);
        updated.closingDay = computedDay;
        updated.closingWeekday = computedDay;
      }
      if (field === 'closingDay') {
        updated.closingDay = value;
        updated.closingWeekday = value;
      }
      if (field === 'tenderDescription') {
        const prevAutoSubj2 = prev.tenderDescription ? `Tender for ${prev.tenderDescription}` : '';
        const isAutoSubj2 =
          !prev.subjectLine2 ||
          prev.subjectLine2 === prevAutoSubj2 ||
          prev.subjectLine2 === `Tender for ${prev.tenderDescription || ''}`;
        if (isAutoSubj2) {
          updated.subjectLine2 = value ? `Tender for ${value}` : '';
        }
      }
      return updated;
    });
  };

  // Paragraph Operations
  const handleParagraphChange = (index: number, field: keyof BodyParagraph, val: any) => {
    setFormData(prev => {
      if (!prev || !prev.bodyParagraphs) return prev;
      const nextList = [...prev.bodyParagraphs];
      nextList[index] = { ...nextList[index], [field]: val };
      return { ...prev, bodyParagraphs: nextList };
    });
  };

  const handleAddParagraph = () => {
    setFormData(prev => {
      if (!prev) return prev;
      const currentList = prev.bodyParagraphs || [];
      if (currentList.length >= 20) {
        showToast('Maximum of 20 paragraphs allowed.', 'error');
        return prev;
      }
      const newP: BodyParagraph = {
        id: `p_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        text: '',
        bold: false,
        underline: false,
        type: 'text'
      };
      return { ...prev, bodyParagraphs: [...currentList, newP] };
    });
  };

  const handleDeleteParagraph = (index: number) => {
    setFormData(prev => {
      if (!prev || !prev.bodyParagraphs) return prev;
      const nextList = prev.bodyParagraphs.filter((_, i) => i !== index);
      return { ...prev, bodyParagraphs: nextList };
    });
  };

  const handleMoveParagraph = (index: number, direction: 'up' | 'down') => {
    setFormData(prev => {
      if (!prev || !prev.bodyParagraphs) return prev;
      const targetIndex = direction === 'up' ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= prev.bodyParagraphs.length) return prev;
      const nextList = [...prev.bodyParagraphs];
      const temp = nextList[index];
      nextList[index] = nextList[targetIndex];
      nextList[targetIndex] = temp;
      return { ...prev, bodyParagraphs: nextList };
    });
  };

  const handleResetToDefault = () => {
    if (window.confirm('Reset letter body paragraphs to default text? Any custom edits to the paragraphs will be replaced.')) {
      setFormData(prev => {
        if (!prev) return prev;
        return {
          ...prev,
          bodyParagraphs: JSON.parse(JSON.stringify(DEFAULT_PARAGRAPHS)),
          showMembersBlock: true,
          subjectLine1: 'Appointment of Bid Evaluation Committee',
          subjectLine2: `Tender for ${prev.tenderDescription || ''}`
        };
      });
      showToast('Letter body reset to default.');
    }
  };

  const handleInsertPlaceholder = (pIndex: number, placeholderCode: string) => {
    const p = formData?.bodyParagraphs?.[pIndex];
    if (!p) return;
    const textarea = textareaRefs.current[p.id];
    if (textarea) {
      const start = textarea.selectionStart || 0;
      const end = textarea.selectionEnd || 0;
      const currentText = p.text || '';
      const newText = currentText.substring(0, start) + placeholderCode + currentText.substring(end);
      handleParagraphChange(pIndex, 'text', newText);
      // Re-focus and set cursor after insertion
      setTimeout(() => {
        textarea.focus();
        textarea.setSelectionRange(start + placeholderCode.length, start + placeholderCode.length);
      }, 0);
    } else {
      handleParagraphChange(pIndex, 'text', (p.text || '') + placeholderCode);
    }
  };

  const validateEditableTenderFields = (): boolean => {
    if (!formData || !isClerk) return true;
    setSubmitAttempted(true);

    if (!formData.tenderNumber || !formData.tenderNumber.trim()) {
      showToast('Tender No is required.', 'error');
      return false;
    }
    const closingIso = toDateInputString(formData.bidClosingDate);
    if (!closingDateInputValid || !closingIso) {
      showToast('Please select a valid Bid Closing Date.', 'error');
      return false;
    }
    return true;
  };

  const validateSelectedVariantDate = (): boolean => {
    if (!formData) return true;
    const activeVariant: BidCallingVariant = formData.bidCallingVariant === 'emailed' ? 'emailed' : 'paper';
    if (activeVariant === 'emailed' && !toDateInputString(formData.emailedDate)) {
      setSubmitAttempted(true);
      showToast('Letters emailed on date is required.', 'error');
      return false;
    }
    if (activeVariant === 'paper' && !toDateInputString(formData.paperNoticeDate)) {
      setSubmitAttempted(true);
      showToast('Paper notice published on date is required.', 'error');
      return false;
    }
    return true;
  };

  // Save Details
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData || !id) return;

    if (!validateEditableTenderFields()) return;
    if (!validateSelectedVariantDate()) return;

    if (!formData.chairmanName.trim()) {
      showToast('BEC Chairman name is required.', 'error');
      return;
    }

    setIsSaving(true);
    try {
      const payload: Record<string, any> = {
        letterDate: formData.letterDate,
        referenceNo: formData.referenceNo,
        subjectLine1: formData.subjectLine1,
        subjectLine2: formData.subjectLine2,
        copyToText: formData.copyToText,
        showMembersBlock: formData.showMembersBlock,
        bodyParagraphs: formData.bodyParagraphs,
        chairmanName: formData.chairmanName,
        chairmanDesignation: formData.chairmanDesignation,
        chairmanUnit: formData.chairmanUnit || '',
        chairmanEmail: formData.chairmanEmail || '',
        chairmanStaffId: formData.chairmanStaffId || '',
        member1Name: formData.member1Name,
        member1Designation: formData.member1Designation,
        member1Unit: formData.member1Unit || '',
        member1Email: formData.member1Email || '',
        member1StaffId: formData.member1StaffId || '',
        member2Name: formData.member2Name,
        member2Designation: formData.member2Designation,
        member2Unit: formData.member2Unit || '',
        member2Email: formData.member2Email || '',
        member2StaffId: formData.member2StaffId || '',
        member3Name: formData.member3Name,
        member3Designation: formData.member3Designation,
        member3Unit: formData.member3Unit || '',
        member3Email: formData.member3Email || '',
        member3StaffId: formData.member3StaffId || '',
        becOverridden: formData.becOverridden || [],
        paperNoticeDate: formData.paperNoticeDate,
        emailedDate: formData.emailedDate || null,
        bidCallingVariant: formData.bidCallingVariant || 'paper',
        closingTime: formData.closingTime,
        closingDay: formData.closingDay || formData.closingWeekday || '',
        reportDueDate: formData.reportDueDate,
        signatoryName: formData.signatoryName,
        signatoryTitle: formData.signatoryTitle,
        signatoryOffice: formData.signatoryOffice,
        footerRef: formData.footerRef,
        officeAddress: formData.officeAddress
      };

      if (isClerk) {
        payload.tenderNumber = formData.tenderNumber.trim();
        payload.tenderDescription = formData.tenderDescription;
        payload.bidClosingDate = toDateInputString(formData.bidClosingDate);
      }

      const res = await apiFetch(`/api/tenders/${id}/bec-letter`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.message || 'Failed to save letter details');
      }

      const resData = await res.json();
      if (resData.data) {
        const nextData: BecLetterData = resData.data;
        const normalizedClosingIso = toDateInputString(nextData.bidClosingDate);
        nextData.bidClosingDate = normalizedClosingIso || null;
        nextData.bidClosingDateFormatted = formatDotDate(normalizedClosingIso);
        const resolvedDay = nextData.closingDay || nextData.closingWeekday || getWeekday(normalizedClosingIso);
        nextData.closingDay = resolvedDay;
        nextData.closingWeekday = resolvedDay;
        setFormData(nextData);
        setPreviewData(nextData);
      }
      showToast('BEC Appointment Letter details saved successfully.');
    } catch (err: any) {
      showToast(err.message || 'Error saving letter details', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // Export Download
  const handleDownload = async (format: 'pdf' | 'docx') => {
    if (!id || !formData) return;

    if (!validateEditableTenderFields()) return;

    if (!formData.chairmanName || !formData.chairmanName.trim()) {
      showToast('Cannot export: BEC Chairman name is required.', 'error');
      return;
    }
    if (!formData.reportDueDate) {
      showToast('Cannot export: Report Due Date is required. Please set a date.', 'error');
      return;
    }

    if (format === 'pdf') setIsExportingPdf(true);
    if (format === 'docx') setIsExportingDocx(true);

    try {
      const res = canSave
        ? await apiFetch(`/api/tenders/${id}/bec-letter/download?format=${format}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ...formData,
              tenderNumber: formData.tenderNumber.trim(),
              bidClosingDate: toDateInputString(formData.bidClosingDate)
            })
          })
        : await apiFetch(`/api/tenders/${id}/bec-letter/download?format=${format}`);
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.message || `Download failed (HTTP ${res.status})`);
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const sanitizedNum = (formData?.tenderNumber?.trim() || 'Tender').replace(/[\/\\:]/g, '-');
      a.download = `BEC_Letter_${sanitizedNum}.${format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);

      showToast(`Letter downloaded as ${format.toUpperCase()}`);
    } catch (err: any) {
      showToast(err.message || `Failed to download ${format.toUpperCase()}`, 'error');
    } finally {
      if (format === 'pdf') setIsExportingPdf(false);
      if (format === 'docx') setIsExportingDocx(false);
    }
  };

  useEffect(() => {
    document.body.classList.add('bec-letter-page');

    // Dynamically inject @page margin 0 specifically while on this letter page
    const styleEl = document.createElement('style');
    styleEl.id = 'bec-letter-print-page-style';
    styleEl.textContent = '@media print { @page { size: A4 portrait; margin: 0 !important; } }';
    document.head.appendChild(styleEl);

    // Dynamic document.title update during print to avoid generic fallback titles
    let originalTitle = document.title;
    const handleBeforePrint = () => {
      originalTitle = document.title;
      const num = formData?.tenderNumber ? ` - ${formData.tenderNumber}` : '';
      document.title = `BEC Appointment Letter${num}`;
    };
    const handleAfterPrint = () => {
      document.title = originalTitle;
    };

    window.addEventListener('beforeprint', handleBeforePrint);
    window.addEventListener('afterprint', handleAfterPrint);

    return () => {
      document.body.classList.remove('bec-letter-page');
      const el = document.getElementById('bec-letter-print-page-style');
      if (el) el.remove();
      window.removeEventListener('beforeprint', handleBeforePrint);
      window.removeEventListener('afterprint', handleAfterPrint);
      document.title = originalTitle;
    };
  }, [formData?.tenderNumber]);

  const handlePrint = () => {
    if (!validateEditableTenderFields()) return;
    if (!formData?.chairmanName || !formData.chairmanName.trim()) {
      showToast('Cannot print: BEC Chairman name is required.', 'error');
      return;
    }
    if (!formData?.reportDueDate) {
      showToast('Cannot print: Report Due Date is required. Please set a date.', 'error');
      return;
    }
    window.print();
  };

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-10 bg-white/20 rounded-lg w-64"></div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-6 h-[650px] bg-white rounded-xl"></div>
          <div className="lg:col-span-6 h-[650px] bg-white rounded-xl"></div>
        </div>
      </div>
    );
  }

  if (fetchError || !formData) {
    return (
      <div className="max-w-2xl mx-auto my-12 bg-white rounded-xl shadow-sm border border-slate-200 p-8 text-center space-y-4">
        <div className="w-12 h-12 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto">
          <AlertCircle className="w-6 h-6" />
        </div>
        <h2 className="text-xl font-bold text-slate-800">Unable to load BEC Letter</h2>
        <p className="text-slate-600 text-sm">{fetchError || 'Tender details could not be found.'}</p>
        <div className="flex justify-center gap-3 pt-2">
          <Button variant="secondary" onClick={() => navigate('/clerk/records')}>
            Back to Records
          </Button>
          <Button onClick={loadData} leftIcon={<RefreshCw className="w-4 h-4" />}>
            Retry
          </Button>
        </div>
      </div>
    );
  }

  // Active preview object
  const activePreview = previewData || formData;
  const hasNoCommittee = !formData.hasCommittee && !formData.chairmanName;
  const tenderNoError =
    isClerk && (tenderNoTouched || submitAttempted) && !formData.tenderNumber.trim()
      ? 'Tender No is required.'
      : '';
  const bidClosingIso = toDateInputString(formData.bidClosingDate);
  const bidClosingDateError =
    isClerk && closingDateInputValid && (closingDateTouched || submitAttempted) && !bidClosingIso
      ? 'Bid Closing Date is required.'
      : undefined;

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed top-6 right-6 z-50 flex items-center gap-3 px-5 py-3 rounded-xl shadow-xl text-white text-sm font-medium animate-in slide-in-from-top-2 duration-300 ${
            toast.type === 'success' ? 'bg-green-600' : 'bg-red-600'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 print-hide">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/clerk/clerk1/letters/bec-appointment')}
            className="p-2 hover:bg-white/10 rounded-lg text-white/80 hover:text-white transition-colors cursor-pointer"
            title="Back to BEC Appointment Letters"
            aria-label="Back to BEC Appointment Letters"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1
                className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight"
                style={{ textShadow: '0 1px 6px rgba(0,0,0,0.55)' }}
              >
                BEC Appointment Letter
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#FFF1C2] text-[#7A5600] border border-[#FFE08A] shadow-sm">
                Clerk 1
              </span>
            </div>
            <p
              className="text-white/80 text-xs sm:text-sm mt-0.5 font-normal"
              style={{ textShadow: '0 1px 4px rgba(0,0,0,0.4)' }}
            >
              Appointment of Bid Evaluation Committee for Tender: <strong className="text-white">{formData.tenderNumber}</strong>
            </p>
          </div>
        </div>

        {/* Download Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="secondary"
            onClick={handlePrint}
            className="bg-white/90 hover:bg-[#FFF6E5] text-slate-700 shadow-sm border border-slate-200"
            leftIcon={<Printer className="w-4 h-4 text-slate-600" />}
          >
            Print
          </Button>

          <Button
            type="button"
            variant="secondary"
            onClick={() => handleDownload('docx')}
            isLoading={isExportingDocx}
            className="bg-white/90 hover:bg-[#FFF6E5] text-slate-800 shadow-sm border border-slate-200"
            leftIcon={<Download className="w-4 h-4 text-blue-600" />}
          >
            Download Word (.docx)
          </Button>

          <Button
            type="button"
            onClick={() => handleDownload('pdf')}
            isLoading={isExportingPdf}
            variant="primary"
            leftIcon={<Download className="w-4 h-4 text-white" />}
          >
            Download PDF
          </Button>
        </div>
      </div>

      {/* Warning banner if no committee members set */}
      {hasNoCommittee && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-3 shadow-sm print-hide">
          <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5 text-amber-600" />
          <div className="flex-1 text-sm">
            <span className="font-semibold">Notice:</span> This tender currently has no BEC Committee members assigned.
            Please assign a committee in the tender form so the letter is fully populated, or enter committee member details in the form below.
            <div className="mt-2">
              <Link
                to={`/clerk/clerk1/tenders/edit/${formData.tenderId}`}
                className="inline-flex items-center gap-1.5 font-semibold text-[#8B0A2B] hover:underline"
              >
                Edit Tender BEC Committee <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Main Grid: Left Form Card + Right Live Preview Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Letter Details Form */}
        <div id="bec-letter-form-col" className="lg:col-span-6 min-w-0 overflow-x-hidden bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-6 print-hide">
          <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Letter Details</h2>
              <p className="text-xs text-slate-500">Auto-filled from tender with customizable letter body & overrides</p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => loadData(true)}
                className="text-xs bg-white text-slate-700 hover:bg-slate-50 border-slate-300 flex items-center gap-1.5"
                title="Reset letter fields and auto-fill freshly from the tender record and committee"
              >
                <RefreshCw className="w-3.5 h-3.5 text-[#8B0A2B]" />
                Reset to Tender Data
              </Button>
              {formData.isSaved && (
                <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-green-50 text-green-700 border border-green-200">
                  Saved
                </span>
              )}
            </div>
          </div>

          <form onSubmit={handleSave} className="space-y-4 text-sm" noValidate>
            {/* Tender Details: editable for clerks (letter-only), read-only for other roles */}
            {isClerk ? (
              <div className="space-y-3 p-3.5 bg-[#FFFDF9] rounded-lg border border-[#EADBC8]">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold uppercase tracking-wider text-[#8B0A2B]">Tender Details</span>
                  <span className="text-[11px] text-slate-500">Prefilled from tender record, you can edit</span>
                </div>
                <div className="max-w-sm">
                  <label htmlFor="bec-tender-number" className="block text-xs font-semibold text-slate-700">
                    Tender No <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="bec-tender-number"
                    name="tenderNumber"
                    type="text"
                    required
                    value={formData.tenderNumber}
                    onChange={e => {
                      setTenderNoTouched(true);
                      handleChange('tenderNumber', e.target.value);
                    }}
                    onBlur={() => {
                      setTenderNoTouched(true);
                      const trimmed = formData.tenderNumber.trim();
                      if (trimmed !== formData.tenderNumber) {
                        handleChange('tenderNumber', trimmed);
                      }
                    }}
                    placeholder="e.g. WPSII/T/2026/001"
                    className={`w-full mt-1 px-3 py-2 text-xs bg-white text-slate-900 border rounded-lg font-semibold focus:outline-none focus:ring-2 ${
                      tenderNoError
                        ? 'border-red-500 focus:ring-red-500'
                        : 'border-slate-300 focus:ring-[#8B0A2B] focus:border-[#8B0A2B]'
                    }`}
                  />
                  {tenderNoError && (
                    <p className="mt-1 text-xs text-red-500">{tenderNoError}</p>
                  )}
                </div>
                <div>
                  <label htmlFor="bec-tender-description" className="block text-xs font-semibold text-slate-700">
                    Tender Description
                  </label>
                  <textarea
                    ref={tenderDescRef}
                    id="bec-tender-description"
                    name="tenderDescription"
                    rows={2}
                    value={formData.tenderDescription}
                    onChange={e => handleChange('tenderDescription', e.target.value)}
                    placeholder="Enter tender description..."
                    className="w-full mt-1 px-3 py-2 text-xs bg-white text-slate-900 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] focus:border-[#8B0A2B] resize-none overflow-y-auto leading-[18px]"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-3 p-3.5 bg-slate-50/80 rounded-lg border border-slate-200/80">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="font-semibold uppercase tracking-wider text-slate-600">From Tender Record</span>
                  <span className="italic text-slate-400">read-only</span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-500">Tender No</label>
                    <input
                      type="text"
                      readOnly
                      value={formData.tenderNumber}
                      className="w-full mt-1 px-2.5 py-1.5 text-xs bg-slate-100 text-slate-600 border border-slate-200 rounded font-semibold cursor-not-allowed"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-500">Bid Closing Date</label>
                    <input
                      type="text"
                      readOnly
                      value={formData.bidClosingDateFormatted ? `${formData.bidClosingDateFormatted} (${formData.closingWeekday || '-'})` : 'Not set (-)'}
                      className="w-full mt-1 px-2.5 py-1.5 text-xs bg-slate-100 text-slate-600 border border-slate-200 rounded cursor-not-allowed"
                    />
                    {!formData.bidClosingDate && (
                      <span className="text-[11px] text-amber-600 flex items-center gap-1 mt-1 font-medium">
                        <AlertTriangle className="w-3 h-3 shrink-0" />
                        Bid closing date not set on tender.
                      </span>
                    )}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500">Tender Description</label>
                  <textarea
                    readOnly
                    rows={2}
                    value={formData.tenderDescription}
                    className="w-full mt-1 px-2.5 py-1.5 text-xs bg-slate-100 text-slate-600 border border-slate-200 rounded cursor-not-allowed resize-none"
                  />
                </div>
              </div>
            )}

            {/* Letter Date, Reference, and Subject lines */}
            <div className="space-y-3 pt-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <DatePicker
                    label="Letter Date"
                    value={toDateInputString(formData.letterDate)}
                    onChange={e => handleChange('letterDate', e.target.value)}
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Reference No. (My No) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.referenceNo}
                    onChange={e => handleChange('referenceNo', e.target.value)}
                    placeholder="e.g. Director(WPSII)/CE(COM)/BEC/02"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-[#8B0A2B] focus:outline-none"
                    required
                  />
                </div>
              </div>

              {/* Editable Subject Lines */}
              <div className="space-y-2 pt-1">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Subject Line 1 (Main Header)
                  </label>
                  <input
                    type="text"
                    value={formData.subjectLine1 || ''}
                    onChange={e => handleChange('subjectLine1', e.target.value)}
                    placeholder="Appointment of Bid Evaluation Committee"
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-[#8B0A2B] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Subject Line 2 (Tender Details)
                  </label>
                  <input
                    type="text"
                    value={formData.subjectLine2 || ''}
                    onChange={e => handleChange('subjectLine2', e.target.value)}
                    placeholder={`Tender for ${formData.tenderDescription || ''}`}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-[#8B0A2B] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* ── 1. LETTER BODY (Collapsible, expanded by default) ── */}
            <div className="space-y-3 pt-3 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setIsLetterBodyExpanded(prev => !prev)}
                  className="flex items-center gap-2 text-left group"
                >
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 group-hover:text-slate-900">
                        Letter Body
                      </h3>
                      <span className="text-slate-400 group-hover:text-slate-600">
                        {isLetterBodyExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500">Edit, reorder, or style paragraphs. Live preview updates on the right.</p>
                  </div>
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleResetToDefault}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 px-2 py-1 rounded transition-colors"
                    title="Reset to default standard wording"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset to default
                  </button>
                  <button
                    type="button"
                    onClick={handleAddParagraph}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-white bg-[#8B0A2B] hover:bg-[#720823] px-2.5 py-1 rounded shadow-sm transition-colors"
                  >
                    <Plus className="w-3 h-3" />
                    Add Paragraph
                  </button>
                </div>
              </div>

              {/* Paragraphs List */}
              {isLetterBodyExpanded && (
                <div className="space-y-3 mt-2">
                  {(formData.bodyParagraphs || []).map((p, index) => {
                    const isFirst = index === 0;
                    const isLast = index === (formData.bodyParagraphs?.length || 1) - 1;

                    if (p.type === 'membersBlock') {
                      return (
                        <div
                          key={p.id}
                          className="p-3 bg-amber-50/70 border border-amber-200 rounded-lg flex items-center justify-between text-xs transition-colors"
                        >
                          <div className="flex items-center gap-2">
                            <span className="w-5 h-5 rounded-full bg-amber-200 text-amber-800 flex items-center justify-center font-bold text-[10px]">
                              {index + 1}
                            </span>
                            <div>
                              <span className="font-semibold text-amber-900 block">
                                Members List (Auto from BEC Committee)
                              </span>
                              <span className="text-[11px] text-amber-700">
                                {formData.showMembersBlock !== false ? 'Currently visible in letter' : 'Hidden from letter'}
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 min-w-0">
                            <select
                              aria-label="Space after members block"
                              value={p.spaceAfter || 'normal'}
                              onChange={e =>
                                handleParagraphChange(index, 'spaceAfter', e.target.value as SpaceAfterOption)
                              }
                              className="text-[11px] px-1.5 py-0.5 rounded border border-amber-300 bg-white text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#8B0A2B]"
                              title="Space after block"
                            >
                              <option value="none">Space: None</option>
                              <option value="small">Space: 6pt</option>
                              <option value="normal">Space: 12pt</option>
                              <option value="large">Space: 18pt</option>
                            </select>

                            <button
                              type="button"
                              onClick={() => handleChange('showMembersBlock', !formData.showMembersBlock)}
                              className={`p-1 rounded text-xs inline-flex items-center gap-1 px-2 font-medium transition-colors ${
                                formData.showMembersBlock !== false
                                  ? 'bg-amber-200/80 text-amber-900 hover:bg-amber-300'
                                  : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                              }`}
                              title="Toggle visibility in preview and downloads"
                            >
                              {formData.showMembersBlock !== false ? (
                                <>
                                  <Eye className="w-3.5 h-3.5" /> Visible
                                </>
                              ) : (
                                <>
                                  <EyeOff className="w-3.5 h-3.5" /> Hidden
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              disabled={isFirst}
                              onClick={() => handleMoveParagraph(index, 'up')}
                              className="p-1 text-slate-500 hover:text-slate-800 disabled:opacity-30 disabled:hover:text-slate-500"
                              title="Move Up"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={isLast}
                              onClick={() => handleMoveParagraph(index, 'down')}
                              className="p-1 text-slate-500 hover:text-slate-800 disabled:opacity-30 disabled:hover:text-slate-500"
                              title="Move Down"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteParagraph(index)}
                              className="p-1 text-red-500 hover:text-red-700"
                              title="Remove from layout"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    }

                    const isBidCallingParagraph =
                      p.type === 'text' &&
                      (p.id === 'p3' ||
                        p.text.includes('{paperNoticeDate}') ||
                        p.text.includes('{emailedDate}') ||
                        p.text.includes('{bidClosingDate}'));
                    const activeVariant: BidCallingVariant =
                      formData.bidCallingVariant === 'emailed' ? 'emailed' : 'paper';

                    const handleVariantSwitch = (nextVariant: BidCallingVariant) => {
                      if (nextVariant === activeVariant) return;
                      const trimmedText = (p.text || '').trim();
                      const isStandardTemplate =
                        trimmedText === BID_CALLING_VARIANTS.emailed.template ||
                        trimmedText === BID_CALLING_VARIANTS.paper.template;
                      let nextText = p.text;
                      if (
                        isStandardTemplate ||
                        window.confirm('Replace the edited text with the selected template?')
                      ) {
                        nextText = getBidCallingTemplate(nextVariant);
                      }
                      setFormData(prev => {
                        if (!prev || !prev.bodyParagraphs) return prev;
                        const nextList = [...prev.bodyParagraphs];
                        nextList[index] = { ...nextList[index], text: nextText };
                        return {
                          ...prev,
                          bidCallingVariant: nextVariant,
                          bodyParagraphs: nextList
                        };
                      });
                    };

                    const unfilledPlaceholders: string[] = [];
                    if (p.text.includes('{emailedDate}') && !toDateInputString(formData.emailedDate)) {
                      unfilledPlaceholders.push('{emailedDate}');
                    }
                    if (p.text.includes('{paperNoticeDate}') && !toDateInputString(formData.paperNoticeDate)) {
                      unfilledPlaceholders.push('{paperNoticeDate}');
                    }
                    if (p.text.includes('{bidClosingDate}') && !toDateInputString(formData.bidClosingDate)) {
                      unfilledPlaceholders.push('{bidClosingDate}');
                    }

                    return (
                      <div
                        key={p.id}
                        className="p-3 bg-slate-50/90 border border-slate-200 rounded-lg space-y-2 focus-within:border-slate-400 transition-colors"
                      >
                        {/* Top toolbar */}
                        <div className="flex items-center justify-between gap-2 border-b border-slate-200/60 pb-1.5">
                          <div className="flex items-center gap-2">
                            <span className="w-5 h-5 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center font-bold text-[10px]">
                              {index + 1}
                            </span>
                            <span className="text-[11px] font-semibold text-slate-600">Paragraph</span>

                            {/* Bold toggle */}
                            <button
                              type="button"
                              onClick={() => handleParagraphChange(index, 'bold', !p.bold)}
                              className={`p-1 rounded text-xs transition-colors ${
                                p.bold ? 'bg-[#8B0A2B] text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                              }`}
                              title="Toggle Bold for paragraph"
                            >
                              <Bold className="w-3 h-3" />
                            </button>

                            {/* Underline toggle */}
                            <button
                              type="button"
                              onClick={() => handleParagraphChange(index, 'underline', !p.underline)}
                              className={`p-1 rounded text-xs transition-colors ${
                                p.underline ? 'bg-[#8B0A2B] text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                              }`}
                              title="Toggle Underline for paragraph"
                            >
                              <Underline className="w-3 h-3" />
                            </button>

                            {/* Insert placeholder dropdown */}
                            <select
                              defaultValue=""
                              onChange={e => {
                                if (e.target.value) {
                                  handleInsertPlaceholder(index, e.target.value);
                                  e.target.value = '';
                                }
                              }}
                              className="text-[11px] px-1.5 py-0.5 rounded border border-slate-200 bg-white text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#8B0A2B]"
                            >
                              <option value="" disabled>
                                + Insert placeholder...
                              </option>
                              {AVAILABLE_PLACEHOLDERS.map(ph => (
                                <option key={ph.code} value={ph.code}>
                                  {ph.label} ({ph.code})
                                </option>
                              ))}
                            </select>

                            <select
                              aria-label={`Space after paragraph ${index + 1}`}
                              value={p.spaceAfter || 'normal'}
                              onChange={e =>
                                handleParagraphChange(index, 'spaceAfter', e.target.value as SpaceAfterOption)
                              }
                              className="text-[11px] px-1.5 py-0.5 rounded border border-slate-200 bg-white text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#8B0A2B]"
                              title="Space after paragraph"
                            >
                              <option value="none">Space: None</option>
                              <option value="small">Space: 6pt</option>
                              <option value="normal">Space: 12pt</option>
                              <option value="large">Space: 18pt</option>
                            </select>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 min-w-0">
                            <button
                              type="button"
                              disabled={isFirst}
                              onClick={() => handleMoveParagraph(index, 'up')}
                              className="p-1 text-slate-500 hover:text-slate-800 disabled:opacity-30 disabled:hover:text-slate-500"
                              title="Move Up"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={isLast}
                              onClick={() => handleMoveParagraph(index, 'down')}
                              className="p-1 text-slate-500 hover:text-slate-800 disabled:opacity-30 disabled:hover:text-slate-500"
                              title="Move Down"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteParagraph(index)}
                              className="p-1 text-red-500 hover:text-red-700"
                              title="Delete Paragraph"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Bid Calling Method Variant Selector (Block 4) */}
                        {isBidCallingParagraph && (
                          <div className="p-2.5 bg-white border border-slate-200 rounded-md space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-semibold text-slate-700">
                                Bid calling method
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  handleParagraphChange(index, 'text', getBidCallingTemplate(activeVariant))
                                }
                                className="text-[11px] font-medium text-[#8B0A2B] hover:underline"
                              >
                                Reset to template
                              </button>
                            </div>
                            <div className="flex flex-wrap gap-4 text-xs">
                              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                <input
                                  type="radio"
                                  name={`bid-calling-method-${p.id}`}
                                  value="emailed"
                                  checked={activeVariant === 'emailed'}
                                  onChange={() => handleVariantSwitch('emailed')}
                                  className="accent-[#8B0A2B]"
                                />
                                <span>Letters emailed to vendors</span>
                              </label>
                              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                <input
                                  type="radio"
                                  name={`bid-calling-method-${p.id}`}
                                  value="paper"
                                  checked={activeVariant === 'paper'}
                                  onChange={() => handleVariantSwitch('paper')}
                                  className="accent-[#8B0A2B]"
                                />
                                <span>Paper notice published</span>
                              </label>
                            </div>
                            <div className="pt-1">
                              {activeVariant === 'emailed' ? (
                                <DatePicker
                                  id="bec-emailed-date"
                                  name="emailedDate"
                                  label="Letters emailed on"
                                  value={toDateInputString(formData.emailedDate)}
                                  onChange={e => handleChange('emailedDate', e.target.value)}
                                  required
                                  error={
                                    submitAttempted && !toDateInputString(formData.emailedDate)
                                      ? 'Letters emailed on date is required.'
                                      : undefined
                                  }
                                  className="!h-[34px] !text-xs"
                                />
                              ) : (
                                <DatePicker
                                  id="bec-paper-notice-date"
                                  name="paperNoticeDate"
                                  label="Paper notice published on"
                                  value={toDateInputString(formData.paperNoticeDate)}
                                  onChange={e => handleChange('paperNoticeDate', e.target.value)}
                                  required
                                  error={
                                    submitAttempted && !toDateInputString(formData.paperNoticeDate)
                                      ? 'Paper notice published on date is required.'
                                      : undefined
                                  }
                                  className="!h-[34px] !text-xs"
                                />
                              )}
                            </div>
                          </div>
                        )}

                        {/* Text box */}
                        <textarea
                          ref={el => (textareaRefs.current[p.id] = el)}
                          rows={3}
                          value={p.text}
                          maxLength={2000}
                          onChange={e => handleParagraphChange(index, 'text', e.target.value)}
                          placeholder="Type paragraph text here... You can use placeholders like {reportDueDate} or {bidClosingDate}."
                          className={`w-full p-2 text-xs bg-white border border-slate-300 rounded focus:ring-1 focus:ring-[#8B0A2B] focus:outline-none resize-y ${
                            p.bold ? 'font-bold' : ''
                          } ${p.underline ? 'underline' : ''}`}
                        />
                        {unfilledPlaceholders.length > 0 && (
                          <div className="px-2 py-1 rounded bg-amber-50 border border-amber-200 text-[11px] text-amber-800 flex items-center gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                            <span>
                              Unfilled placeholder(s):{' '}
                              <span className="font-mono font-semibold">{unfilledPlaceholders.join(', ')}</span>
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* ── 2. BEC COMMITTEE ── */}
            <div className="pt-2 border-t border-slate-100">
              <BecCommitteeFields
                title="BEC Committee"
                headerRight={<span className="text-[11px] text-slate-500">Auto-filled from Section 4</span>}
                slots={{
                  chairman: {
                    name: formData.chairmanName,
                    designation: formData.chairmanDesignation,
                    unit: formData.chairmanUnit || ''
                  },
                  member1: {
                    name: formData.member1Name,
                    designation: formData.member1Designation,
                    unit: formData.member1Unit || ''
                  },
                  member2: {
                    name: formData.member2Name,
                    designation: formData.member2Designation,
                    unit: formData.member2Unit || ''
                  },
                  member3: {
                    name: formData.member3Name,
                    designation: formData.member3Designation,
                    unit: formData.member3Unit || ''
                  }
                }}
                requiredSlots={{ chairman: true, member1: false, member2: false, member3: false }}
                staffList={staffList}
                overriddenFields={new Set(formData.becOverridden || [])}
                section4Bec={formData.section4Bec}
                onFieldChange={handleBecFieldChange}
                onSelectStaff={handleSelectBecStaff}
                onResetFieldToSection4={handleResetBecField}
                footerNote="Auto-filled from Section 4. Letter edits apply to this letter only."
              />
            </div>

            {/* ── 3. NOTICE & TIMING ── */}
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">Notice & Timing</h3>

              {/* Bid Closing Date (Day dropdown + Date picker) & Bid Closing Time */}
              <div className="space-y-2 p-3 rounded-lg bg-slate-50/70 border border-slate-200/80">
                <div className="text-xs font-semibold text-slate-700">
                  Bid Closing Date <span className="text-red-500">*</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label htmlFor="bec-closing-day" className="block text-[11px] font-medium text-slate-600 mb-1">
                      Day
                    </label>
                    <select
                      id="bec-closing-day"
                      name="closingDay"
                      value={formData.closingDay || formData.closingWeekday || ''}
                      onChange={e => handleChange('closingDay', e.target.value)}
                      className="w-full h-[34px] px-2.5 border border-slate-300 rounded-lg text-xs bg-white text-slate-900 focus:ring-2 focus:ring-[#8B0A2B] focus:outline-none"
                    >
                      <option value="">Select day</option>
                      {WEEKDAY_OPTIONS.map(day => (
                        <option key={day} value={day}>
                          {day}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="bec-bid-closing-date" className="block text-[11px] font-medium text-slate-600 mb-1">
                      Date
                    </label>
                    <DatePicker
                      id="bec-bid-closing-date"
                      name="bidClosingDate"
                      value={bidClosingIso}
                      onChange={e => {
                        setClosingDateTouched(true);
                        handleChange('bidClosingDate', e.target.value);
                      }}
                      onBlur={() => setClosingDateTouched(true)}
                      onValidityChange={setClosingDateInputValid}
                      placeholder="dd/mm/yyyy"
                      required
                      error={bidClosingDateError}
                      className="!h-[34px] !text-xs !rounded-lg"
                    />
                  </div>

                  <div>
                    <label htmlFor="bec-closing-time" className="block text-[11px] font-medium text-slate-600 mb-1">
                      Bid Closing Time
                    </label>
                    <input
                      id="bec-closing-time"
                      type="text"
                      value={formData.closingTime}
                      onChange={e => handleChange('closingTime', e.target.value)}
                      placeholder="10.00 a.m."
                      className="w-full h-[34px] px-3 border border-slate-300 rounded-lg text-xs bg-white focus:ring-2 focus:ring-[#8B0A2B] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Live preview line: "Wednesday 18.11.2026" */}
                {formData.bidClosingDateFormatted && (
                  <div
                    data-testid="bid-closing-date-display"
                    className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-[#FFF6E5] border border-[#FFE08A] text-[#7A5600] text-xs font-semibold"
                  >
                    {[formData.closingDay || formData.closingWeekday, formData.bidClosingDateFormatted]
                      .filter(Boolean)
                      .join(' ')}
                  </div>
                )}

                {/* Day mismatch hint (non-blocking) */}
                {(() => {
                  const realWeekday = getWeekday(bidClosingIso);
                  const selectedDay = formData.closingDay || formData.closingWeekday || '';
                  if (!realWeekday || !selectedDay || selectedDay === realWeekday) return null;
                  return (
                    <div className="flex items-center gap-2 text-[11px] text-amber-700 font-medium">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                      <span>Day does not match the date ({realWeekday})</span>
                      <button
                        type="button"
                        onClick={() => handleChange('closingDay', realWeekday)}
                        className="text-[#8B0A2B] font-semibold hover:underline"
                      >
                        Use {realWeekday}
                      </button>
                    </div>
                  );
                })()}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <DatePicker
                    label="Paper Notice Date"
                    value={toDateInputString(formData.paperNoticeDate)}
                    onChange={e => handleChange('paperNoticeDate', e.target.value)}
                  />
                  <span className="text-[11px] text-slate-400 mt-0.5 block">Defaults to Bid Start Date</span>
                </div>

                <div>
                  <DatePicker
                    label="Report Due Date"
                    value={toDateInputString(formData.reportDueDate)}
                    onChange={e => handleChange('reportDueDate', e.target.value)}
                    required
                  />
                  <span className="text-[11px] text-slate-400 mt-0.5 block">Date by which BEC report must be forwarded</span>
                </div>
              </div>
            </div>

            {/* ── 4. SIGNATORY DETAILS ── */}
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">Signatory Details</h3>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Signatory Name</label>
                <input
                  type="text"
                  value={formData.signatoryName}
                  onChange={e => handleChange('signatoryName', e.target.value)}
                  placeholder="e.g. Eng. K.A.K. Jayathilake"
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md text-xs focus:ring-2 focus:ring-[#8B0A2B] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Signatory Title</label>
                  <input
                    type="text"
                    value={formData.signatoryTitle}
                    onChange={e => handleChange('signatoryTitle', e.target.value)}
                    placeholder="Actg. Chief Engineer..."
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md text-xs focus:ring-2 focus:ring-[#8B0A2B] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Signatory Office</label>
                  <input
                    type="text"
                    value={formData.signatoryOffice}
                    onChange={e => handleChange('signatoryOffice', e.target.value)}
                    placeholder="Distribution Division 02"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md text-xs focus:ring-2 focus:ring-[#8B0A2B] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Footer Reference</label>
                <input
                  type="text"
                  value={formData.footerRef}
                  onChange={e => handleChange('footerRef', e.target.value)}
                  placeholder="Clk1/CE(Com)"
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md text-xs focus:ring-2 focus:ring-[#8B0A2B] focus:outline-none"
                />
              </div>

              {/* Editable Copy To Block */}
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Copy to Block <span className="text-slate-400 font-normal">(leave blank for auto-generated committee list)</span>
                </label>
                <textarea
                  rows={2}
                  value={formData.copyToText || ''}
                  onChange={e => handleChange('copyToText', e.target.value)}
                  placeholder="Optional custom copy-to lines (one per line). Defaults to BEC members."
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md text-xs focus:ring-2 focus:ring-[#8B0A2B] focus:outline-none resize-none"
                />
              </div>
            </div>

            {/* Save Button */}
            <div className="pt-4 border-t border-slate-100 flex items-center justify-end">
              <Button
                type="submit"
                isLoading={isSaving}
                variant="primary"
                leftIcon={<Save className="w-4 h-4" />}
              >
                Save Details
              </Button>
            </div>
          </form>
        </div>

        {/* RIGHT COLUMN: Live Letter Preview */}
        <div className="lg:col-span-6 space-y-3 sticky top-6">
          <div id="bec-letter-preview-header" className="flex items-center justify-between px-2 print-hide">
            <span className="text-xs font-semibold uppercase tracking-wider text-white drop-shadow">
              Live Letter Preview (A4 Portrait)
            </span>
            <div className="flex items-center gap-2">
              {isOverflowingOnePage && (
                <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-semibold">
                  Letter is longer than one page
                </span>
              )}
              <span className="text-xs text-white/80 italic">
                Times New Roman {LETTER_FONT_PT}pt
              </span>
            </div>
          </div>

          {/* Letter Sheet */}
          <div
            ref={letterSheetRef}
            id="bec-letter-print-area"
            className="bg-white rounded-xl shadow-xl border border-slate-200 text-slate-900 mx-auto transition-all flex flex-col justify-between"
            style={{
              width: `${LETTER_PAGE.widthMm}mm`,
              minHeight: `${LETTER_PAGE.heightMm}mm`,
              height: `${LETTER_PAGE.heightMm}mm`,
              paddingTop: `${fitCompactLevel >= 3 ? LETTER_PAGE.paddingTopMm - 5 : LETTER_PAGE.paddingTopMm}mm`,
              paddingBottom: `${fitCompactLevel >= 3 ? LETTER_PAGE.paddingBottomMm - 5 : LETTER_PAGE.paddingBottomMm}mm`,
              paddingLeft: `${LETTER_PAGE.paddingLeftMm}mm`,
              paddingRight: `${LETTER_PAGE.paddingRightMm}mm`,
              boxSizing: 'border-box',
              position: 'relative',
              overflow: 'hidden',
              fontFamily: LETTER_FONT_FAMILY,
              fontSize: `${LETTER_FONT_PT}pt`,
              lineHeight: LETTER_SPACING.lineHeight
            }}
          >
            {/* Top / Main Letter Content Container */}
            <div
              ref={letterFlowRef}
              className="flex-1 bec-content-flow"
              style={
                letterScale < 1
                  ? {
                      transform: `scale(${letterScale})`,
                      transformOrigin: 'top left',
                      width: `${100 / letterScale}%`
                    }
                  : undefined
              }
            >
              {/* Top Block, Left: Office Address */}
              <div className="mb-3 space-y-0.5">
                {(activePreview.officeAddress || []).map((line, idx) => (
                  <div key={idx}>{line}</div>
                ))}
              </div>

            {/* Date */}
            <div className="mb-2">
              Date: {activePreview.letterDateLong || formatLongDate(activePreview.letterDate)}
            </div>

            {/* My No: */}
            <div className="mb-2">
              My No: {activePreview.referenceNo || 'Director(WPSII)/CE(COM)/BEC/02'}
            </div>

            {/* Chairman Block */}
            <div className="mb-3 space-y-0.5">
              <div>
                {formatBecMember({
                  name: activePreview.chairmanName,
                  designation: activePreview.chairmanDesignation,
                  unit: activePreview.chairmanUnit
                })}
              </div>
            </div>

            {/* Subject Block (Bold) */}
            <div className="mb-2 font-bold">
              <div>{activePreview.subjectLine1 || 'Appointment of Bid Evaluation Committee'}</div>
              <div className="whitespace-pre-line">{activePreview.subjectLine2 || (activePreview.tenderDescription ? `Tender for ${activePreview.tenderDescription}` : '')}</div>
              <div>Tender No. {activePreview.tenderNumber || ''}</div>
            </div>

            {/* Horizontal rule under subject */}
            <hr className="border-t border-black my-2" />

            {/* Dynamic Body Paragraphs Rendering */}
            <div>
              {(activePreview.bodyParagraphs || DEFAULT_PARAGRAPHS).map((p, idx) => {
                const baseAfterPt = LETTER_SPACING.spaceAfterMapPt[p.spaceAfter || 'normal'] ?? LETTER_SPACING.paragraphAfterPt;
                const effectiveAfterPt = fitCompactLevel >= 2 && baseAfterPt === 12 ? 10 : baseAfterPt;

                if (p.type === 'membersBlock') {
                  if (activePreview.showMembersBlock === false) return null;
                  const formattedMembers = [
                    formatBecMember({
                      name: activePreview.member1Name,
                      designation: activePreview.member1Designation,
                      unit: activePreview.member1Unit
                    }),
                    formatBecMember({
                      name: activePreview.member2Name,
                      designation: activePreview.member2Designation,
                      unit: activePreview.member2Unit
                    }),
                    formatBecMember({
                      name: activePreview.member3Name,
                      designation: activePreview.member3Designation,
                      unit: activePreview.member3Unit
                    })
                  ].filter(Boolean);

                  return (
                    <div
                      key={p.id || idx}
                      className="pl-8 print-avoid-break"
                      style={{ marginTop: 0, marginBottom: `${effectiveAfterPt}pt`, breakInside: 'avoid' }}
                    >
                      <div className="space-y-0">
                        {formattedMembers.length > 0 ? (
                          formattedMembers.map((line, mIdx) => (
                            <div key={mIdx}>{line}</div>
                          ))
                        ) : (
                          <div className="text-slate-400 italic text-sm">No additional members assigned</div>
                        )}
                      </div>
                    </div>
                  );
                }

                const renderedText = replacePreviewPlaceholders(p.text, activePreview);
                if (!renderedText.trim()) return null;

                return (
                  <p
                    key={p.id || idx}
                    className={`text-justify whitespace-pre-line ${p.bold ? 'font-bold' : ''} ${
                      p.underline ? 'underline' : ''
                    }`}
                    style={{ marginTop: 0, marginBottom: `${effectiveAfterPt}pt` }}
                  >
                    {renderedText}
                  </p>
                );
              })}
            </div>

            {/* Signatory Block (~36pt above for signature, tight lines) */}
            <div
              className="space-y-0 print-avoid-break bec-signatory-block"
              style={{
                marginTop: `${fitCompactLevel >= 1 ? 24 : LETTER_SPACING.signatureBeforePt}pt`,
                marginBottom: 0,
                breakInside: 'avoid'
              }}
            >
              <div>{activePreview.signatoryName || 'Eng. K.A.K. Jayathilake'}</div>
              <div className="font-bold">{activePreview.signatoryTitle || 'Actg. Chief Engineer (Commercial & Admin)'}</div>
              <div className="font-bold">({activePreview.signatoryOffice || 'Distribution Division 02'})</div>
            </div>

            {/* Footer Reference (~12pt gap above) */}
            <div
              className="print-avoid-break"
              style={{
                marginTop: `${fitCompactLevel >= 2 ? 10 : LETTER_SPACING.footerRefBeforePt}pt`,
                marginBottom: 0
              }}
            >
              {activePreview.footerRef || 'Clk1/CE(Com)'}
            </div>

            {/* Copy To Block (~12pt gap above, tight lines) */}
            <div
              className="print-avoid-break bec-copy-to-block"
              style={{
                marginTop: `${fitCompactLevel >= 2 ? 10 : LETTER_SPACING.copyToBeforePt}pt`,
                marginBottom: 0,
                breakInside: 'avoid'
              }}
            >
              {activePreview.copyToText && activePreview.copyToText.trim() ? (
                <div className="whitespace-pre-line">{activePreview.copyToText}</div>
              ) : (
                <div className="flex items-start">
                  <span className="w-24 shrink-0">Copy to :</span>
                  <div className="space-y-1">
                    {(() => {
                      const copyLines = [
                        formatBecMember({
                          name: activePreview.member1Name,
                          designation: activePreview.member1Designation,
                          unit: activePreview.member1Unit
                        }),
                        formatBecMember({
                          name: activePreview.member2Name,
                          designation: activePreview.member2Designation,
                          unit: activePreview.member2Unit
                        }),
                        formatBecMember({
                          name: activePreview.member3Name,
                          designation: activePreview.member3Designation,
                          unit: activePreview.member3Unit
                        })
                      ].filter(Boolean);
                      if (copyLines.length === 0) {
                        return <span className="italic text-slate-400">[None]</span>;
                      }
                      return copyLines.map((line, cIdx) => <div key={cIdx}>{line}</div>);
                    })()}
                  </div>
                </div>
              )}
            </div>

            </div>

            {/* BEC Letter Contact Footer (pinned to bottom, full text width) */}
            <div
              className="letter-page-footer mt-auto print-avoid-break"
              style={{
                borderTop: `1px solid ${BEC_LETTER_FOOTER.borderColor}`,
                borderBottom: `1px solid ${BEC_LETTER_FOOTER.borderColor}`,
                padding: '4px 0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                color: '#000000',
                textDecoration: 'none',
                fontFamily: LETTER_FONT_FAMILY,
                fontSize: `${LETTER_FONT_PT}pt`,
                fontWeight: 'normal',
                whiteSpace: 'nowrap',
                WebkitPrintColorAdjust: 'exact',
                printColorAdjust: 'exact',
              }}
              spellCheck={false}
            >
              <span style={{ color: '#000000', textDecoration: 'none' }}>Tel: {BEC_LETTER_FOOTER.tel}</span>
              <span style={{ color: '#000000', textDecoration: 'none' }}>Fax: {BEC_LETTER_FOOTER.fax}</span>
              <span style={{ color: '#000000', textDecoration: 'none' }}>e-Mail: {BEC_LETTER_FOOTER.email}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default BecLetterPage;
