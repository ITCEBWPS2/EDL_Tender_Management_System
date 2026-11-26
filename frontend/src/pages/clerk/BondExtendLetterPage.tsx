import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  FileText,
  Printer,
  Download,
  Save,
  ArrowLeft,
  AlertTriangle,
  Plus,
  Trash2,
  Calendar,
  Building,
  User,
  Shield,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  ArrowUp,
  ArrowDown,
  Bold,
  Underline,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { DatePicker } from '../../components/ui/DatePicker';
import { apiFetch } from '../../utils/api';
import EDL_LOGO from '../../assets/edl-logo.png';

// Configuration flag: Set to false to remove EDL logo from letter preview & print
const SHOW_LETTER_LOGO = false;

export interface LetterParagraph {
  id: string;
  text: string;
  bold?: boolean;
  underline?: boolean;
}

export interface BodyTemplate {
  salutation: string;
  showHeadingLines: boolean;
  paragraphs: LetterParagraph[];
  closing: string;
  valediction: string;
}

export interface CustomBodyOverride extends BodyTemplate {
  enabled: boolean;
}

export interface BondLetterItem {
  _id?: string;
  bidderId?: string;
  bidderName: string;
  bidderAddress: string;
  bondNumber: string;
  bidBondNumber?: string;
  amount: number | string;
  bankName: string;
  bankBranch: string;
  bankAddress: string;
  expiryDate: string; // YYYY-MM-DD
  extendUpToDate: string; // YYYY-MM-DD
  yourRef?: string;
  myRef?: string;
  letterDate?: string;
  copyToManagerTitle?: string;
  custom_body?: CustomBodyOverride;
}

export interface LetterData {
  tenderId: string;
  bondType?: 'bid' | 'performance';
  tenderNumber: string;
  signatoryName: string;
  signatoryTitle: string;
  signatoryDivision: string;
  bodyTemplate?: BodyTemplate;
  letters: BondLetterItem[];
}

export interface BondExtendLetterPageProps {
  bondType: 'bid' | 'performance';
}

const DEFAULT_TEMPLATES: Record<'bid' | 'performance', BodyTemplate> = {
  bid: {
    salutation: 'Dear Sir / Madam,',
    showHeadingLines: true,
    paragraphs: [
      {
        id: 'p1',
        text: 'Hereby we notify that the above mentioned Bid Bond regarding the Tender No: {{tender_no}} which had been handed over to the Chief Executive Officer, Electricity Distribution Lanka (Private) Limited at above address, will expire on {{expiry_date}}',
        bold: false,
        underline: false
      },
      {
        id: 'p2',
        text: 'You are kindly requested to extend the above bid bond up to {{extend_date}} or a later date and submit at your earliest.',
        bold: false,
        underline: false
      }
    ],
    closing: 'Thanking You.',
    valediction: 'Yours faithfully'
  },
  performance: {
    salutation: 'Dear Sir / Madam,',
    showHeadingLines: true,
    paragraphs: [
      {
        id: 'p1',
        text: 'Hereby we notify that the above mentioned Performance Bond regarding the Tender No: {{tender_no}} which had been handed over to the Chief Executive Officer, Electricity Distribution Lanka (Private) Limited at above address, will expire on {{expiry_date}}.',
        bold: false,
        underline: false
      },
      {
        id: 'p2',
        text: 'You are kindly requested to extend the above Performance Bond up to {{extend_date}} or a later date and submit at your earliest.',
        bold: false,
        underline: false
      }
    ],
    closing: 'Thanking You.',
    valediction: 'Yours faithfully'
  }
};

const AVAILABLE_PLACEHOLDERS = [
  { label: 'Tender No', code: '{{tender_no}}' },
  { label: 'Bond No', code: '{{bond_no}}' },
  { label: 'Amount', code: '{{amount}}' },
  { label: 'Expiry Date (DD.MM.YYYY)', code: '{{expiry_date}}' },
  { label: 'Extension Date (DD.MM.YYYY)', code: '{{extend_date}}' },
  { label: 'Contractor / Bidder Name', code: '{{bidder_name}}' },
  { label: 'Bank Name', code: '{{bank_name}}' },
  { label: 'Letter Date (DD.MM.YYYY)', code: '{{letter_date}}' }
];

function formatDateDot(dateStr: string | null | undefined): string {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '';
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}.${month}.${year}`;
}

function formatDateLong(dateStr: string | null | undefined): string {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  });
}

function formatCurrency(val: any): string {
  if (val === null || val === undefined || isNaN(Number(val))) return '0.00';
  return Number(val).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

export function BondExtendLetterPage({ bondType }: BondExtendLetterPageProps) {
  const { tenderId } = useParams();
  const navigate = useNavigate();

  const isPerf = bondType === 'performance';
  const pageTitle = isPerf ? 'Performance Bond Extend Letters' : 'Bid Bond Extend Letters';
  const listRoute = isPerf ? '/clerk/clerk3/letters/performance-bond-extend' : '/clerk/clerk3/letters/bid-bond-extend';
  const endpointBase = isPerf ? `/api/tenders/${tenderId}/performance-bond-extend-letter` : `/api/tenders/${tenderId}/bid-bond-extend-letter`;
  const defaultTemplate = DEFAULT_TEMPLATES[bondType];

  const [data, setData] = useState<LetterData | null>(null);
  const [activeLetterIndex, setActiveLetterIndex] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isDownloading, setIsDownloading] = useState<'pdf' | 'docx' | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const [isBodyEditorExpanded, setIsBodyEditorExpanded] = useState<boolean>(true);
  const textareaRefs = useRef<{ [key: string]: HTMLTextAreaElement | null }>({});

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  const loadData = useCallback(async () => {
    if (!tenderId) return;
    setIsLoading(true);
    setFetchError(null);
    try {
      const res = await apiFetch(endpointBase);
      if (!res.ok) throw new Error(`Failed to load ${isPerf ? 'Performance' : 'Bid'} Bond letter details`);
      const resData: LetterData = await res.json();
      
      if (!resData.letters || resData.letters.length === 0) {
        resData.letters = [{
          bidderName: '',
          bidderAddress: '',
          bondNumber: '',
          amount: 0,
          bankName: '',
          bankBranch: '',
          bankAddress: '',
          expiryDate: '',
          extendUpToDate: '',
          yourRef: '',
          myRef: resData.tenderNumber || '',
          letterDate: new Date().toISOString().slice(0, 10),
          copyToManagerTitle: isPerf ? ': The Manager' : 'The Manager'
        }];
      } else {
        // Normalize bondNumber from legacy bidBondNumber
        resData.letters = resData.letters.map(l => ({
          ...l,
          bondNumber: l.bondNumber || l.bidBondNumber || ''
        }));
      }

      if (!resData.bodyTemplate || !resData.bodyTemplate.paragraphs) {
        resData.bodyTemplate = JSON.parse(JSON.stringify(defaultTemplate));
      }

      setData(resData);
    } catch (err: any) {
      setFetchError(err.message || 'Error loading tender letter details');
    } finally {
      setIsLoading(false);
    }
  }, [tenderId, endpointBase, isPerf, defaultTemplate]);

  useEffect(() => {
    loadData();
    const pageClass = isPerf ? 'perf-bond-extend-page' : 'bid-bond-extend-page';
    document.body.classList.add(pageClass);

    // Dynamically inject @page margin 0 specifically while on this letter page
    const styleEl = document.createElement('style');
    styleEl.id = 'bond-extend-print-page-style';
    styleEl.textContent = '@media print { @page { size: A4 portrait; margin: 0 !important; } }';
    document.head.appendChild(styleEl);

    // Dynamic document.title update during print
    let originalTitle = document.title;
    const handleBeforePrint = () => {
      originalTitle = document.title;
      const tenderNum = data?.tenderNumber ? ` - ${data.tenderNumber}` : '';
      const prefix = isPerf ? 'Performance Bond Extension' : 'Bid Bond Extension';
      document.title = `${prefix}${tenderNum}`;
    };
    const handleAfterPrint = () => {
      document.title = originalTitle;
    };

    window.addEventListener('beforeprint', handleBeforePrint);
    window.addEventListener('afterprint', handleAfterPrint);

    return () => {
      document.body.classList.remove(pageClass);
      const el = document.getElementById('bond-extend-print-page-style');
      if (el) el.remove();
      window.removeEventListener('beforeprint', handleBeforePrint);
      window.removeEventListener('afterprint', handleAfterPrint);
      document.title = originalTitle;
    };
  }, [loadData, isPerf, data?.tenderNumber]);

  const activeLetter = useMemo(() => {
    if (!data || !data.letters || data.letters.length === 0) return null;
    return data.letters[activeLetterIndex] || data.letters[0];
  }, [data, activeLetterIndex]);

  const isCustomForActive = useMemo(() => {
    return Boolean(activeLetter?.custom_body?.enabled);
  }, [activeLetter]);

  const activeBodyConfig: BodyTemplate = useMemo(() => {
    if (isCustomForActive && activeLetter?.custom_body) {
      return activeLetter.custom_body;
    }
    return data?.bodyTemplate || defaultTemplate;
  }, [isCustomForActive, activeLetter, data?.bodyTemplate, defaultTemplate]);

  const resolveTextForLetter = useCallback((rawText: string, letter: BondLetterItem) => {
    if (!rawText) return '';
    const tenderNo = data?.tenderNumber || letter.myRef || '';
    const bondNo = letter.bondNumber || letter.bidBondNumber || '—';
    const amt = formatCurrency(letter.amount);
    const expDate = formatDateDot(letter.expiryDate);
    const extDate = formatDateDot(letter.extendUpToDate);
    const letDate = formatDateDot(letter.letterDate || new Date().toISOString());
    const bName = letter.bidderName || '';
    const bkName = letter.bankName || '';

    return rawText
      .replace(/\{\{\s*tender_no\s*\}\}/gi, tenderNo)
      .replace(/\{\{\s*bond_no\s*\}\}/gi, bondNo)
      .replace(/\{\{\s*bid_bond_no\s*\}\}/gi, bondNo)
      .replace(/\{\{\s*amount\s*\}\}/gi, amt)
      .replace(/\{\{\s*expiry_date\s*\}\}/gi, expDate)
      .replace(/\{\{\s*extend_date\s*\}\}/gi, extDate)
      .replace(/\{\{\s*letter_date\s*\}\}/gi, letDate)
      .replace(/\{\{\s*bidder_name\s*\}\}/gi, bName)
      .replace(/\{\{\s*bank_name\s*\}\}/gi, bkName);
  }, [data?.tenderNumber]);

  // Validation Warnings
  const placeholderValidationWarnings = useMemo(() => {
    if (!data || !data.letters) return [];
    const warnings: string[] = [];

    data.letters.forEach((letter, lIdx) => {
      const bConfig = (letter.custom_body?.enabled ? letter.custom_body : data.bodyTemplate) || defaultTemplate;
      const combinedText = [
        bConfig.salutation,
        ...(bConfig.paragraphs || []).map(p => p.text),
        bConfig.closing,
        bConfig.valediction
      ].join(' ');

      const matches = combinedText.match(/\{\{([^{}]+)\}\}/g) || [];
      const validCodes = AVAILABLE_PLACEHOLDERS.map(p => p.code.toLowerCase());
      matches.forEach(m => {
        if (!validCodes.includes(m.toLowerCase()) && m.toLowerCase() !== '{{bid_bond_no}}') {
          warnings.push(`Letter #${lIdx + 1} (${letter.bidderName || 'Unnamed'}): Unknown placeholder "${m}" in body text.`);
        }
      });

      if ((combinedText.includes('{{bond_no}}') || combinedText.includes('{{bid_bond_no}}')) && !letter.bondNumber && !letter.bidBondNumber) {
        warnings.push(`Letter #${lIdx + 1} (${letter.bidderName || 'Unnamed'}): ${isPerf ? 'Performance Bond No' : 'Bid Bond No'} is empty.`);
      }
      if (combinedText.includes('{{expiry_date}}') && !letter.expiryDate) {
        warnings.push(`Letter #${lIdx + 1} (${letter.bidderName || 'Unnamed'}): Expiry Date is empty.`);
      }
      if (combinedText.includes('{{extend_date}}') && !letter.extendUpToDate) {
        warnings.push(`Letter #${lIdx + 1} (${letter.bidderName || 'Unnamed'}): Extension Date is empty.`);
      }
    });

    return warnings;
  }, [data, defaultTemplate, isPerf]);

  const validationErrors = useMemo(() => {
    if (!activeLetter) return [];
    const errs: string[] = [];
    if (!activeLetter.bidderName.trim()) errs.push(`${isPerf ? 'Contractor Name' : 'Bidder Name'} is required.`);
    if (!activeLetter.bondNumber.trim() && !activeLetter.bidBondNumber?.trim()) {
      errs.push(`${isPerf ? 'Performance Bond Number' : 'Bid Bond Number'} is required.`);
    }
    if (!activeLetter.expiryDate) errs.push('Expiry Date is required.');
    if (!activeLetter.extendUpToDate) errs.push('Extension Date is required.');
    return errs;
  }, [activeLetter, isPerf]);

  const hasBlockingIssues = placeholderValidationWarnings.length > 0 || (activeLetter && !activeLetter.bidderName.trim());

  const handleUpdateActiveLetter = (field: keyof BondLetterItem, value: any) => {
    if (!data) return;
    const updated = [...data.letters];
    updated[activeLetterIndex] = {
      ...updated[activeLetterIndex],
      [field]: value
    };
    if (field === 'bondNumber') {
      updated[activeLetterIndex].bidBondNumber = value;
    }
    setData({ ...data, letters: updated });
  };

  const handleAddLetter = () => {
    if (!data) return;
    const newLetter: BondLetterItem = {
      bidderName: '',
      bidderAddress: '',
      bondNumber: '',
      bidBondNumber: '',
      amount: 0,
      bankName: '',
      bankBranch: '',
      bankAddress: '',
      expiryDate: '',
      extendUpToDate: '',
      yourRef: '',
      myRef: data.tenderNumber,
      letterDate: new Date().toISOString().slice(0, 10),
      copyToManagerTitle: isPerf ? ': The Manager' : 'The Manager'
    };
    const updated = [...data.letters, newLetter];
    setData({ ...data, letters: updated });
    setActiveLetterIndex(updated.length - 1);
  };

  const handleRemoveLetter = (index: number) => {
    if (!data || data.letters.length <= 1) {
      showToast('At least one letter item must be retained.', 'error');
      return;
    }
    const target = data.letters[index];
    if (target.bidderName.trim() || target.bondNumber.trim()) {
      const ok = window.confirm(`Remove letter for "${target.bidderName || `Letter #${index + 1}`}"?`);
      if (!ok) return;
    }
    const updated = data.letters.filter((_, i) => i !== index);
    setData({ ...data, letters: updated });
    setActiveLetterIndex(Math.max(0, index - 1));
  };

  const updateActiveBodyConfig = (updater: (prev: BodyTemplate) => BodyTemplate) => {
    if (!data) return;
    if (isCustomForActive && activeLetter) {
      const current = activeLetter.custom_body || { ...data.bodyTemplate || defaultTemplate, enabled: true };
      const next = updater(current);
      handleUpdateActiveLetter('custom_body', { ...next, enabled: true });
    } else {
      const current = data.bodyTemplate || defaultTemplate;
      const next = updater(current);
      setData({ ...data, bodyTemplate: next });
    }
  };

  const handleToggleCustomBody = (enabled: boolean) => {
    if (!activeLetter || !data) return;
    if (enabled) {
      const initialCustom: CustomBodyOverride = {
        ...(data.bodyTemplate ? JSON.parse(JSON.stringify(data.bodyTemplate)) : JSON.parse(JSON.stringify(defaultTemplate))),
        enabled: true
      };
      handleUpdateActiveLetter('custom_body', initialCustom);
      showToast(`Custom body enabled for Letter #${activeLetterIndex + 1}`);
    } else {
      if (window.confirm('Discard custom body edits for this letter and revert to the shared template?')) {
        handleUpdateActiveLetter('custom_body', { ...activeBodyConfig, enabled: false });
        showToast(`Reverted Letter #${activeLetterIndex + 1} to shared template`);
      }
    }
  };

  const handleResetBodyToDefault = () => {
    if (window.confirm('Reset letter body to standard text? Any customizations will be replaced.')) {
      updateActiveBodyConfig(() => JSON.parse(JSON.stringify(defaultTemplate)));
      showToast('Letter body reset to default.');
    }
  };

  const handleAddParagraph = () => {
    updateActiveBodyConfig(prev => {
      const newP: LetterParagraph = {
        id: `p_${Date.now()}`,
        text: '',
        bold: false,
        underline: false
      };
      return {
        ...prev,
        paragraphs: [...(prev.paragraphs || []), newP]
      };
    });
  };

  const handleDeleteParagraph = (pIndex: number) => {
    updateActiveBodyConfig(prev => {
      const updated = prev.paragraphs.filter((_, i) => i !== pIndex);
      return { ...prev, paragraphs: updated };
    });
  };

  const handleMoveParagraph = (index: number, direction: 'up' | 'down') => {
    updateActiveBodyConfig(prev => {
      const targetIndex = direction === 'up' ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= prev.paragraphs.length) return prev;
      const nextList = [...prev.paragraphs];
      const temp = nextList[index];
      nextList[index] = nextList[targetIndex];
      nextList[targetIndex] = temp;
      return { ...prev, paragraphs: nextList };
    });
  };

  const handleParagraphChange = (pIndex: number, field: keyof LetterParagraph, value: any) => {
    updateActiveBodyConfig(prev => {
      const updated = [...prev.paragraphs];
      updated[pIndex] = { ...updated[pIndex], [field]: value };
      return { ...prev, paragraphs: updated };
    });
  };

  const handleInsertPlaceholder = (pIndex: number, placeholderCode: string) => {
    const p = activeBodyConfig.paragraphs[pIndex];
    if (!p) return;
    const textarea = textareaRefs.current[p.id];
    if (textarea) {
      const start = textarea.selectionStart || 0;
      const end = textarea.selectionEnd || 0;
      const currentText = p.text || '';
      const newText = currentText.substring(0, start) + placeholderCode + currentText.substring(end);
      handleParagraphChange(pIndex, 'text', newText);
      setTimeout(() => {
        textarea.focus();
        textarea.setSelectionRange(start + placeholderCode.length, start + placeholderCode.length);
      }, 0);
    } else {
      handleParagraphChange(pIndex, 'text', (p.text || '') + placeholderCode);
    }
  };

  const handleSave = async () => {
    if (!data || !tenderId) return;
    setIsSaving(true);
    try {
      const res = await apiFetch(endpointBase, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          signatoryName: data.signatoryName,
          signatoryTitle: data.signatoryTitle,
          signatoryDivision: data.signatoryDivision,
          bodyTemplate: data.bodyTemplate,
          letters: data.letters
        })
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.message || 'Failed to save letters');
      }

      showToast(`All ${isPerf ? 'Performance' : 'Bid'} Bond letters saved successfully!`);
    } catch (err: any) {
      showToast(err.message || 'Error saving letters', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handlePrint = () => {
    if (hasBlockingIssues) {
      showToast('Please resolve all validation warnings before printing.', 'error');
      return;
    }
    window.print();
  };

  const handleDownload = async (format: 'pdf' | 'docx') => {
    if (hasBlockingIssues) {
      showToast(`Cannot download ${format.toUpperCase()}: Please resolve validation warnings first.`, 'error');
      return;
    }
    setIsDownloading(format);
    try {
      await apiFetch(endpointBase, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          signatoryName: data?.signatoryName,
          signatoryTitle: data?.signatoryTitle,
          signatoryDivision: data?.signatoryDivision,
          bodyTemplate: data?.bodyTemplate,
          letters: data?.letters
        })
      });

      const res = await apiFetch(
        `${endpointBase}/download?format=${format}&letterIndex=${activeLetterIndex}`
      );
      if (!res.ok) throw new Error(`Failed to download ${format.toUpperCase()}`);

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      const safeTender = (data?.tenderNumber || 'Tender').replace(/[^a-zA-Z0-9_-]/g, '-');
      const prefix = isPerf ? 'Performance_Bond_Extend' : 'Bid_Bond_Extend';
      a.href = url;
      a.download = `${prefix}_${safeTender}.${format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      showToast(`${format.toUpperCase()} downloaded successfully!`);
    } catch (err: any) {
      showToast(err.message || `Download ${format.toUpperCase()} failed`, 'error');
    } finally {
      setIsDownloading(null);
    }
  };

  if (isLoading) {
    return (
      <div className="p-8 max-w-7xl mx-auto space-y-6 animate-pulse">
        <div className="h-8 bg-slate-200 rounded w-64" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 h-[600px] bg-white rounded-xl border border-slate-200" />
          <div className="lg:col-span-7 h-[600px] bg-white rounded-xl border border-slate-200" />
        </div>
      </div>
    );
  }

  if (fetchError || !data) {
    return (
      <div className="p-8 max-w-2xl mx-auto my-12 bg-white rounded-xl shadow-sm border border-slate-200 text-center space-y-4">
        <div className="w-12 h-12 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto">
          <AlertCircle className="w-6 h-6" />
        </div>
        <h2 className="text-xl font-bold text-slate-800">Unable to load {pageTitle}</h2>
        <p className="text-slate-600 text-sm">{fetchError || 'Tender details could not be found.'}</p>
        <div className="flex justify-center gap-3 pt-2">
          <Button variant="secondary" onClick={() => navigate(listRoute)}>
            Back to Letters List
          </Button>
          <Button onClick={loadData}>Retry</Button>
        </div>
      </div>
    );
  }

  const bondNumberValue = activeLetter?.bondNumber || activeLetter?.bidBondNumber || '';

  return (
    <div className="p-4 sm:p-6 max-w-[1600px] mx-auto space-y-4">
      {/* Toast Feedback */}
      {toast && (
        <div
          className={`fixed bottom-4 right-4 z-50 flex items-center gap-2 px-4 py-2.5 rounded-lg shadow-lg text-sm font-medium transition-all ${
            toast.type === 'error' ? 'bg-red-600 text-white' : 'bg-emerald-600 text-white'
          }`}
        >
          {toast.type === 'error' ? <AlertCircle className="w-4 h-4 shrink-0" /> : <CheckCircle2 className="w-4 h-4 shrink-0" />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Top Header & Actions Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4 print:hidden">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(listRoute)}
            className="p-2 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition"
            title="Back to Letters List"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <FileText className="w-5 h-5 text-[#8B0A2B]" />
              <span>{pageTitle}</span>
              <span className="text-xs px-2.5 py-0.5 rounded-full font-mono bg-[#8B0A2B]/10 text-[#8B0A2B]">
                {data.tenderNumber}
              </span>
            </h1>
            <p className="text-xs text-slate-500">
              Draft, customize, preview, print and download official {isPerf ? 'Performance' : 'Bid'} Bond extension request letters
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleSave}
            disabled={isSaving}
            className="bg-white border-slate-300 text-slate-700 hover:bg-slate-50 flex items-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5 text-[#8B0A2B]" />
            <span>{isSaving ? 'Saving...' : 'Save Letters'}</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handlePrint}
            disabled={hasBlockingIssues}
            className="bg-white border-slate-300 text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 disabled:opacity-50"
            title={hasBlockingIssues ? 'Resolve warnings before printing' : 'Print letter(s)'}
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => handleDownload('docx')}
            disabled={isDownloading !== null || hasBlockingIssues}
            className="bg-white border-slate-300 text-blue-700 hover:bg-blue-50 flex items-center gap-1.5 disabled:opacity-50"
            title={hasBlockingIssues ? 'Resolve warnings before downloading' : 'Download Word (.docx)'}
          >
            <Download className="w-3.5 h-3.5 text-blue-600" />
            <span>{isDownloading === 'docx' ? 'Generating...' : 'Word (.docx)'}</span>
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={() => handleDownload('pdf')}
            disabled={isDownloading !== null || hasBlockingIssues}
            className="bg-[#8B0A2B] hover:bg-[#6b0720] text-white flex items-center gap-1.5 disabled:opacity-50"
            title={hasBlockingIssues ? 'Resolve warnings before downloading' : 'Download PDF'}
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isDownloading === 'pdf' ? 'Generating...' : 'Download PDF'}</span>
          </Button>
        </div>
      </div>

      {/* Validation Warnings Banner */}
      {placeholderValidationWarnings.length > 0 && (
        <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 space-y-1 print:hidden">
          <div className="flex items-center gap-1.5 font-bold">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>Placeholder or Data Validation Issues (Downloads &amp; Print Blocked Until Fixed)</span>
          </div>
          <ul className="list-disc list-inside space-y-0.5 pl-2 text-[11px] text-amber-900">
            {placeholderValidationWarnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {/* 2-Column Responsive Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Editor Form */}
        <div className="lg:col-span-5 bg-white rounded-xl shadow-sm border border-slate-200 p-5 space-y-5 print:hidden">
          {/* Letter Tabs */}
          <div className="border-b border-slate-200 pb-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Letters ({data.letters.length})
              </span>
              <button
                type="button"
                onClick={handleAddLetter}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#8B0A2B] hover:underline"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Letter</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {data.letters.map((letter, idx) => {
                const isActive = idx === activeLetterIndex;
                const isCustom = Boolean(letter.custom_body?.enabled);
                return (
                  <div
                    key={idx}
                    className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium border transition shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-[#8B0A2B] text-white border-[#8B0A2B]'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                    onClick={() => setActiveLetterIndex(idx)}
                  >
                    <span>{letter.bidderName ? letter.bidderName.slice(0, 16) : `Letter #${idx + 1}`}</span>
                    {isCustom && (
                      <span className={`text-[9px] px-1 py-0.2 rounded font-bold ${
                        isActive ? 'bg-amber-400 text-amber-950' : 'bg-amber-100 text-amber-800'
                      }`} title="Custom body override active">
                        Edited
                      </span>
                    )}
                    {data.letters.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemoveLetter(idx);
                        }}
                        className={`p-0.5 rounded hover:bg-red-100 hover:text-red-600 transition ${
                          isActive ? 'text-white/80 hover:text-red-600' : 'text-slate-400'
                        }`}
                        title="Remove letter"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {activeLetter && (
            <div className="space-y-4 text-xs">
              {validationErrors.length > 0 && (
                <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-amber-800 space-y-1">
                  <span className="font-semibold flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                    Required Fields Incomplete
                  </span>
                  <ul className="list-disc list-inside text-[11px] space-y-0.5 pl-1">
                    {validationErrors.map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* References & Date */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <Input
                  label="Your Ref"
                  placeholder="Optional"
                  value={activeLetter.yourRef || ''}
                  onChange={(e) => handleUpdateActiveLetter('yourRef', e.target.value)}
                />
                <Input
                  label="My Ref (Tender No)"
                  value={activeLetter.myRef || data.tenderNumber}
                  onChange={(e) => handleUpdateActiveLetter('myRef', e.target.value)}
                />
                <DatePicker
                  label="Letter Date"
                  value={activeLetter.letterDate ? String(activeLetter.letterDate).slice(0, 10) : ''}
                  onChange={(e) => handleUpdateActiveLetter('letterDate', e.target.value)}
                  required
                />
              </div>

              {/* Addressee (Contractor / Supplier / Bidder) */}
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-slate-500" />
                  <span>{isPerf ? 'Contractor / Supplier Addressee' : 'Bidder Addressee'}</span>
                </h4>
                <Input
                  label={`${isPerf ? 'Contractor' : 'Bidder'} Name *`}
                  placeholder={isPerf ? 'e.g. Tharindi Constructions' : 'e.g. Apex Engineering (Pvt) Ltd'}
                  value={activeLetter.bidderName}
                  onChange={(e) => handleUpdateActiveLetter('bidderName', e.target.value)}
                  required
                />
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Address Lines
                  </label>
                  <textarea
                    rows={2}
                    placeholder="No. 500/10/A, Ruwanpura,&#10;Aggona, Angoda."
                    value={activeLetter.bidderAddress}
                    onChange={(e) => handleUpdateActiveLetter('bidderAddress', e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] focus:border-[#8B0A2B]"
                  />
                </div>
              </div>

              {/* SECTION: EDITABLE LETTER BODY */}
              <div className="space-y-3 pt-2 border-t border-slate-200">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setIsBodyEditorExpanded(!isBodyEditorExpanded)}
                    className="flex items-center gap-1.5 text-left group"
                  >
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-800 group-hover:text-slate-900">
                      Letter Body &amp; Paragraphs
                    </span>
                    {isBodyEditorExpanded ? (
                      <ChevronUp className="w-3.5 h-3.5 text-slate-500" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
                    )}
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleResetBodyToDefault}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 px-2 py-1 rounded transition-colors"
                      title="Reset letter body to standard text"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset to default</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleAddParagraph}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-white bg-[#8B0A2B] hover:bg-[#6b0720] px-2 py-1 rounded shadow-sm transition-colors"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add Paragraph</span>
                    </button>
                  </div>
                </div>

                {/* Per-letter Customization Toggle */}
                <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between">
                  <div>
                    <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-800">
                      <input
                        type="checkbox"
                        checked={isCustomForActive}
                        onChange={(e) => handleToggleCustomBody(e.target.checked)}
                        className="rounded border-slate-300 text-[#8B0A2B] focus:ring-[#8B0A2B]"
                      />
                      <span>Customize body for this letter only</span>
                    </label>
                    <p className="text-[10px] text-slate-500 pl-5">
                      {isCustomForActive
                        ? 'Edits below apply ONLY to this letter.'
                        : 'Edits below apply to ALL letters of this tender.'}
                    </p>
                  </div>
                  {isCustomForActive && (
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                      Overridden
                    </span>
                  )}
                </div>

                {isBodyEditorExpanded && (
                  <div className="space-y-3 pt-1">
                    <Input
                      label="Salutation"
                      value={activeBodyConfig.salutation || ''}
                      onChange={(e) => updateActiveBodyConfig(prev => ({ ...prev, salutation: e.target.value }))}
                      placeholder="e.g. Dear Sir / Madam,"
                    />

                    <div className="p-2 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between">
                      <div>
                        <span className="font-semibold text-slate-800 text-xs block">
                          Bold Heading Lines
                        </span>
                        <span className="text-[10px] text-slate-500">
                          {isPerf
                            ? '"Extension of Performance Bond - Tender No . ..." & "Performance Bond No: ..."'
                            : '"Tender No . ..." & "Bid Bond No: ..."'}
                        </span>
                      </div>
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={activeBodyConfig.showHeadingLines !== false}
                          onChange={(e) => updateActiveBodyConfig(prev => ({ ...prev, showHeadingLines: e.target.checked }))}
                          className="rounded border-slate-300 text-[#8B0A2B] focus:ring-[#8B0A2B]"
                        />
                        <span className="text-xs font-medium text-slate-700">Show</span>
                      </label>
                    </div>

                    <div className="space-y-3">
                      {(activeBodyConfig.paragraphs || []).map((p, pIdx) => {
                        const isFirst = pIdx === 0;
                        const isLast = pIdx === (activeBodyConfig.paragraphs.length - 1);

                        return (
                          <div
                            key={p.id || pIdx}
                            className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2 focus-within:border-slate-400 transition"
                          >
                            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-1.5">
                              <div className="flex items-center gap-2">
                                <span className="w-5 h-5 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center font-bold text-[10px]">
                                  {pIdx + 1}
                                </span>
                                <span className="text-[11px] font-semibold text-slate-600">Paragraph</span>

                                <button
                                  type="button"
                                  onClick={() => handleParagraphChange(pIdx, 'bold', !p.bold)}
                                  className={`p-1 rounded text-xs transition ${
                                    p.bold ? 'bg-[#8B0A2B] text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                                  }`}
                                  title="Toggle Bold"
                                >
                                  <Bold className="w-3 h-3" />
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleParagraphChange(pIdx, 'underline', !p.underline)}
                                  className={`p-1 rounded text-xs transition ${
                                    p.underline ? 'bg-[#8B0A2B] text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                                  }`}
                                  title="Toggle Underline"
                                >
                                  <Underline className="w-3 h-3" />
                                </button>

                                <select
                                  defaultValue=""
                                  onChange={(e) => {
                                    if (e.target.value) {
                                      handleInsertPlaceholder(pIdx, e.target.value);
                                      e.target.value = '';
                                    }
                                  }}
                                  className="text-[11px] px-1.5 py-0.5 rounded border border-slate-200 bg-white text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#8B0A2B]"
                                >
                                  <option value="" disabled>+ Insert placeholder...</option>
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
                                  onClick={() => handleMoveParagraph(pIdx, 'up')}
                                  className="p-1 text-slate-500 hover:text-slate-800 disabled:opacity-30"
                                  title="Move Up"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={isLast}
                                  onClick={() => handleMoveParagraph(pIdx, 'down')}
                                  className="p-1 text-slate-500 hover:text-slate-800 disabled:opacity-30"
                                  title="Move Down"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteParagraph(pIdx)}
                                  className="p-1 text-red-500 hover:text-red-700"
                                  title="Delete Paragraph"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            <textarea
                              ref={el => textareaRefs.current[p.id] = el}
                              rows={3}
                              value={p.text}
                              onChange={(e) => handleParagraphChange(pIdx, 'text', e.target.value)}
                              placeholder="Enter paragraph text..."
                              className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-[#8B0A2B]"
                            />
                          </div>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      <Input
                        label="Closing Line"
                        value={activeBodyConfig.closing || ''}
                        onChange={(e) => updateActiveBodyConfig(prev => ({ ...prev, closing: e.target.value }))}
                        placeholder="Thanking You."
                      />
                      <Input
                        label="Valediction"
                        value={activeBodyConfig.valediction || ''}
                        onChange={(e) => updateActiveBodyConfig(prev => ({ ...prev, valediction: e.target.value }))}
                        placeholder="Yours faithfully"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Bond Specifics */}
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-slate-500" />
                  <span>{isPerf ? 'Performance Bond Specifics' : 'Bid Bond Specifics'}</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <Input
                    label={`${isPerf ? 'Performance Bond' : 'Bid Bond'} Number *`}
                    placeholder="e.g. 076720250005"
                    value={bondNumberValue}
                    onChange={(e) => handleUpdateActiveLetter('bondNumber', e.target.value)}
                    required
                  />
                  <Input
                    label="Amount (Rs.) *"
                    placeholder="e.g. 150000"
                    type="number"
                    value={activeLetter.amount}
                    onChange={(e) => handleUpdateActiveLetter('amount', e.target.value)}
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <DatePicker
                    label="Current Expiry Date *"
                    value={activeLetter.expiryDate ? String(activeLetter.expiryDate).slice(0, 10) : ''}
                    onChange={(e) => handleUpdateActiveLetter('expiryDate', e.target.value)}
                    required
                  />
                  <DatePicker
                    label="Extend Up To Date *"
                    value={activeLetter.extendUpToDate ? String(activeLetter.extendUpToDate).slice(0, 10) : ''}
                    onChange={(e) => handleUpdateActiveLetter('extendUpToDate', e.target.value)}
                    required
                  />
                </div>
              </div>

              {/* Copy to Bank Specifics */}
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <Building className="w-3.5 h-3.5 text-slate-500" />
                  <span>Copy to Bank Details</span>
                </h4>

                <Input
                  label="Manager Title (Copy To)"
                  value={activeLetter.copyToManagerTitle || (isPerf ? ': The Manager' : 'The Manager')}
                  onChange={(e) => handleUpdateActiveLetter('copyToManagerTitle', e.target.value)}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <Input
                    label="Bank Name"
                    placeholder="e.g. Bank of Ceylon"
                    value={activeLetter.bankName}
                    onChange={(e) => handleUpdateActiveLetter('bankName', e.target.value)}
                  />
                  <Input
                    label="Branch / Department"
                    placeholder="e.g. Corporate Branch"
                    value={activeLetter.bankBranch}
                    onChange={(e) => handleUpdateActiveLetter('bankBranch', e.target.value)}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Bank Address Lines
                  </label>
                  <textarea
                    rows={2}
                    placeholder="No. 04, Bank of Ceylon Mawatha,&#10;Colombo 01."
                    value={activeLetter.bankAddress}
                    onChange={(e) => handleUpdateActiveLetter('bankAddress', e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] focus:border-[#8B0A2B]"
                  />
                </div>
              </div>

              {/* Signatory Defaults */}
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Signatory Details
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <Input
                    label="Signatory Name"
                    value={data.signatoryName}
                    onChange={(e) => setData({ ...data, signatoryName: e.target.value })}
                  />
                  <Input
                    label="Title"
                    value={data.signatoryTitle}
                    onChange={(e) => setData({ ...data, signatoryTitle: e.target.value })}
                  />
                  <Input
                    label="Division"
                    value={data.signatoryDivision}
                    onChange={(e) => setData({ ...data, signatoryDivision: e.target.value })}
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Live A4 Letter Preview */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between px-2 print:hidden">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              Live Letter Preview (A4 Portrait - Sample Match)
            </span>
            <span className="text-xs text-slate-400 italic">
              Times New Roman
            </span>
          </div>

          <div
            id="bid-bond-extend-print-sheet"
            className="bg-white rounded-xl shadow-xl border border-slate-200 text-black mx-auto font-serif transition-all flex flex-col justify-between"
            style={{
              width: '210mm',
              minHeight: '297mm',
              height: '297mm',
              paddingTop: '20.3mm',
              paddingBottom: '12.5mm',
              paddingLeft: '25.4mm',
              paddingRight: '25.4mm',
              boxSizing: 'border-box',
              position: 'relative',
              overflow: 'hidden',
              fontFamily: '"Times New Roman", Times, Georgia, serif',
              fontSize: '12pt',
              lineHeight: 1.25
            }}
          >
            {activeLetter ? (
              <>
                <div className="flex-1 space-y-3">
                  {/* Optional Header Logo */}
                  {SHOW_LETTER_LOGO && (
                    <div className="mb-4">
                      <img src={EDL_LOGO} alt="EDL" className="h-10 object-contain" />
                    </div>
                  )}

                  {/* Ref & Date Line */}
                  <div className="flex items-center justify-between text-[10pt] mb-4">
                    <div className="w-1/3">
                      Your ref: {activeLetter.yourRef || ''}
                    </div>
                    <div className="w-1/3 text-center">
                      My ref: {activeLetter.myRef || data.tenderNumber}
                    </div>
                    <div className="w-1/3 text-right">
                      Date: {formatDateLong(activeLetter.letterDate || new Date().toISOString())}
                    </div>
                  </div>

                  {/* Addressee Block */}
                  <div className="text-[12pt] leading-snug space-y-0.5">
                    <div className="font-normal">{activeLetter.bidderName || (isPerf ? 'Contractor Name' : 'Bidder Name')}</div>
                    {(activeLetter.bidderAddress || '').split('\n').map((line, idx) => (
                      <div key={idx}>{line}</div>
                    ))}
                  </div>

                  {/* Salutation */}
                  <div className="pt-2 text-[12pt]">
                    {activeBodyConfig.salutation || 'Dear Sir / Madam,'}
                  </div>

                  {/* Heading Lines (Subject) */}
                  {activeBodyConfig.showHeadingLines !== false && (
                    <div className="font-bold text-[12pt] leading-tight space-y-1">
                      <div>
                        {isPerf
                          ? `Extension of Performance Bond - Tender No . ${data.tenderNumber || activeLetter.myRef}`
                          : `Tender No . ${data.tenderNumber || activeLetter.myRef}`}
                      </div>
                      <div>
                        {isPerf
                          ? `Performance Bond No: ${bondNumberValue || '—'}  for Rs ${formatCurrency(activeLetter.amount)}`
                          : `Bid Bond No: ${bondNumberValue || '—'} for Rs. ${formatCurrency(activeLetter.amount)}`}
                      </div>
                    </div>
                  )}

                  {/* Dynamic Editable Body Paragraphs (Justified) */}
                  <div className="space-y-3 pt-1 text-[12pt] leading-relaxed text-justify">
                    {(activeBodyConfig.paragraphs || []).map((p, idx) => {
                      const textResolved = resolveTextForLetter(p.text, activeLetter);
                      if (!textResolved.trim()) return null;

                      return (
                        <p
                          key={p.id || idx}
                          className={`${p.bold ? 'font-bold' : ''} ${p.underline ? 'underline' : ''}`}
                        >
                          {textResolved}
                        </p>
                      );
                    })}
                  </div>

                  {/* Sign-off */}
                  <div className="pt-2 text-[12pt] space-y-1">
                    <div>{activeBodyConfig.closing || 'Thanking You.'}</div>
                    <div>{activeBodyConfig.valediction || 'Yours faithfully'}</div>
                    <div className="font-bold">Electricity Distribution Lanka (Private) Limited</div>
                  </div>

                  {/* 3 Blank Lines for Physical Signature */}
                  <div className="h-10" />

                  {/* Signatory Block */}
                  <div className="text-[12pt] leading-tight space-y-0.5">
                    <div>{data.signatoryName}</div>
                    <div className="font-bold">{data.signatoryTitle}</div>
                    <div className="font-bold">{data.signatoryDivision}</div>
                  </div>

                  {/* Copy to Bank Block */}
                  <div className="pt-2 text-[12pt] flex items-start justify-between">
                    <div className="flex items-start gap-4">
                      <span className="font-bold">{isPerf ? 'Copy' : 'Copy:'}</span>
                      <div className="leading-tight">
                        <div>{activeLetter.copyToManagerTitle || (isPerf ? ': The Manager' : 'The Manager')}</div>
                        {activeLetter.bankName && <div>{activeLetter.bankName}</div>}
                        {activeLetter.bankBranch && <div>{activeLetter.bankBranch}</div>}
                        {(activeLetter.bankAddress || '').split('\n').map((line, idx) => (
                          <div key={idx}>{line}</div>
                        ))}
                      </div>
                    </div>

                    <div className="text-right leading-tight text-[11pt]">
                      <div>{isPerf ? '– For extending the Performance Bond' : '– For extending the bid bond'}</div>
                      <div>
                        {isPerf ? `No. ${bondNumberValue || '—'} & n.a. pl.` : `${bondNumberValue || '—'} & n.a. pl.`}
                      </div>
                    </div>
                  </div>
                </div>

                {/* EDL Official Company Footer (Pinned to bottom of page) */}
                <div className="letter-page-footer mt-auto pt-2 border-t border-slate-400 text-center font-serif text-[11px] leading-tight text-slate-700">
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
              </>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
