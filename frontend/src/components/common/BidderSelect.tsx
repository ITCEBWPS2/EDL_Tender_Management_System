import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Search, Plus, X, Edit2, Check, Building2, AlertTriangle, Settings, Trash2 } from 'lucide-react';
import { apiFetch } from '../../utils/api';

export interface DirectoryBidder {
  _id: string;
  id: string;
  name: string;
  address: string;
  email?: string;
  phone?: string;
  contact?: string;
  isActive?: boolean;
  lastUsedAt?: string | null;
}

export interface BidderSelectionValue {
  bidderId?: string | null;
  name?: string;
  address?: string;
  nameAddressText: string;
  isEditedSnapshot?: boolean;
}

interface BidderSelectProps {
  value: BidderSelectionValue;
  onChange: (next: BidderSelectionValue) => void;
  alreadySelectedIds?: string[];
  placeholder?: string;
  disabled?: boolean;
}

export const formatBidderNameAddress = (name?: string, address?: string): string => {
  const n = (name || '').trim();
  const a = (address || '').trim();
  if (n && a) return `${n}\n${a}`;
  return n || a || '';
};

const splitNameAddress = (raw: string): { name: string; address: string } => {
  const lines = String(raw || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return { name: '', address: '' };
  if (lines.length === 1) return { name: lines[0], address: '' };
  return { name: lines[0], address: lines.slice(1).join('\n') };
};

export const BidderSelect: React.FC<BidderSelectProps> = ({
  value,
  onChange,
  alreadySelectedIds = [],
  placeholder = 'Search or add bidder...',
  disabled = false
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [results, setResults] = useState<DirectoryBidder[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [isEditingText, setIsEditingText] = useState(false);
  const [forceManual, setForceManual] = useState(false);
  const [updatingDir, setUpdatingDir] = useState(false);

  // Add new bidder modal/inline state
  const [showAddModal, setShowAddModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [savingNew, setSavingNew] = useState(false);
  const [addError, setAddError] = useState('');

  // Manage bidders modal state
  const [showManageModal, setShowManageModal] = useState(false);
  const [manageSearch, setManageSearch] = useState('');
  const [manageList, setManageList] = useState<DirectoryBidder[]>([]);
  const [manageLoading, setManageLoading] = useState(false);
  const [editingManageItem, setEditingManageItem] = useState<DirectoryBidder | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [dropdownStyle, setDropdownStyle] = useState<React.CSSProperties>({});

  const selectedSet = new Set(alreadySelectedIds.filter(Boolean));
  const trimmedName = (value?.name || '').trim();
  const trimmedText = (value?.nameAddressText || '').trim();
  const hasLinkedBidder = Boolean(value?.bidderId && (trimmedName || trimmedText));
  const hasText = Boolean(!hasLinkedBidder && (trimmedText || forceManual));

  const fetchBidders = useCallback(async (q: string) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: '30' });
      if (q.trim()) params.set('search', q.trim());
      const res = await apiFetch(`/api/bidders?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setResults(Array.isArray(data) ? data : []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(() => {
      fetchBidders(searchTerm);
    }, 250);
    return () => clearTimeout(timer);
  }, [isOpen, searchTerm, fetchBidders]);

  const updatePosition = useCallback(() => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const maxHeight = 280;
    const openUpwards = spaceBelow < 220 && spaceAbove > spaceBelow;

    setDropdownStyle({
      position: 'fixed',
      left: `${Math.max(8, rect.left)}px`,
      width: `${Math.min(rect.width, window.innerWidth - 16)}px`,
      zIndex: 9999,
      ...(openUpwards
        ? { bottom: `${window.innerHeight - rect.top + 4}px`, maxHeight: `${Math.min(maxHeight, spaceAbove - 12)}px` }
        : { top: `${rect.bottom + 4}px`, maxHeight: `${Math.min(maxHeight, spaceBelow - 12)}px` })
    });
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    updatePosition();
    const handleReposition = () => updatePosition();
    window.addEventListener('scroll', handleReposition, true);
    window.addEventListener('resize', handleReposition);
    return () => {
      window.removeEventListener('scroll', handleReposition, true);
      window.removeEventListener('resize', handleReposition);
    };
  }, [isOpen, updatePosition]);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        dropdownRef.current &&
        !dropdownRef.current.contains(target)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const handleSelectBidder = (b: DirectoryBidder) => {
    const combined = formatBidderNameAddress(b.name, b.address);
    onChange({
      bidderId: b._id || b.id,
      name: b.name,
      address: b.address || '',
      nameAddressText: combined,
      isEditedSnapshot: false
    });
    setIsOpen(false);
    setSearchTerm('');
    setIsEditingText(false);
  };

  const handleClear = () => {
    setForceManual(false);
    onChange({
      bidderId: null,
      name: '',
      address: '',
      nameAddressText: '',
      isEditedSnapshot: false
    });
    setIsEditingText(false);
  };

  const openAddModal = (prefillText = '') => {
    const { name, address } = splitNameAddress(prefillText);
    setNewName(name || prefillText.trim());
    setNewAddress(address);
    setNewPhone('');
    setNewEmail('');
    setAddError('');
    setShowAddModal(true);
    setIsOpen(false);
  };

  const handleSaveNewBidder = async () => {
    if (!newName.trim()) {
      setAddError('Bidder name is required.');
      return;
    }
    setSavingNew(true);
    setAddError('');
    try {
      const res = await apiFetch('/api/bidders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newName.trim(),
          address: newAddress.trim(),
          phone: newPhone.trim(),
          email: newEmail.trim()
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setAddError(data?.message || 'Failed to save bidder');
        return;
      }
      handleSelectBidder(data);
      setShowAddModal(false);
    } catch {
      setAddError('Network error while saving bidder');
    } finally {
      setSavingNew(false);
    }
  };

  const handleUseOnce = () => {
    if (!newName.trim()) {
      setAddError('Bidder name is required.');
      return;
    }
    const combined = formatBidderNameAddress(newName.trim(), newAddress.trim());
    onChange({
      bidderId: null,
      name: newName.trim(),
      address: newAddress.trim(),
      nameAddressText: combined,
      isEditedSnapshot: false
    });
    setShowAddModal(false);
  };

  const handleUpdateDirectoryEntry = async () => {
    if (!value?.bidderId) return;
    setUpdatingDir(true);
    try {
      const { name, address } = splitNameAddress(value.nameAddressText);
      const res = await apiFetch(`/api/bidders/${value.bidderId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name || value.name, address })
      });
      if (res.ok) {
        const updated = await res.json();
        onChange({
          bidderId: updated._id || updated.id,
          name: updated.name,
          address: updated.address || '',
          nameAddressText: formatBidderNameAddress(updated.name, updated.address),
          isEditedSnapshot: false
        });
        setIsEditingText(false);
      }
    } finally {
      setUpdatingDir(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'Enter') {
        setIsOpen(true);
      }
      return;
    }
    const totalOptions = results.length + 1; // +1 for "+ Add new bidder"
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % totalOptions);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + totalOptions) % totalOptions);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (activeIndex >= 0 && activeIndex < results.length) {
        handleSelectBidder(results[activeIndex]);
      } else {
        openAddModal(searchTerm);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
    }
  };

  // Manage bidders modal helpers
  const loadManageList = useCallback(async (q = '') => {
    setManageLoading(true);
    try {
      const params = new URLSearchParams({ limit: '50' });
      if (q.trim()) params.set('search', q.trim());
      const res = await apiFetch(`/api/bidders?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setManageList(Array.isArray(data) ? data : []);
      }
    } finally {
      setManageLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!showManageModal) return;
    const t = setTimeout(() => loadManageList(manageSearch), 200);
    return () => clearTimeout(t);
  }, [showManageModal, manageSearch, loadManageList]);

  const handleSaveManageEdit = async () => {
    if (!editingManageItem) return;
    const res = await apiFetch(`/api/bidders/${editingManageItem._id || editingManageItem.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: editingManageItem.name,
        address: editingManageItem.address,
        phone: editingManageItem.phone || '',
        email: editingManageItem.email || ''
      })
    });
    if (res.ok) {
      setEditingManageItem(null);
      loadManageList(manageSearch);
    }
  };

  const handleDeactivateBidder = async (id: string) => {
    const res = await apiFetch(`/api/bidders/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setConfirmDeleteId(null);
      loadManageList(manageSearch);
    }
  };

  return (
    <div ref={containerRef} className="space-y-1.5">
      {/* Linked bidder chip */}
      {hasLinkedBidder && !isOpen && (
        <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-2.5 text-xs">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <Building2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                <span className="font-semibold text-slate-900 truncate">
                  {value.name || splitNameAddress(value.nameAddressText).name}
                </span>
                {value.isEditedSnapshot && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-medium">
                    Edited for this sheet only
                  </span>
                )}
              </div>
              {!isEditingText && (
                <p className="mt-1 text-slate-600 whitespace-pre-line break-words">
                  {value.nameAddressText}
                </p>
              )}
            </div>
            {!disabled && (
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsEditingText((v) => !v)}
                  className="px-2 py-1 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 text-[11px] font-medium"
                >
                  {isEditingText ? 'Done' : 'Edit text'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(true);
                    setTimeout(() => inputRef.current?.focus(), 0);
                  }}
                  className="px-2 py-1 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 text-[11px] font-medium"
                >
                  Change
                </button>
                <button
                  type="button"
                  onClick={handleClear}
                  className="p-1 rounded border border-slate-200 bg-white text-slate-500 hover:text-red-600 hover:bg-red-50"
                  title="Clear"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {isEditingText && !disabled && (
            <div className="mt-2 space-y-1.5">
              <textarea
                rows={3}
                value={value.nameAddressText}
                onChange={(e) =>
                  onChange({
                    ...value,
                    nameAddressText: e.target.value,
                    isEditedSnapshot: true
                  })
                }
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white"
              />
              {value.isEditedSnapshot && (
                <div className="flex items-center justify-end">
                  <button
                    type="button"
                    disabled={updatingDir}
                    onClick={handleUpdateDirectoryEntry}
                    className="px-2.5 py-1 rounded bg-blue-600 text-white hover:bg-blue-700 text-[11px] font-medium disabled:opacity-50"
                  >
                    {updatingDir ? 'Updating...' : 'Update directory entry'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Legacy / manual unlinked text */}
      {!hasLinkedBidder && hasText && !isOpen && (
        <div className="rounded-lg border border-slate-200 bg-white p-2 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-medium">
              Manual entry
            </span>
            {!disabled && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => openAddModal(value.nameAddressText)}
                  className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 hover:bg-blue-100 text-[11px] font-medium flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" />
                  Add to directory
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(true);
                    setTimeout(() => inputRef.current?.focus(), 0);
                  }}
                  className="px-2 py-0.5 rounded border border-slate-200 text-slate-700 hover:bg-slate-50 text-[11px] font-medium"
                >
                  Search directory
                </button>
                <button
                  type="button"
                  onClick={handleClear}
                  className="p-0.5 rounded border border-slate-200 text-slate-500 hover:text-red-600 hover:bg-red-50"
                  title="Clear"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
          <textarea
            rows={2}
            disabled={disabled}
            value={value.nameAddressText}
            onChange={(e) =>
              onChange({
                bidderId: null,
                nameAddressText: e.target.value,
                isEditedSnapshot: false
              })
            }
            className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>
      )}

      {/* Searchable combobox trigger */}
      {(isOpen || (!hasLinkedBidder && !hasText)) && (
        <div className="space-y-1">
          <div className="flex items-center gap-1.5">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={inputRef}
                type="text"
                disabled={disabled}
                value={searchTerm}
                onFocus={() => setIsOpen(true)}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setActiveIndex(-1);
                  if (!isOpen) setIsOpen(true);
                }}
                onKeyDown={handleKeyDown}
                placeholder={placeholder === 'Search or add bidder...' ? 'Search or type bidder name & address...' : placeholder}
                className="w-full pl-8 pr-7 py-1.5 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white"
              />
              {isOpen && (
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            {!disabled && (
              <button
                type="button"
                onClick={() => setShowManageModal(true)}
                title="Manage bidders"
                className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              >
                <Settings className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          {!disabled && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  setForceManual(true);
                }}
                className="text-[11px] text-slate-500 hover:text-blue-600 hover:underline"
              >
                Type manually (this sheet only)
              </button>
            </div>
          )}
        </div>
      )}

      {/* Portaled dropdown */}
      {isOpen &&
        createPortal(
          <div
            ref={dropdownRef}
            style={dropdownStyle}
            className="bg-white border border-slate-200 rounded-lg shadow-xl overflow-y-auto"
          >
            {loading && (
              <div className="px-3 py-2 text-xs text-slate-500">Searching bidders...</div>
            )}
            {!loading && results.length === 0 && (
              <div className="px-3 py-2 text-xs text-slate-500">No matching bidders found.</div>
            )}
            {!loading &&
              results.map((b, idx) => {
                const id = b._id || b.id;
                const alreadyAdded = selectedSet.has(id) && id !== value?.bidderId;
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={id}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleSelectBidder(b);
                    }}
                    className={`w-full text-left px-3 py-2 text-xs border-b border-slate-100 last:border-b-0 flex items-start justify-between gap-2 ${
                      isActive ? 'bg-blue-50' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 truncate">{b.name}</div>
                      {b.address && (
                        <div className="text-[11px] text-slate-500 truncate">{b.address}</div>
                      )}
                    </div>
                    {alreadyAdded && (
                      <span className="shrink-0 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-medium flex items-center gap-1">
                        <AlertTriangle className="w-2.5 h-2.5" />
                        Already added
                      </span>
                    )}
                  </button>
                );
              })}

            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                openAddModal(searchTerm);
              }}
              className={`w-full text-left px-3 py-2 text-xs font-medium text-blue-700 bg-blue-50/60 hover:bg-blue-100/70 flex items-center gap-1.5 border-t border-slate-200 ${
                activeIndex === results.length ? 'bg-blue-100' : ''
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>
                Add new bidder{searchTerm.trim() ? `: "${searchTerm.trim()}"` : ''}
              </span>
            </button>
          </div>,
          document.body
        )}

      {/* Add New Bidder Modal */}
      {showAddModal &&
        createPortal(
          <div className="fixed inset-0 z-[10000] bg-black/40 flex items-center justify-center p-4">
            <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-md p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">Add Bidder</h3>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="text-slate-400 hover:text-slate-600"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {addError && (
                <div className="p-2 rounded bg-red-50 border border-red-200 text-xs text-red-700">
                  {addError}
                </div>
              )}

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Bidder Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="e.g. ABC Engineering (Pvt) Ltd"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Address</label>
                  <textarea
                    rows={2}
                    value={newAddress}
                    onChange={(e) => setNewAddress(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="e.g. No. 123, Galle Road, Colombo 03"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Phone (optional)</label>
                    <input
                      type="text"
                      value={newPhone}
                      onChange={(e) => setNewPhone(e.target.value)}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg"
                      placeholder="+94..."
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Email (optional)</label>
                    <input
                      type="email"
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg"
                      placeholder="info@example.com"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleUseOnce}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Use once (do not save)
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={savingNew}
                    onClick={handleSaveNewBidder}
                    className="px-3.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 disabled:opacity-50"
                  >
                    {savingNew ? 'Saving...' : 'Save & select'}
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Manage Bidders Modal */}
      {showManageModal &&
        createPortal(
          <div className="fixed inset-0 z-[10000] bg-black/40 flex items-center justify-center p-4">
            <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-lg p-5 space-y-3 max-h-[80vh] flex flex-col">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">Manage Bidder Directory</h3>
                <button
                  type="button"
                  onClick={() => setShowManageModal(false)}
                  className="text-slate-400 hover:text-slate-600"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <input
                type="text"
                value={manageSearch}
                onChange={(e) => setManageSearch(e.target.value)}
                placeholder="Search directory..."
                className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
              />

              <div className="flex-1 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-lg">
                {manageLoading && (
                  <div className="p-3 text-xs text-slate-500">Loading...</div>
                )}
                {!manageLoading && manageList.length === 0 && (
                  <div className="p-3 text-xs text-slate-500">No bidders found.</div>
                )}
                {!manageLoading &&
                  manageList.map((b) => {
                    const id = b._id || b.id;
                    const isEditing = editingManageItem && (editingManageItem._id || editingManageItem.id) === id;
                    return (
                      <div key={id} className="p-2.5 text-xs space-y-2">
                        {isEditing ? (
                          <div className="space-y-2">
                            <input
                              type="text"
                              value={editingManageItem.name}
                              onChange={(e) =>
                                setEditingManageItem({ ...editingManageItem, name: e.target.value })
                              }
                              className="w-full px-2 py-1 border border-slate-300 rounded"
                            />
                            <textarea
                              rows={2}
                              value={editingManageItem.address}
                              onChange={(e) =>
                                setEditingManageItem({ ...editingManageItem, address: e.target.value })
                              }
                              className="w-full px-2 py-1 border border-slate-300 rounded"
                            />
                            <div className="flex justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditingManageItem(null)}
                                className="px-2 py-1 rounded border border-slate-200 text-slate-600"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={handleSaveManageEdit}
                                className="px-2 py-1 rounded bg-blue-600 text-white flex items-center gap-1"
                              >
                                <Check className="w-3 h-3" /> Save
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900">{b.name}</div>
                              {b.address && (
                                <div className="text-slate-500 whitespace-pre-line">{b.address}</div>
                              )}
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => setEditingManageItem(b)}
                                className="p-1 rounded hover:bg-slate-100 text-slate-600"
                                title="Edit"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              {confirmDeleteId === id ? (
                                <button
                                  type="button"
                                  onClick={() => handleDeactivateBidder(id)}
                                  className="px-2 py-0.5 rounded bg-red-600 text-white text-[11px]"
                                >
                                  Confirm
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(id)}
                                  className="p-1 rounded hover:bg-red-50 text-slate-500 hover:text-red-600"
                                  title="Deactivate"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
