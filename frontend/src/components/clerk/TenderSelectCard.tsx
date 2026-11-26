import React, { useState, useEffect, useRef } from 'react';
import { Search, ArrowRight, Check, X } from 'lucide-react';
import { Record as TmsRecord } from '../../utils/types';
import { apiFetch } from '../../utils/api';
import { WorkflowStageBadgeComponent } from '../shared/WorkflowStepper';

interface TenderSelectCardProps {
  selectedTender: TmsRecord | null;
  onSelectTender: (tender: TmsRecord) => void;
  onClearTender?: () => void;
  title?: string;
  subtitle?: string;
  className?: string;
  targetRole?: 'clerk2' | 'clerk3';
  hasUnsavedChanges?: boolean;
}

export function TenderSelectCard({
  selectedTender,
  onSelectTender,
  onClearTender,
  title = 'Section 1: Tender Select',
  subtitle = 'Search and load registered tender records created by Clerk 1',
  className = '',
  targetRole = 'clerk2',
  hasUnsavedChanges = false
}: TenderSelectCardProps) {
  const [searchMode, setSearchMode] = useState<'tenderNumber' | 'plCode'>('tenderNumber');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<TmsRecord[]>([]);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const searchDropdownRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (searchDropdownRef.current && !searchDropdownRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Live search handler
  useEffect(() => {
    const query = searchQuery.trim();
    if (!query) {
      setSearchResults([]);
      setIsDropdownOpen(false);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const by = searchMode === 'plCode' ? 'plCode' : 'tenderNumber';
        const res = await apiFetch(`/api/tenders/search?by=${by}&q=${encodeURIComponent(query)}`);
        if (res.ok) {
          const list: TmsRecord[] = await res.json();
          setSearchResults(list);
          setIsDropdownOpen(true);
        }
      } catch (err) {
        console.error('Search error in TenderSelectCard:', err);
      } finally {
        setIsSearching(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [searchQuery, searchMode]);

  const handleSelect = (t: TmsRecord) => {
    setIsDropdownOpen(false);
    setSearchQuery('');
    onSelectTender(t);
  };

  const isRecordReady = (t: TmsRecord) => {
    const stage = t.workflowStage || (t as any).workflow_stage || 'clerk1_pending';
    if (targetRole === 'clerk2') return stage === 'clerk2_pending';
    if (targetRole === 'clerk3') return stage === 'clerk3_pending';
    return true;
  };

  const getReadinessNote = (t: TmsRecord) => {
    const stage = t.workflowStage || (t as any).workflow_stage || 'clerk1_pending';
    if (targetRole === 'clerk2') {
      if (stage === 'clerk1_pending') return 'Waiting for Clerk 1';
      if (stage === 'clerk2_pending') return 'Ready for you';
      return 'Submitted (read-only)';
    }
    if (targetRole === 'clerk3') {
      if (stage === 'clerk1_pending') return 'Waiting for Clerk 1';
      if (stage === 'clerk2_pending') return 'Waiting for Clerk 2';
      if (stage === 'clerk3_pending') return 'Ready for you';
      return 'Completed';
    }
    return '';
  };

  const handleClearClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (hasUnsavedChanges) {
      const confirmDiscard = window.confirm('Discard unsaved changes?');
      if (!confirmDiscard) return;
    }

    if (onClearTender) {
      onClearTender();
    }
    setSearchQuery('');
    setSearchResults([]);
    setIsDropdownOpen(false);

    setTimeout(() => {
      if (searchInputRef.current) {
        searchInputRef.current.focus();
      }
    }, 50);
  };

  const displayedResults = searchResults ?? [];

  return (
    <div className={`bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-5 ${className}`}>
      {/* Header and Mode Toggle Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-[#FFF6E5] rounded-lg text-[#8B0A2B]">
            <Search className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">{title}</h2>
            <p className="text-xs text-slate-500">{subtitle}</p>
          </div>
        </div>

        {/* Mode Switcher Toggle */}
        <div className="inline-flex rounded-lg border border-slate-200 p-1 bg-slate-50 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => {
              setSearchMode('tenderNumber');
              setSearchQuery('');
            }}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
              searchMode === 'tenderNumber'
                ? 'bg-[#8B0A2B] text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Search by Tender Number
          </button>
          <button
            type="button"
            onClick={() => {
              setSearchMode('plCode');
              setSearchQuery('');
            }}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
              searchMode === 'plCode'
                ? 'bg-[#8B0A2B] text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Search by PL Code
          </button>
        </div>
      </div>

      {/* Search Input & Dropdown */}
      <div className="relative" ref={searchDropdownRef}>
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onFocus={() => {
              if (searchResults.length > 0) setIsDropdownOpen(true);
            }}
            placeholder={
              searchMode === 'tenderNumber'
                ? 'Type tender number (e.g. WPSII/T/2026/0001)...'
                : 'Type PL code (e.g. A0001)...'
            }
            className="w-full pl-10 pr-10 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] focus:border-transparent bg-slate-50/50"
          />
          {isSearching && (
            <div className="absolute right-3.5 top-1/2 -translate-y-1/2">
              <div className="animate-spin rounded-full h-4 w-4 border-2 border-slate-300 border-t-[#8B0A2B]"></div>
            </div>
          )}
        </div>

        {/* Autocomplete Dropdown */}
        {isDropdownOpen && displayedResults.length > 0 && (
          <div className="absolute top-full left-0 right-0 mt-1.5 bg-white rounded-xl shadow-xl border border-slate-200 z-50 max-h-72 overflow-y-auto divide-y divide-slate-100">
            {displayedResults.map((t) => {
              const ready = isRecordReady(t);
              const note = getReadinessNote(t);
              const stage = t.workflowStage || (t as any).workflow_stage || 'clerk1_pending';
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleSelect(t)}
                  className="w-full text-left p-3 transition-colors flex items-center justify-between group hover:bg-[#FFF6E5]/80 cursor-pointer"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-sm text-slate-900 group-hover:text-[#8B0A2B]">
                        {t.tenderNumber}
                      </span>
                      {t.plCode && (
                        <span className="font-mono text-xs px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                          {t.plCode}
                        </span>
                      )}
                      <WorkflowStageBadgeComponent stage={stage} size="sm" />
                      {!ready && note && (
                        <span className="text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                          {note}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 line-clamp-1">
                      {t.description || t.relevantTo || 'No description provided'}
                    </p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-[#8B0A2B] transition-colors ml-3 flex-shrink-0" />
                </button>
              );
            })}
          </div>
        )}

        {isDropdownOpen && searchQuery.trim() && !isSearching && displayedResults.length === 0 && (
          <div className="absolute top-full left-0 right-0 mt-1.5 bg-white rounded-xl shadow-lg border border-slate-200 z-50 p-4 text-center text-sm text-slate-500">
            {`No matching tenders found for "${searchQuery}".`}
          </div>
        )}
      </div>

      {/* Selected Tender Summary Pill / Chip */}
      {selectedTender && (
        <div className="p-3 bg-[#FFF6E5]/80 border border-[#FFE08A] rounded-lg flex flex-wrap items-center justify-between gap-3 text-sm">
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 text-[#8B0A2B]" />
            <span className="text-slate-700 font-medium">Currently Selected:</span>
            <span className="font-bold text-slate-900">{selectedTender.tenderNumber}</span>
            {selectedTender.plCode && (
              <span className="font-mono text-xs bg-white text-blue-700 border border-blue-200 px-2 py-0.5 rounded">
                {selectedTender.plCode}
              </span>
            )}
            <span className="text-xs text-slate-500 font-medium ml-2">
              Category: <strong className="text-slate-800">{selectedTender.category || '—'}</strong> | Unit: <strong className="text-slate-800">{selectedTender.relevantTo || '—'}</strong>
            </span>
          </div>
          {onClearTender && (
            <button
              type="button"
              onClick={handleClearClick}
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-red-600 px-2.5 py-1.5 rounded-md hover:bg-white border border-transparent hover:border-slate-200 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
