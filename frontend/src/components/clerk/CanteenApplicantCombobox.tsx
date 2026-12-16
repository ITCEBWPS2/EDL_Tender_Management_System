import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Search, X, Plus, Building2, Check, AlertCircle } from 'lucide-react';
import { apiFetch } from '../../utils/api';

interface SupplierOption {
  id: string;
  name: string;
  address: string;
  email?: string;
  contact?: string;
}

export interface CanteenApplicantValue {
  name: string;
  address: string;
  supplierId: string | null;
  addressEditedForSheet?: boolean;
}

interface CanteenApplicantComboboxProps {
  slotNumber: number;
  value: CanteenApplicantValue;
  tenderBidders: any[];
  usedSupplierSlots: Record<string, number>;
  canAddSupplier: boolean;
  onChange: (next: CanteenApplicantValue) => void;
}

export const CanteenApplicantCombobox: React.FC<CanteenApplicantComboboxProps> = ({
  slotNumber,
  value,
  tenderBidders,
  usedSupplierSlots,
  canAddSupplier,
  onChange
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState(value.name || '');
  const [allSuppliers, setAllSuppliers] = useState<SupplierOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [saveName, setSaveName] = useState('');
  const [saveAddress, setSaveAddress] = useState('');
  const [savingSupplier, setSavingSupplier] = useState(false);
  const [saveError, setSaveError] = useState('');

  const containerRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [dropdownStyle, setDropdownStyle] = useState<React.CSSProperties>({});

  useEffect(() => {
    setSearchTerm(value.name || '');
  }, [value.name]);

  const fetchSuppliers = useCallback(async (q: string) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: '30' });
      if (q.trim()) params.set('search', q.trim());
      const res = await apiFetch(`/api/bidders?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        const rows = Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []);
        setAllSuppliers(
          rows.map((r: any) => ({
            id: String(r._id || r.id),
            name: String(r.name || '').trim(),
            address: String(r.address || '').trim(),
            email: String(r.email || r.emails?.[0] || '').trim(),
            contact: String(r.phone || r.contact || r.phones?.[0] || '').trim()
          }))
        );
      }
    } catch {
      // ignore network fetch error in dropdown
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const t = setTimeout(() => fetchSuppliers(searchTerm), 200);
    return () => clearTimeout(t);
  }, [isOpen, searchTerm, fetchSuppliers]);

  const updatePosition = useCallback(() => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const openUp = spaceBelow < 210 && spaceAbove > spaceBelow;
    setDropdownStyle({
      position: 'fixed',
      left: `${Math.max(8, rect.left)}px`,
      width: `${Math.min(rect.width, window.innerWidth - 16)}px`,
      zIndex: 9999,
      ...(openUp
        ? { bottom: `${window.innerHeight - rect.top + 4}px`, maxHeight: `${Math.min(270, spaceAbove - 12)}px` }
        : { top: `${rect.bottom + 4}px`, maxHeight: `${Math.min(270, spaceBelow - 12)}px` })
    });
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    updatePosition();
    const onOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node) &&
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('resize', updatePosition);
    document.addEventListener('mousedown', onOutside);
    return () => {
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('resize', updatePosition);
      document.removeEventListener('mousedown', onOutside);
    };
  }, [isOpen, updatePosition]);

  // Group 1: Bidders of this tender
  const qLower = searchTerm.trim().toLowerCase();
  const normalizedTenderBidders: SupplierOption[] = [];
  const tenderBidderIds = new Set<string>();
  const tenderBidderNames = new Set<string>();

  for (const tb of tenderBidders || []) {
    const rawName = String(tb?.applicantName || tb?.name || '').trim();
    const rawAddr = String(tb?.applicantAddress || tb?.address || '').trim();
    const fallbackLines = String(tb?.nameAndAddress || tb?.bidderNameAddress || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    const name = rawName || fallbackLines[0] || '';
    const address = rawAddr || fallbackLines.slice(1).join(', ') || '';
    if (!name) continue;
    const id = String(tb?.supplierId || (tb?.bidderId && !String(tb.bidderId).startsWith('b_') ? tb.bidderId : '') || `tb_${name.toLowerCase()}`);
    if (tenderBidderNames.has(name.toLowerCase())) continue;
    if (qLower && !name.toLowerCase().includes(qLower) && !address.toLowerCase().includes(qLower)) continue;
    tenderBidderNames.add(name.toLowerCase());
    tenderBidderIds.add(id);
    normalizedTenderBidders.push({ id, name, address });
  }

  // Group 2: All suppliers (excluding duplicates already shown in Group 1)
  const filteredAllSuppliers = allSuppliers.filter(
    (s) => !tenderBidderIds.has(s.id) && !tenderBidderNames.has(s.name.toLowerCase())
  );

  const exactMatchExists =
    qLower !== '' &&
    [...normalizedTenderBidders, ...filteredAllSuppliers].some((s) => s.name.toLowerCase() === qLower);

  const handlePickSupplier = (sup: SupplierOption) => {
    const isRealSupplierId = sup.id && !sup.id.startsWith('tb_');
    onChange({
      name: sup.name,
      address: sup.address,
      supplierId: isRealSupplierId ? sup.id : null,
      addressEditedForSheet: false
    });
    setSearchTerm(sup.name);
    setIsOpen(false);
  };

  const handleUseManual = (typedName: string) => {
    const cleaned = typedName.trim();
    onChange({
      name: cleaned,
      address: value.address || '',
      supplierId: null,
      addressEditedForSheet: false
    });
    setSearchTerm(cleaned);
    setIsOpen(false);
  };

  const handleUnlink = () => {
    onChange({
      name: value.name,
      address: value.address,
      supplierId: null,
      addressEditedForSheet: false
    });
  };

  const handleClear = () => {
    setSearchTerm('');
    onChange({
      name: '',
      address: '',
      supplierId: null,
      addressEditedForSheet: false
    });
  };

  const handleSaveToSupplierList = async () => {
    if (!saveName.trim()) {
      setSaveError('Supplier name is required.');
      return;
    }
    setSavingSupplier(true);
    setSaveError('');
    try {
      const res = await apiFetch('/api/bidders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: saveName.trim(),
          address: saveAddress.trim()
        })
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.message || `Failed to save supplier (HTTP ${res.status})`);
      }
      const created = json.data || json;
      const newId = String(created._id || created.id || '');
      onChange({
        name: created.name || saveName.trim(),
        address: created.address !== undefined ? created.address : saveAddress.trim(),
        supplierId: newId || null,
        addressEditedForSheet: false
      });
      setShowSaveModal(false);
    } catch (err: any) {
      setSaveError(err.message || 'Could not create supplier.');
    } finally {
      setSavingSupplier(false);
    }
  };

  const isLinked = Boolean(value.supplierId);
  const isManualWithName = !isLinked && Boolean((value.name || '').trim());

  const renderSupplierRow = (sup: SupplierOption) => {
    const usedInSlot = usedSupplierSlots[sup.id];
    const isDisabled = Boolean(usedInSlot && usedInSlot !== slotNumber);
    return (
      <button
        key={sup.id}
        type="button"
        disabled={isDisabled}
        onClick={() => !isDisabled && handlePickSupplier(sup)}
        className={`w-full text-left px-3 py-1.5 border-b border-slate-100 last:border-b-0 transition ${
          isDisabled ? 'opacity-50 cursor-not-allowed bg-slate-50' : 'hover:bg-rose-50/60 cursor-pointer'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-800 truncate">{sup.name}</span>
          {isDisabled && (
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold shrink-0">
              Already selected as Applicant {String(usedInSlot).padStart(2, '0')}
            </span>
          )}
        </div>
        {(sup.email || sup.contact) && (
          <div className="text-[10.5px] text-slate-500 truncate mt-0.5">
            {[sup.email, sup.contact].filter(Boolean).join(' • ')}
          </div>
        )}
        {sup.address && (
          <div className="text-[10px] text-slate-400 truncate mt-0.5">{sup.address}</div>
        )}
      </button>
    );
  };

  return (
    <div className="space-y-2">
      {/* Applicant Name Combobox */}
      <div className="space-y-1" ref={containerRef}>
        <div className="flex items-center justify-between gap-2">
          <label className="text-[10.5px] font-semibold text-slate-700">Applicant Name</label>
          {isLinked && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-semibold">
              <Building2 className="w-2.5 h-2.5" />
              From supplier list
              <button
                type="button"
                onClick={handleUnlink}
                title="Unlink from supplier list (keeps text editable)"
                className="ml-0.5 hover:text-emerald-950"
              >
                <X className="w-2.5 h-2.5" />
              </button>
            </span>
          )}
        </div>

        <div className="relative flex items-center">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onFocus={() => setIsOpen(true)}
            onChange={(e) => {
              const nextText = e.target.value;
              setSearchTerm(nextText);
              setIsOpen(true);
              onChange({
                name: nextText,
                address: value.address,
                supplierId: isLinked && nextText === value.name ? value.supplierId : null,
                addressEditedForSheet: value.addressEditedForSheet
              });
            }}
            placeholder="Search supplier or type applicant name..."
            className="w-full pl-8 pr-7 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#8B0A2B]"
          />
          {(searchTerm || value.address) && (
            <button
              type="button"
              onClick={handleClear}
              title="Clear applicant name and address"
              className="absolute right-2 text-slate-400 hover:text-red-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Portal Dropdown */}
      {isOpen &&
        createPortal(
          <div
            ref={dropdownRef}
            style={dropdownStyle}
            className="bg-white border border-slate-300 rounded-lg shadow-xl overflow-y-auto"
          >
            {normalizedTenderBidders.length > 0 && (
              <div>
                <div className="px-3 py-1 bg-slate-100 text-[10px] font-bold uppercase tracking-wider text-slate-600 sticky top-0">
                  Bidders of this tender
                </div>
                {normalizedTenderBidders.map(renderSupplierRow)}
              </div>
            )}

            <div>
              <div className="px-3 py-1 bg-slate-100 text-[10px] font-bold uppercase tracking-wider text-slate-600 sticky top-0">
                All suppliers
              </div>
              {loading ? (
                <div className="px-3 py-2 text-xs text-slate-400">Searching suppliers...</div>
              ) : filteredAllSuppliers.length > 0 ? (
                filteredAllSuppliers.map(renderSupplierRow)
              ) : (
                <div className="px-3 py-2 text-[11px] text-slate-400">
                  {qLower ? 'No matching suppliers found.' : 'No suppliers available.'}
                </div>
              )}
            </div>

            {searchTerm.trim() !== '' && !exactMatchExists && (
              <button
                type="button"
                onClick={() => handleUseManual(searchTerm)}
                className="w-full text-left px-3 py-2 bg-amber-50 hover:bg-amber-100 border-t border-amber-200 text-xs font-semibold text-[#8B0A2B] flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5 shrink-0" />
                <span>Use &quot;{searchTerm.trim()}&quot; as new applicant</span>
              </button>
            )}
          </div>,
          document.body
        )}

      {/* Address Textarea (always editable, 2 lines max) */}
      <div className="space-y-1">
        <div className="flex items-center justify-between">
          <label className="text-[10.5px] font-semibold text-slate-700">Address</label>
          {isLinked && value.addressEditedForSheet && (
            <span className="text-[10px] text-amber-700 font-medium">Edited for this sheet only</span>
          )}
        </div>
        <textarea
          rows={2}
          value={value.address || ''}
          onChange={(e) =>
            onChange({
              name: value.name,
              address: e.target.value,
              supplierId: value.supplierId,
              addressEditedForSheet: isLinked ? true : false
            })
          }
          placeholder="Enter applicant address (up to 2 lines)..."
          className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#8B0A2B] resize-none"
        />
      </div>

      {/* Save to Supplier list link (manual entries with a name + permission) */}
      {isManualWithName && canAddSupplier && (
        <div className="pt-0.5">
          <button
            type="button"
            onClick={() => {
              setSaveName(value.name || '');
              setSaveAddress(value.address || '');
              setSaveError('');
              setShowSaveModal(true);
            }}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#8B0A2B] hover:underline"
          >
            <Plus className="w-3 h-3" />
            Save to Supplier list
          </button>
        </div>
      )}

      {/* Save to Supplier Management Modal */}
      {showSaveModal &&
        createPortal(
          <div className="fixed inset-0 z-[10000] bg-black/40 flex items-center justify-center p-4">
            <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-md p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h3 className="text-sm font-bold text-slate-800">Save to Supplier List</h3>
                <button
                  type="button"
                  onClick={() => setShowSaveModal(false)}
                  className="text-slate-400 hover:text-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {saveError && (
                <div className="p-2 rounded bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{saveError}</span>
                </div>
              )}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Supplier Name</label>
                <input
                  type="text"
                  value={saveName}
                  onChange={(e) => setSaveName(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-[#8B0A2B]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Address</label>
                <textarea
                  rows={2}
                  value={saveAddress}
                  onChange={(e) => setSaveAddress(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-[#8B0A2B] resize-none"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowSaveModal(false)}
                  className="px-3 py-1.5 rounded-md border border-slate-300 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={savingSupplier}
                  onClick={handleSaveToSupplierList}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-[#8B0A2B] hover:bg-[#6b0720] text-white text-xs font-semibold disabled:opacity-50"
                >
                  <Check className="w-3.5 h-3.5" />
                  {savingSupplier ? 'Saving...' : 'Save & Link'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
