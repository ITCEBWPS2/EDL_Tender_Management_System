import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Building2,
  Plus,
  Calendar,
  Clock,
  AlertCircle,
  Search,
  ChevronDown,
  X,
  Check,
  CheckCircle2,
  Layers,
  FileText,
  Boxes
} from 'lucide-react';
import { DatePicker } from '../../ui/DatePicker';
import { apiFetch } from '../../../utils/api';
import { getBidderFormType } from '../../../config/bidderFormType';

export interface SupplierOption {
  id: string;
  name: string;
  label: string;
  registrationNo?: string;
  contact?: string;
  email?: string;
  address?: string;
}

export interface BidderDetailsSectionProps {
  /**
   * Category of the currently selected tender (e.g. 'Services', 'Materials', 'Civil').
   * Used for auto-preselecting the Tender Type when no explicit type is saved.
   */
  category?: string | null;

  /**
   * Custom title for the card header (defaults to 'Section: Bidder Details')
   */
  title?: string;

  /**
   * Whether the section or form is in read-only mode.
   */
  readOnly?: boolean;

  /**
   * Whether the section is disabled (e.g. before any tender is selected).
   */
  disabled?: boolean;

  /**
   * Chosen tender type: 'service_civil' | 'material' | ''
   */
  bidderTenderType?: 'service_civil' | 'material' | '';
  onBidderTenderTypeChange?: (val: 'service_civil' | 'material' | '') => void;

  /**
   * Awarded Supplier ID
   */
  selectedSupplierId?: string;
  onSelectedSupplierIdChange?: (id: string) => void;

  /**
   * Format A (Service and Civil): Agreement start and end dates
   */
  agreementStartDate?: string;
  onAgreementStartDateChange?: (val: string) => void;
  agreementEndDate?: string;
  onAgreementEndDateChange?: (val: string) => void;

  /**
   * Format B (Material): Date of award & Delivery period
   */
  dateOfAward?: string;
  onDateOfAwardChange?: (val: string) => void;
  deliveryPeriod?: string;
  onDeliveryPeriodChange?: (val: string) => void;

  /**
   * Optional inline error for date range
   */
  dateRangeError?: string | null;

  /**
   * Accent color theme: 'maroon' (#8B0A2B) | 'amber' (#bd5d2a)
   */
  accentColor?: 'maroon' | 'amber';
}

/**
 * Reusable Searchable Supplier Combobox with live typing filter, keyboard navigation, clear button.
 */
function SearchableSupplierCombobox({
  value,
  onChange,
  suppliers,
  disabled,
  readOnly,
  onOpenAddModal,
  accentColor
}: {
  value: string;
  onChange: (id: string) => void;
  suppliers: SupplierOption[];
  disabled?: boolean;
  readOnly?: boolean;
  onOpenAddModal: () => void;
  accentColor?: 'maroon' | 'amber';
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState<number>(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  // Close on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // Autofocus input when dropdown opens without scrolling the page
  useEffect(() => {
    if (isOpen) {
      setActiveIndex(-1);
      setTimeout(() => {
        if (inputRef.current) {
          inputRef.current.focus({ preventScroll: true });
        }
      }, 50);
    } else {
      setSearchQuery('');
    }
  }, [isOpen]);

  const filteredSuppliers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return suppliers;
    return suppliers.filter((s) => {
      const matchName = s.name.toLowerCase().includes(q);
      const matchReg = s.registrationNo?.toLowerCase().includes(q);
      const matchEmail = s.email?.toLowerCase().includes(q);
      const matchContact = s.contact?.toLowerCase().includes(q);
      return matchName || matchReg || matchEmail || matchContact;
    });
  }, [suppliers, searchQuery]);

  const selectedSupplier = useMemo(() => {
    return suppliers.find((s) => s.id === value);
  }, [suppliers, value]);

  const handleSelect = (id: string) => {
    onChange(id);
    setIsOpen(false);
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange('');
    setIsOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        setIsOpen(true);
      }
      return;
    }

    const total = filteredSuppliers.length;

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setActiveIndex((prev) => (prev + 1 < total ? prev + 1 : 0));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setActiveIndex((prev) => (prev - 1 >= 0 ? prev - 1 : total - 1));
        break;
      case 'Enter':
        e.preventDefault();
        if (activeIndex >= 0 && activeIndex < total) {
          handleSelect(filteredSuppliers[activeIndex].id);
        }
        break;
      case 'Escape':
      case 'Tab':
        setIsOpen(false);
        break;
      default:
        break;
    }
  };

  // Scroll active item inside dropdown list only
  useEffect(() => {
    if (activeIndex >= 0 && listRef.current) {
      const activeEl = listRef.current.children[activeIndex] as HTMLElement;
      if (activeEl && listRef.current) {
        const itemTop = activeEl.offsetTop;
        const itemBottom = itemTop + activeEl.offsetHeight;
        const containerTop = listRef.current.scrollTop;
        const containerBottom = containerTop + listRef.current.clientHeight;

        if (itemTop < containerTop) {
          listRef.current.scrollTop = itemTop;
        } else if (itemBottom > containerBottom) {
          listRef.current.scrollTop = itemBottom - listRef.current.clientHeight;
        }
      }
    }
  }, [activeIndex]);

  const isInteractive = !readOnly && !disabled;
  const ringColor = accentColor === 'amber' ? 'ring-[#bd5d2a]' : 'ring-[#8B0A2B]';
  const borderColor = accentColor === 'amber' ? 'border-[#bd5d2a]' : 'border-[#8B0A2B]';
  const activeBgColor = accentColor === 'amber' ? 'bg-amber-50 text-[#bd5d2a]' : 'bg-[#FFF6E5] text-[#8B0A2B]';
  const btnBgClass =
    accentColor === 'amber'
      ? 'bg-[#bd5d2a] hover:bg-[#a34e22]'
      : 'bg-gradient-to-r from-[#8B0A2B] to-[#A50D32] hover:from-[#A50D32] hover:to-[#B8143C]';

  return (
    <div className="space-y-1.5 relative" ref={containerRef}>
      <div className="flex items-center justify-between">
        <label className="block text-sm font-semibold text-slate-700">
          Awarded To <span className="text-slate-500 font-normal text-xs">(Searchable Supplier Dropdown)</span>
        </label>
        {isInteractive && (
          <button
            type="button"
            id="openAddSupplierModalBtn"
            onClick={onOpenAddModal}
            className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white ${btnBgClass} rounded-lg transition-colors shadow-sm`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add New Supplier</span>
          </button>
        )}
      </div>

      {/* Trigger Box */}
      <div
        role="combobox"
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        tabIndex={isInteractive ? 0 : -1}
        onClick={() => isInteractive && setIsOpen(!isOpen)}
        onKeyDown={handleKeyDown}
        className={`w-full min-h-[42px] px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg flex items-center justify-between gap-2 select-none transition-all ${
          !isInteractive
            ? 'cursor-not-allowed bg-slate-50 text-slate-700'
            : isOpen
              ? `${borderColor} ring-2 ${ringColor} ring-opacity-20`
              : 'cursor-pointer hover:border-slate-400 focus:outline-none focus:ring-2 focus:ring-[#8B0A2B]'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Building2 className="w-4 h-4 text-slate-500 shrink-0" />
          <span className={`truncate ${selectedSupplier ? 'font-semibold text-slate-900' : 'text-slate-500'}`}>
            {selectedSupplier ? selectedSupplier.label : 'Select or search awarded supplier...'}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {value && isInteractive && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Clear supplier selection"
              className="p-1 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <ChevronDown
            className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
              isOpen ? `rotate-180 ${accentColor === 'amber' ? 'text-[#bd5d2a]' : 'text-[#8B0A2B]'}` : ''
            }`}
          />
        </div>
      </div>

      {/* Dropdown Menu Panel */}
      {isOpen && (
        <div className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in-50 zoom-in-95 duration-150">
          {/* Live Search Input */}
          <div className="p-2.5 border-b border-slate-100 bg-slate-50/70 flex items-center gap-2">
            <Search className="w-4 h-4 text-slate-500 shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Type to filter suppliers by name, email, phone, or reg no..."
              className="w-full bg-transparent text-xs text-slate-800 placeholder-slate-500 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="p-0.5 rounded text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Options List */}
          <ul
            ref={listRef}
            role="listbox"
            className="max-h-[250px] overflow-y-auto divide-y divide-slate-50 py-1"
          >
            {filteredSuppliers.length === 0 ? (
              <li className="px-4 py-8 text-center text-xs text-slate-400">
                No suppliers found matching "{searchQuery}"
              </li>
            ) : (
              filteredSuppliers.map((s, idx) => {
                const isSelected = value === s.id;
                const isActive = activeIndex === idx;

                return (
                  <li
                    key={s.id}
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelect(s.id)}
                    className={`px-3.5 py-2.5 cursor-pointer text-xs transition-colors flex items-center justify-between gap-3 ${
                      isSelected
                        ? activeBgColor
                        : isActive
                          ? 'bg-slate-100 text-slate-900'
                          : 'text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`font-semibold ${isSelected ? 'font-bold' : 'text-slate-900'}`}>
                          {s.name}
                        </span>
                        {s.registrationNo && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-mono">
                            Reg: {s.registrationNo}
                          </span>
                        )}
                      </div>
                      {(s.email || s.contact) && (
                        <p className="text-[11px] text-slate-500 truncate mt-0.5">
                          {[s.email, s.contact].filter(Boolean).join(' • ')}
                        </p>
                      )}
                    </div>
                    {isSelected && <Check className="w-4 h-4 shrink-0 text-current" />}
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}

export function BidderDetailsSection({
  category,
  title = 'Section 3: Bidder Details',
  readOnly = false,
  disabled = false,
  bidderTenderType: explicitBidderTenderType,
  onBidderTenderTypeChange,
  selectedSupplierId = '',
  onSelectedSupplierIdChange,
  agreementStartDate = '',
  onAgreementStartDateChange,
  agreementEndDate = '',
  onAgreementEndDateChange,
  dateOfAward = '',
  onDateOfAwardChange,
  deliveryPeriod = '',
  onDeliveryPeriodChange,
  dateRangeError: externalDateRangeError,
  accentColor = 'maroon'
}: BidderDetailsSectionProps) {
  // Suppliers data
  const [suppliers, setSuppliers] = useState<SupplierOption[]>([]);

  // Add New Supplier Modal
  const [isSupplierModalOpen, setIsSupplierModalOpen] = useState(false);
  const [isSavingSupplier, setIsSavingSupplier] = useState(false);
  const [supplierModalError, setSupplierModalError] = useState<string | null>(null);
  const [newSupplierForm, setNewSupplierForm] = useState({
    name: '',
    address: '',
    contact: '',
    email: '',
    registrationNo: ''
  });

  // Internal tender type state if not fully controlled from outside
  const [internalTenderType, setInternalTenderType] = useState<'service_civil' | 'material' | ''>(
    explicitBidderTenderType || ''
  );

  // Auto-preselect from tender category when selected tender changes and no explicit type is saved
  useEffect(() => {
    if (explicitBidderTenderType) {
      setInternalTenderType(explicitBidderTenderType);
      return;
    }

    if (category) {
      const mapped = getBidderFormType(category);
      const preselected = mapped === 'material' ? 'material' : 'service_civil';
      setInternalTenderType(preselected);
      if (onBidderTenderTypeChange) {
        onBidderTenderTypeChange(preselected);
      }
    } else {
      setInternalTenderType('');
    }
  }, [category, explicitBidderTenderType]);

  const activeTenderType = explicitBidderTenderType !== undefined ? explicitBidderTenderType : internalTenderType;

  // Change Tender Type with confirmation if user already entered data in the visible container
  const handleSelectTenderType = (newType: 'service_civil' | 'material') => {
    if (newType === activeTenderType) return;

    const hasVisibleUnsavedData =
      activeTenderType === 'service_civil'
        ? !!(agreementStartDate || agreementEndDate)
        : activeTenderType === 'material'
          ? !!(dateOfAward || deliveryPeriod)
          : false;

    if (hasVisibleUnsavedData) {
      const ok = window.confirm(
        'Switching Tender Type will display the other details box. Your previously entered dates will remain preserved in case you switch back. Continue?'
      );
      if (!ok) return;
    }

    setInternalTenderType(newType);
    if (onBidderTenderTypeChange) {
      onBidderTenderTypeChange(newType);
    }
  };

  // Internal date validation: End >= Start
  const [internalDateError, setInternalDateError] = useState<string | null>(null);

  useEffect(() => {
    if (agreementStartDate && agreementEndDate) {
      if (new Date(agreementEndDate) < new Date(agreementStartDate)) {
        setInternalDateError('End Date must be on or after Start Date');
      } else {
        setInternalDateError(null);
      }
    } else {
      setInternalDateError(null);
    }
  }, [agreementStartDate, agreementEndDate]);

  const effectiveDateError = externalDateRangeError || internalDateError;

  // Load suppliers list (combines /api/suppliers with /api/bidders so imported Registration Book suppliers also appear)
  const loadSuppliers = async () => {
    try {
      const [supRes, bidRes] = await Promise.all([
        apiFetch('/api/suppliers'),
        apiFetch('/api/bidders').catch(() => null)
      ]);
      const merged: SupplierOption[] = [];
      const seenNames = new Set<string>();

      if (supRes.ok) {
        const data = await supRes.json();
        const activeOnly = (Array.isArray(data) ? data : []).filter(
          (s: any) => !s.status || s.status === 'Active'
        );
        for (const s of activeOnly) {
          const name = String(s.name || 'Unnamed Supplier').trim();
          seenNames.add(name.toLowerCase());
          merged.push({
            id: s.id || s._id,
            name,
            label: `${name}${s.registrationNo ? ` (${s.registrationNo})` : ''}`,
            registrationNo: s.registrationNo || '',
            contact: s.contact || '',
            email: s.email || '',
            address: s.address || ''
          });
        }
      }

      if (bidRes && bidRes.ok) {
        const bData = await bidRes.json();
        const rows = Array.isArray(bData) ? bData : [];
        for (const b of rows) {
          const name = String(b.name || '').trim();
          if (!name || seenNames.has(name.toLowerCase())) continue;
          seenNames.add(name.toLowerCase());
          merged.push({
            id: `bidder:${b.id || b._id}`,
            name,
            label: `${name}${b.registrationNo ? ` (${b.registrationNo})` : ''}`,
            registrationNo: b.registrationNo || '',
            contact: b.contact || b.phone || b.phones?.[0] || '',
            email: b.email || b.emails?.[0] || '',
            address: b.address || ''
          });
        }
      }

      setSuppliers(merged);
    } catch (err) {
      console.error('Failed to fetch suppliers in BidderDetailsSection:', err);
    }
  };

  const handleSupplierPick = async (pickedId: string) => {
    if (!onSelectedSupplierIdChange) return;
    if (!pickedId || !pickedId.startsWith('bidder:')) {
      onSelectedSupplierIdChange(pickedId);
      return;
    }
    const chosen = suppliers.find((s) => s.id === pickedId);
    if (!chosen) return;
    try {
      const res = await apiFetch('/api/suppliers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: chosen.name,
          address: chosen.address || '',
          contact: chosen.contact || '',
          email: chosen.email || '',
          registrationNo: chosen.registrationNo || ''
        })
      });
      if (res.ok) {
        const created = await res.json();
        const realId = created.id || created._id;
        await loadSuppliers();
        onSelectedSupplierIdChange(realId);
        return;
      }
    } catch {
      // Fallback below if create fails
    }
    onSelectedSupplierIdChange(pickedId.replace(/^bidder:/, ''));
  };

  useEffect(() => {
    loadSuppliers();
  }, []);

  const handleCreateSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSupplierForm.name.trim()) {
      setSupplierModalError('Supplier name is required');
      return;
    }
    setIsSavingSupplier(true);
    setSupplierModalError(null);
    try {
      const res = await apiFetch('/api/suppliers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newSupplierForm.name.trim(),
          address: newSupplierForm.address.trim(),
          contact: newSupplierForm.contact.trim(),
          email: newSupplierForm.email.trim(),
          registrationNo: newSupplierForm.registrationNo.trim(),
          status: 'Active'
        })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Failed to create supplier');
      }
      await loadSuppliers();
      const newId = data.id || data._id;
      if (newId && onSelectedSupplierIdChange) {
        onSelectedSupplierIdChange(newId);
      }
      setIsSupplierModalOpen(false);
      setNewSupplierForm({ name: '', address: '', contact: '', email: '', registrationNo: '' });
    } catch (err: any) {
      setSupplierModalError(err.message || 'Error creating supplier');
    } finally {
      setIsSavingSupplier(false);
    }
  };

  const isInteractive = !readOnly && !disabled;

  const iconBgClass =
    accentColor === 'amber' ? 'bg-amber-50 text-[#bd5d2a]' : 'bg-[#FFF6E5] text-[#8B0A2B]';

  const btnBgClass =
    accentColor === 'amber'
      ? 'bg-[#bd5d2a] hover:bg-[#a34e22]'
      : 'bg-gradient-to-r from-[#8B0A2B] to-[#A50D32] hover:from-[#A50D32] hover:to-[#B8143C]';

  return (
    <div
      className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 md:p-8 space-y-6"
    >
      {/* ── CARD HEADER ── */}
      <div className="border-b border-slate-100 pb-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className={`p-2 rounded-lg ${iconBgClass}`}>
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">{title}</h2>
            <p className="text-xs text-slate-500">
              {disabled
                ? 'Select a tender to enter bidder details'
                : 'Select the tender type to configure matching bidder details'}
            </p>
          </div>
        </div>

        {readOnly && (
          <span className="px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider rounded bg-slate-100 text-slate-600 border border-slate-200">
            Read-Only
          </span>
        )}
      </div>

      {/* ── STEP 1: TENDER TYPE SELECTOR (Pill Buttons) ── */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
            Tender Type <span className="text-red-500">*</span>
          </label>
          {activeTenderType && (
            <span className="text-sm font-medium text-slate-600">
              Active Form:{' '}
              <strong className="text-[#8B0A2B] font-bold">
                {activeTenderType === 'service_civil' ? 'Service and Civil' : 'Material'}
              </strong>
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-1.5 bg-slate-100 rounded-xl border border-slate-200">
          <button
            type="button"
            disabled={!isInteractive}
            onClick={() => handleSelectTenderType('service_civil')}
            className={`flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-lg text-sm transition-all duration-150 ${
              activeTenderType === 'service_civil'
                ? 'bg-white text-[#8B0A2B] shadow border-2 border-[#8B0A2B]/30 font-bold ring-2 ring-[#8B0A2B]/10'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/70 font-medium'
            } ${!isInteractive ? 'cursor-not-allowed opacity-75' : ''}`}
          >
            {activeTenderType === 'service_civil' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-[#8B0A2B]" />
            ) : (
              <FileText className="w-4 h-4 shrink-0 text-slate-400" />
            )}
            <span>Service and Civil</span>
          </button>

          <button
            type="button"
            disabled={!isInteractive}
            onClick={() => handleSelectTenderType('material')}
            className={`flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-lg text-sm transition-all duration-150 ${
              activeTenderType === 'material'
                ? 'bg-white text-[#8B0A2B] shadow border-2 border-[#8B0A2B]/30 font-bold ring-2 ring-[#8B0A2B]/10'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/70 font-medium'
            } ${!isInteractive ? 'cursor-not-allowed' : ''}`}
          >
            {activeTenderType === 'material' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-[#8B0A2B]" />
            ) : (
              <Boxes className="w-4 h-4 shrink-0 text-slate-400" />
            )}
            <span>Material</span>
          </button>
        </div>
      </div>

      {/* ── STEP 2: DYNAMIC CONTAINER BOX ── */}
      <div className="min-h-[220px]">
        {!activeTenderType ? (
          <div className="p-8 text-center bg-slate-50 border border-dashed border-slate-200 rounded-xl min-h-[220px] flex flex-col items-center justify-center">
            <Layers className="w-8 h-8 mx-auto text-slate-300 mb-2" />
            <p className="text-sm font-medium text-slate-500">
              Select a tender type above to enter bidder details
            </p>
          </div>
        ) : activeTenderType === 'service_civil' ? (
          /* ═══════════════════════════════════════════════════════════
             CONTAINER A: SERVICE AND CIVIL DETAILS
             ═══════════════════════════════════════════════════════════ */
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-5 min-h-[220px]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#8B0A2B]" />
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
                  Service and Civil details
                </h3>
              </div>
              <span className="text-xs font-medium text-slate-500">Agreement terms & milestones</span>
            </div>

            <div className="space-y-5">
              {/* Awarded To: Searchable Combobox */}
              <SearchableSupplierCombobox
                value={selectedSupplierId}
                onChange={handleSupplierPick}
                suppliers={suppliers}
                disabled={disabled}
                readOnly={readOnly}
                onOpenAddModal={() => {
                  setSupplierModalError(null);
                  setNewSupplierForm({ name: '', address: '', contact: '', email: '', registrationNo: '' });
                  setIsSupplierModalOpen(true);
                }}
                accentColor={accentColor}
              />

              {/* Start & End Dates: Side by Side */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-1">
                <div className="space-y-1.5">
                  <DatePicker
                    label="Start Date of Agreement"
                    name="agreementStartDate"
                    value={agreementStartDate}
                    onChange={(e) => onAgreementStartDateChange && onAgreementStartDateChange(e.target.value)}
                    disabled={!isInteractive}
                  />
                </div>

                <div className="space-y-1.5">
                  <DatePicker
                    label="End Date of Agreement"
                    name="agreementEndDate"
                    value={agreementEndDate}
                    onChange={(e) => onAgreementEndDateChange && onAgreementEndDateChange(e.target.value)}
                    error={effectiveDateError || undefined}
                    disabled={!isInteractive}
                  />
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* ═══════════════════════════════════════════════════════════
             CONTAINER B: MATERIAL DETAILS
             ═══════════════════════════════════════════════════════════ */
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-5 min-h-[220px]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Boxes className="w-4 h-4 text-[#8B0A2B]" />
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
                  Material details
                </h3>
              </div>
              <span className="text-xs font-medium text-slate-500">Award date & delivery schedule</span>
            </div>

            <div className="space-y-5">
              {/* Awarded To: Searchable Combobox */}
              <SearchableSupplierCombobox
                value={selectedSupplierId}
                onChange={handleSupplierPick}
                suppliers={suppliers}
                disabled={disabled}
                readOnly={readOnly}
                onOpenAddModal={() => {
                  setSupplierModalError(null);
                  setNewSupplierForm({ name: '', address: '', contact: '', email: '', registrationNo: '' });
                  setIsSupplierModalOpen(true);
                }}
                accentColor={accentColor}
              />

              {/* Date of Award & Delivery Period: Side by Side */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-1">
                <div className="space-y-1.5">
                  <DatePicker
                    label="Date of Award"
                    name="dateOfAward"
                    value={dateOfAward}
                    onChange={(e) => onDateOfAwardChange && onDateOfAwardChange(e.target.value)}
                    disabled={!isInteractive}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-slate-700">Delivery Period</label>
                  <div className="relative">
                    <input
                      type="text"
                      name="deliveryPeriod"
                      placeholder="e.g. 90 days from the date of award"
                      value={deliveryPeriod}
                      onChange={(e) => onDeliveryPeriodChange && onDeliveryPeriodChange(e.target.value)}
                      disabled={!isInteractive}
                      className={`w-full h-10 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 ${
                        accentColor === 'amber' ? 'focus:ring-[#bd5d2a]' : 'focus:ring-[#8B0A2B]'
                      } focus:border-transparent ${
                        !isInteractive ? 'bg-slate-100 text-slate-600 cursor-not-allowed' : ''
                      }`}
                    />
                    <Clock className="w-4 h-4 text-slate-400 absolute right-3 top-3 pointer-events-none" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── ADD NEW SUPPLIER MODAL ── */}
      {isSupplierModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
              <div className="flex items-center gap-2.5">
                <div className={`p-2 rounded-lg ${iconBgClass}`}>
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900">Add New Supplier</h3>
                  <p className="text-xs text-slate-500">Register a new vendor for tender awards</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsSupplierModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSupplier} className="p-6 space-y-4">
              {supplierModalError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-600 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{supplierModalError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Supplier Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Lanka Electricity Supplies Ltd"
                  value={newSupplierForm.name}
                  onChange={(e) => setNewSupplierForm({ ...newSupplierForm, name: e.target.value })}
                  className="w-full h-10 px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#8B0A2B]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Registration Number
                </label>
                <input
                  type="text"
                  placeholder="e.g. PV/12345"
                  value={newSupplierForm.registrationNo}
                  onChange={(e) => setNewSupplierForm({ ...newSupplierForm, registrationNo: e.target.value })}
                  className="w-full h-10 px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#8B0A2B]"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Contact Phone
                  </label>
                  <input
                    type="text"
                    placeholder="0112xxxxxx"
                    value={newSupplierForm.contact}
                    onChange={(e) => setNewSupplierForm({ ...newSupplierForm, contact: e.target.value })}
                    className="w-full h-10 px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#8B0A2B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    placeholder="supplier@example.com"
                    value={newSupplierForm.email}
                    onChange={(e) => setNewSupplierForm({ ...newSupplierForm, email: e.target.value })}
                    className="w-full h-10 px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#8B0A2B]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Business Address
                </label>
                <textarea
                  rows={2}
                  placeholder="Registered business address..."
                  value={newSupplierForm.address}
                  onChange={(e) => setNewSupplierForm({ ...newSupplierForm, address: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#8B0A2B]"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsSupplierModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 rounded-lg hover:bg-slate-100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingSupplier}
                  className={`px-4 py-2 text-xs font-semibold text-white ${btnBgClass} rounded-lg transition-colors shadow-sm disabled:opacity-50`}
                >
                  {isSavingSupplier ? 'Saving...' : 'Save Supplier'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
