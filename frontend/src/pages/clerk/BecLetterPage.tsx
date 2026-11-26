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

export interface BodyParagraph {
  id: string;
  text: string;
  bold?: boolean;
  underline?: boolean;
  type: 'text' | 'membersBlock';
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
  member1Name: string;
  member1Designation: string;
  member2Name: string;
  member2Designation: string;
  member3Name: string;
  member3Designation: string;
  paperNoticeDate: string | null;
  paperNoticeDateFormatted: string;
  closingTime: string;
  bidClosingDate: string | null;
  bidClosingDateFormatted: string;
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
  { label: 'Report Due Date (dd.mm.yyyy)', code: '{reportDueDate}' },
  { label: 'Chairman Name', code: '{chairmanName}' },
  { label: 'Chairman Designation', code: '{chairmanDesignation}' },
  { label: 'Unit / Division', code: '{unitName}' }
];

export function BecLetterPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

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

  const textareaRefs = useRef<{ [key: string]: HTMLTextAreaElement | null }>({});

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  // Debounce formData -> previewData by 300ms
  useEffect(() => {
    if (!formData) return;
    const timer = setTimeout(() => {
      setPreviewData(formData);
    }, 300);
    return () => clearTimeout(timer);
  }, [formData]);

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

  // Format Helper: date to "September 30, 2026"
  const formatLongDate = (dateVal: string): string => {
    if (!dateVal) return '';
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return dateVal;
    return d.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  // Format Helper: date to "dd.mm.yyyy"
  const formatDotDate = (dateVal: string | null): string => {
    if (!dateVal) return '';
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return '';
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}.${month}.${year}`;
  };

  const getWeekday = (dateVal: string | null): string => {
    if (!dateVal) return '';
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-US', { weekday: 'long' });
  };

  // Helper to replace placeholders for live preview cleanly without dangling text like "on ."
  const replacePreviewPlaceholders = (text: string, data: BecLetterData): string => {
    if (!text) return '';
    const paperDate = data.paperNoticeDateFormatted || formatDotDate(data.paperNoticeDate) || '';
    const closingDate = data.bidClosingDateFormatted || formatDotDate(data.bidClosingDate) || '';
    const closingTime = data.closingTime ? String(data.closingTime).trim() : '10.00 a.m.';
    const closingDay = data.closingWeekday || getWeekday(data.bidClosingDate) || '';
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

    res = res
      .replace(/\{tenderNumber\}/g, data.tenderNumber || '')
      .replace(/\{tenderDescription\}/g, data.tenderDescription || '')
      .replace(/\{bidClosingDate\}/g, closingDate)
      .replace(/\{closingTime\}/g, closingTime)
      .replace(/\{closingDay\}/g, closingDay)
      .replace(/\{paperNoticeDate\}/g, paperDate)
      .replace(/\{reportDueDate\}/g, reportDueDate)
      .replace(/\{chairmanName\}/g, data.chairmanName || '')
      .replace(/\{chairmanDesignation\}/g, data.chairmanDesignation || '')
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
      if (field === 'reportDueDate') {
        updated.reportDueDateFormatted = formatDotDate(value);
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

  // Save Details
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData || !id) return;

    if (!formData.chairmanName.trim()) {
      showToast('BEC Chairman name is required.', 'error');
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        letterDate: formData.letterDate,
        referenceNo: formData.referenceNo,
        subjectLine1: formData.subjectLine1,
        subjectLine2: formData.subjectLine2,
        copyToText: formData.copyToText,
        showMembersBlock: formData.showMembersBlock,
        bodyParagraphs: formData.bodyParagraphs,
        chairmanName: formData.chairmanName,
        chairmanDesignation: formData.chairmanDesignation,
        member1Name: formData.member1Name,
        member1Designation: formData.member1Designation,
        member2Name: formData.member2Name,
        member2Designation: formData.member2Designation,
        member3Name: formData.member3Name,
        member3Designation: formData.member3Designation,
        paperNoticeDate: formData.paperNoticeDate,
        closingTime: formData.closingTime,
        reportDueDate: formData.reportDueDate,
        signatoryName: formData.signatoryName,
        signatoryTitle: formData.signatoryTitle,
        signatoryOffice: formData.signatoryOffice,
        footerRef: formData.footerRef,
        officeAddress: formData.officeAddress
      };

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
        setFormData(resData.data);
        setPreviewData(resData.data);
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
      const res = await apiFetch(`/api/tenders/${id}/bec-letter/download?format=${format}`);
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.message || `Download failed (HTTP ${res.status})`);
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const sanitizedNum = (formData?.tenderNumber || 'Tender').replace(/[\/\\:]/g, '-');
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
        <div id="bec-letter-form-col" className="lg:col-span-6 bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-6 print-hide">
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

          <form onSubmit={handleSave} className="space-y-4 text-sm">
            {/* Tender Info (Read-only from tender) */}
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

                          <div className="flex items-center gap-1">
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
                          </div>

                          <div className="flex items-center gap-1">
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
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* ── 2. BEC COMMITTEE ── */}
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">BEC Committee</h3>

              {/* Chairman */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Chairman Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.chairmanName}
                    onChange={e => handleChange('chairmanName', e.target.value)}
                    placeholder="e.g. Eng. H.M.D.B. Herath"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md text-xs focus:ring-2 focus:ring-[#8B0A2B] focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Chairman Designation
                  </label>
                  <input
                    type="text"
                    value={formData.chairmanDesignation}
                    onChange={e => handleChange('chairmanDesignation', e.target.value)}
                    placeholder="e.g. Chief Engineer (Commercial)"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md text-xs focus:ring-2 focus:ring-[#8B0A2B] focus:outline-none"
                  />
                  {formData.chairmanName && !formData.chairmanDesignation && (
                    <span className="text-[11px] text-amber-600 flex items-center gap-1 mt-1 font-medium">
                      <AlertTriangle className="w-3 h-3 shrink-0" />
                      Chairman designation missing in staff record. Please enter above.
                    </span>
                  )}
                </div>
              </div>

              {/* Member 1 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Member 1 Name</label>
                  <input
                    type="text"
                    value={formData.member1Name}
                    onChange={e => handleChange('member1Name', e.target.value)}
                    placeholder="Member 1 name"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md text-xs focus:ring-2 focus:ring-[#8B0A2B] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Member 1 Designation</label>
                  <input
                    type="text"
                    value={formData.member1Designation}
                    onChange={e => handleChange('member1Designation', e.target.value)}
                    placeholder="Member 1 designation"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md text-xs focus:ring-2 focus:ring-[#8B0A2B] focus:outline-none"
                  />
                  {formData.member1Name && !formData.member1Designation && (
                    <span className="text-[11px] text-amber-600 flex items-center gap-1 mt-1 font-medium">
                      <AlertTriangle className="w-3 h-3 shrink-0" />
                      Member 1 designation missing in staff record.
                    </span>
                  )}
                </div>
              </div>

              {/* Member 2 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Member 2 Name</label>
                  <input
                    type="text"
                    value={formData.member2Name}
                    onChange={e => handleChange('member2Name', e.target.value)}
                    placeholder="Member 2 name"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md text-xs focus:ring-2 focus:ring-[#8B0A2B] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Member 2 Designation</label>
                  <input
                    type="text"
                    value={formData.member2Designation}
                    onChange={e => handleChange('member2Designation', e.target.value)}
                    placeholder="Member 2 designation"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md text-xs focus:ring-2 focus:ring-[#8B0A2B] focus:outline-none"
                  />
                  {formData.member2Name && !formData.member2Designation && (
                    <span className="text-[11px] text-amber-600 flex items-center gap-1 mt-1 font-medium">
                      <AlertTriangle className="w-3 h-3 shrink-0" />
                      Member 2 designation missing in staff record.
                    </span>
                  )}
                </div>
              </div>

              {/* Member 3 (Optional) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Member 3 Name <span className="text-slate-400 font-normal">(optional)</span>
                  </label>
                  <input
                    type="text"
                    value={formData.member3Name}
                    onChange={e => handleChange('member3Name', e.target.value)}
                    placeholder="Leave empty if none"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md text-xs focus:ring-2 focus:ring-[#8B0A2B] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Member 3 Designation <span className="text-slate-400 font-normal">(optional)</span>
                  </label>
                  <input
                    type="text"
                    value={formData.member3Designation}
                    onChange={e => handleChange('member3Designation', e.target.value)}
                    placeholder="Member 3 designation"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md text-xs focus:ring-2 focus:ring-[#8B0A2B] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* ── 3. NOTICE & TIMING ── */}
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">Notice & Timing</h3>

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
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Bid Closing Time
                  </label>
                  <input
                    type="text"
                    value={formData.closingTime}
                    onChange={e => handleChange('closingTime', e.target.value)}
                    placeholder="10.00 a.m."
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-[#8B0A2B] focus:outline-none"
                  />
                </div>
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
            <span className="text-xs text-white/80 italic">
              Serif (Times New Roman)
            </span>
          </div>

          {/* Letter Sheet */}
          <div
            id="bec-letter-print-area"
            className="bg-white rounded-xl shadow-xl border border-slate-200 text-slate-900 mx-auto transition-all flex flex-col justify-between"
            style={{
              width: '210mm',
              minHeight: '297mm',
              height: '297mm',
              paddingTop: '20mm',
              paddingBottom: '12.5mm',
              paddingLeft: '25mm',
              paddingRight: '22mm',
              boxSizing: 'border-box',
              position: 'relative',
              overflow: 'hidden',
              fontFamily: '"Times New Roman", Times, Georgia, serif',
              fontSize: '12pt',
              lineHeight: 1.35
            }}
          >
            {/* Top / Main Letter Content Container */}
            <div className="flex-1 bec-content-flow">
              {/* Top Block, Left: Office Address */}
              <div className="mb-6 space-y-0.5 text-[14px]">
                {(activePreview.officeAddress || []).map((line, idx) => (
                  <div key={idx}>{line}</div>
                ))}
              </div>

            {/* Date */}
            <div className="mb-4 text-[14px]">
              Date: {activePreview.letterDateLong || formatLongDate(activePreview.letterDate)}
            </div>

            {/* My No: */}
            <div className="mb-4 text-[14px]">
              My No: {activePreview.referenceNo || 'Director(WPSII)/CE(COM)/BEC/02'}
            </div>

            {/* Chairman Block */}
            <div className="mb-6 space-y-0.5 text-[14px]">
              <div>{activePreview.chairmanName || ''}</div>
              {activePreview.chairmanDesignation && activePreview.chairmanDesignation.trim() ? (
                <div>{activePreview.chairmanDesignation.trim()}</div>
              ) : null}
            </div>

            {/* Subject Block (Bold) */}
            <div className="mb-3 font-bold text-[15px]">
              <div>{activePreview.subjectLine1 || 'Appointment of Bid Evaluation Committee'}</div>
              <div>{activePreview.subjectLine2 || (activePreview.tenderDescription ? `Tender for ${activePreview.tenderDescription}` : '')}</div>
              <div>Tender No. {activePreview.tenderNumber || ''}</div>
            </div>

            {/* Horizontal rule under subject */}
            <hr className="border-t border-black my-3" />

            {/* Dynamic Body Paragraphs Rendering */}
            <div className="space-y-3 mb-4">
              {(activePreview.bodyParagraphs || DEFAULT_PARAGRAPHS).map((p, idx) => {
                if (p.type === 'membersBlock') {
                  if (activePreview.showMembersBlock === false) return null;
                  return (
                    <div key={p.id || idx} className="my-1.5">
                      <div className="space-y-1 pl-8">
                        {activePreview.member1Name && (
                          <div className="flex">
                            <span className="inline-block w-64">{activePreview.member1Designation || ''}</span>
                            <span>{activePreview.member1Designation ? `- ${activePreview.member1Name}` : activePreview.member1Name}</span>
                          </div>
                        )}
                        {activePreview.member2Name && (
                          <div className="flex">
                            <span className="inline-block w-64">{activePreview.member2Designation || ''}</span>
                            <span>{activePreview.member2Designation ? `- ${activePreview.member2Name}` : activePreview.member2Name}</span>
                          </div>
                        )}
                        {activePreview.member3Name && (
                          <div className="flex">
                            <span className="inline-block w-64">{activePreview.member3Designation || ''}</span>
                            <span>{activePreview.member3Designation ? `- ${activePreview.member3Name}` : activePreview.member3Name}</span>
                          </div>
                        )}
                        {!activePreview.member1Name && !activePreview.member2Name && (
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
                  >
                    {renderedText}
                  </p>
                );
              })}
            </div>

            {/* Signatory Block */}
            <div className="mb-4 space-y-0.5 print-avoid-break bec-signatory-block">
              <div>{activePreview.signatoryName || 'Eng. K.A.K. Jayathilake'}</div>
              <div className="font-bold">{activePreview.signatoryTitle || 'Actg. Chief Engineer (Commercial & Admin)'}</div>
              <div className="font-bold">({activePreview.signatoryOffice || 'Distribution Division 02'})</div>
            </div>

            {/* Footer Reference */}
            <div className="mb-3 text-[13px] print-avoid-break">
              {activePreview.footerRef || 'Clk1/CE(Com)'}
            </div>

            {/* Copy To Block */}
            <div className="text-[13px] print-avoid-break bec-copy-to-block">
              {activePreview.copyToText && activePreview.copyToText.trim() ? (
                <div className="whitespace-pre-line">{activePreview.copyToText}</div>
              ) : (
                <div className="flex items-start">
                  <span className="w-24 shrink-0">Copy to :</span>
                  <div className="space-y-1">
                    {activePreview.member1Name && (
                      <div>
                        {activePreview.member1Name}
                        {activePreview.member1Designation && activePreview.member1Designation.trim()
                          ? ` – ${activePreview.member1Designation.trim()}`
                          : ''}
                      </div>
                    )}
                    {activePreview.member2Name && (
                      <div>
                        {activePreview.member2Name}
                        {activePreview.member2Designation && activePreview.member2Designation.trim()
                          ? ` – ${activePreview.member2Designation.trim()}`
                          : ''}
                      </div>
                    )}
                    {activePreview.member3Name && (
                      <div>
                        {activePreview.member3Name}
                        {activePreview.member3Designation && activePreview.member3Designation.trim()
                          ? ` – ${activePreview.member3Designation.trim()}`
                          : ''}
                      </div>
                    )}
                    {!activePreview.member1Name && !activePreview.member2Name && (
                      <span className="italic text-slate-400">[None]</span>
                    )}
                  </div>
                </div>
              )}
            </div>

            </div>

            {/* EDL Official Office / Company Footer */}
            <div className="letter-page-footer mt-auto pt-2 border-t border-slate-400 text-center font-serif text-[11px] leading-tight text-slate-700 print-avoid-break">
              <div className="font-bold text-[12px] text-slate-900 leading-snug">
                Office of the Director (Western Province South II)
              </div>
              <div className="font-semibold text-slate-800 leading-snug">
                Electricity Distribution Lanka (Private) Limited
              </div>
              <div className="leading-snug">
                01<sup>st</sup> Floor, No.644, Sri Jayawardhanapura Mawatha, Ethulkotte, Sri Lanka
              </div>
              <div className="leading-snug">
                Tele: +94 11 288 0600 / Fax: +94 11 288 0694 &nbsp;|&nbsp; Website: www.edl.lk
              </div>
              <div className="leading-snug">
                Company registration number: PV00338637
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default BecLetterPage;
