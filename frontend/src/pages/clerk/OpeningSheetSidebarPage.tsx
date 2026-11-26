import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import {
  FileSpreadsheet,
  Search,
  RefreshCw,
  Save,
  CheckCircle2,
  AlertCircle,
  FolderOpen,
  ArrowRight,
  ArrowLeft,
  ExternalLink,
  ChevronDown
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { apiFetch } from '../../utils/api';
import { OPENING_SHEET_CONFIGS } from './OpeningSheetListPage';
import { SheetBidder } from '../../types/openingSheetEmbedded';
import { OpeningSheetPanel } from '../../components/clerk/OpeningSheetPanel';
import { getOpeningSheetForCategory } from '../../config/categoryOpeningSheetMap';

interface TenderSummary {
  _id: string;
  id?: string;
  tender_number?: string;
  tenderNumber?: string;
  category?: string;
  description?: string;
  status?: string;
  opening_sheet_type?: string;
  openingSheetType?: string;
  opening_sheet_data?: any;
  openingSheetData?: any;
  bidders?: SheetBidder[];
  bid_bonds?: any[];
}

interface OpeningSheetSidebarPageProps {
  typeKey: string;
}

export function OpeningSheetSidebarPage({ typeKey }: OpeningSheetSidebarPageProps) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlTenderId = searchParams.get('tenderId') || '';

  const config = OPENING_SHEET_CONFIGS[typeKey] || OPENING_SHEET_CONFIGS['building-rental'];
  const lockedType = config.sheetTypeKey;

  // Tender list & selection
  const [tenders, setTenders] = useState<TenderSummary[]>([]);
  const [selectedTenderId, setSelectedTenderId] = useState<string>(() => {
    return urlTenderId || localStorage.getItem('last_selected_opening_tender') || '';
  });
  const [tenderSearchQuery, setTenderSearchQuery] = useState('');
  const [isLoadingTenders, setIsLoadingTenders] = useState(true);
  const [tenderListError, setTenderListError] = useState<string | null>(null);

  // Active tender opening sheet state
  const [activeTender, setActiveTender] = useState<TenderSummary | null>(null);
  const [bidders, setBidders] = useState<SheetBidder[]>([]);
  const [isDirty, setIsDirty] = useState<boolean>(false);
  const [isLoadingSheet, setIsLoadingSheet] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // Toast feedback
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  // Fetch tenders list
  const fetchTenders = useCallback(async () => {
    setIsLoadingTenders(true);
    setTenderListError(null);
    try {
      const res = await apiFetch('/api/records?limit=1000');
      if (!res.ok) throw new Error('Failed to load tenders');
      const data = await res.json();
      const list: TenderSummary[] = Array.isArray(data) ? data : (data.records || data.data || []);
      setTenders(list);
    } catch (err: any) {
      setTenderListError(err.message || 'Error loading tenders');
    } finally {
      setIsLoadingTenders(false);
    }
  }, []);

  useEffect(() => {
    fetchTenders();
  }, [fetchTenders]);

  // Load selected tender record details
  const loadTenderRecord = useCallback(async (tenderId: string) => {
    if (!tenderId) {
      setActiveTender(null);
      setBidders([]);
      setIsDirty(false);
      return;
    }

    setIsLoadingSheet(true);
    try {
      const res = await apiFetch(`/api/records/${tenderId}`);
      if (!res.ok) throw new Error('Failed to load tender record details');
      const data: TenderSummary = await res.json();
      setActiveTender(data);

      const opData = data.openingSheetData || data.opening_sheet_data || {};
      const sheetBidders: SheetBidder[] = Array.isArray(opData.bidders)
        ? opData.bidders
        : Array.isArray(data.bidders)
        ? data.bidders
        : [];

      setBidders(sheetBidders);
      setIsDirty(false);
    } catch (err: any) {
      showToast(err.message || 'Failed to load opening sheet for tender', 'error');
    } finally {
      setIsLoadingSheet(false);
    }
  }, []);

  // When selectedTenderId changes, sync URL & load data
  useEffect(() => {
    if (selectedTenderId) {
      setSearchParams({ tenderId: selectedTenderId }, { replace: true });
      localStorage.setItem('last_selected_opening_tender', selectedTenderId);
      loadTenderRecord(selectedTenderId);
    } else {
      setSearchParams({}, { replace: true });
      setActiveTender(null);
      setBidders([]);
    }
  }, [selectedTenderId, loadTenderRecord, setSearchParams]);

  // Handle bidder changes in sheet
  const handleBiddersChange = (newBidders: SheetBidder[]) => {
    setBidders(newBidders);
    setIsDirty(true);
  };

  // Save Opening Sheet
  const handleSaveSheet = async () => {
    if (!selectedTenderId || !activeTender) return;
    setIsSaving(true);
    try {
      const payload = {
        openingSheetType: lockedType,
        openingSheetData: {
          sheetType: lockedType,
          bidders
        },
        bidders
      };

      const res = await apiFetch(`/api/records/${selectedTenderId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Failed to save opening sheet');
      }

      setIsDirty(false);
      showToast('Opening Sheet bidders saved successfully!');
    } catch (err: any) {
      showToast(err.message || 'Error saving opening sheet', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // Sort and filter tenders: matching category first, then search query
  const sortedTenders = useMemo(() => {
    const q = tenderSearchQuery.trim().toLowerCase();

    return [...tenders]
      .filter(t => {
        if (!q) return true;
        const no = (t.tenderNumber || t.tender_number || '').toLowerCase();
        const desc = (t.description || '').toLowerCase();
        const cat = (t.category || '').toLowerCase();
        return no.includes(q) || desc.includes(q) || cat.includes(q);
      })
      .sort((a, b) => {
        const catA = a.category || '';
        const catB = b.category || '';
        const matchesA = getOpeningSheetForCategory(catA) === lockedType;
        const matchesB = getOpeningSheetForCategory(catB) === lockedType;

        if (matchesA && !matchesB) return -1;
        if (!matchesA && matchesB) return 1;
        return (b.tenderNumber || b.tender_number || '').localeCompare(a.tenderNumber || a.tender_number || '');
      });
  }, [tenders, tenderSearchQuery, lockedType]);

  const activeTenderNumber = activeTender?.tenderNumber || activeTender?.tender_number || '';

  return (
    <div className="flex flex-col gap-6 p-6 max-w-7xl mx-auto">
      {/* Toast Alert */}
      {toast && (
        <div
          className={`fixed top-4 right-4 z-50 flex items-center gap-2.5 px-4 py-3 rounded-lg shadow-lg text-sm font-medium transition-all duration-300 ${
            toast.type === 'success'
              ? 'bg-emerald-600 text-white'
              : 'bg-rose-600 text-white'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-[#8B0A2B]/10 text-[#8B0A2B] rounded-xl">
            <FileSpreadsheet className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                {config.pageTitle}
              </h1>
              {selectedTenderId && (
                <Link
                  to={`/clerk/clerk1/tenders/edit/${selectedTenderId}`}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-[#8B0A2B] bg-[#8B0A2B]/10 hover:bg-[#8B0A2B]/20 rounded-md transition-colors"
                  title="Return to Edit Tender form"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to tender</span>
                </Link>
              )}
            </div>
            <p className="text-sm text-slate-500 mt-0.5">
              {config.subtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchTenders}
            disabled={isLoadingTenders}
            className="flex items-center gap-1.5"
          >
            <RefreshCw className={`w-4 h-4 ${isLoadingTenders ? 'animate-spin' : ''}`} />
            Refresh Tenders
          </Button>

          {selectedTenderId && (
            <Button
              size="sm"
              onClick={handleSaveSheet}
              disabled={isSaving || !isDirty}
              className={`flex items-center gap-1.5 font-semibold text-xs ${
                isDirty
                  ? 'bg-emerald-700 hover:bg-emerald-800 text-white shadow'
                  : 'bg-slate-200 text-slate-500 cursor-not-allowed'
              }`}
            >
              <Save className="w-4 h-4" />
              <span>{isSaving ? 'Saving...' : isDirty ? 'Save Changes' : 'Saved'}</span>
            </Button>
          )}
        </div>
      </div>

      {/* Tender Selector Card */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <FolderOpen className="w-4 h-4 text-[#8B0A2B]" />
              Select Tender
            </h2>
            <p className="text-xs text-slate-500">
              Select a tender to view, edit, import, or manage its {config.pageTitle}
            </p>
          </div>

          {/* Quick Tender Search Filter */}
          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by tender no or description..."
              value={tenderSearchQuery}
              onChange={(e) => setTenderSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] focus:border-[#8B0A2B]"
            />
          </div>
        </div>

        {/* Dropdown Selector */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center">
          <div className="md:col-span-2">
            <select
              value={selectedTenderId}
              onChange={(e) => setSelectedTenderId(e.target.value)}
              disabled={isLoadingTenders}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] focus:border-[#8B0A2B]"
            >
              <option value="">-- Choose a Tender ({sortedTenders.length} available) --</option>
              {sortedTenders.map(t => {
                const id = t._id || t.id || '';
                const no = t.tenderNumber || t.tender_number || 'Unnamed';
                const cat = t.category || 'General';
                const isMatched = getOpeningSheetForCategory(cat) === lockedType;
                return (
                  <option key={id} value={id}>
                    {isMatched ? '★ ' : ''}{no} — [{cat}] {t.description ? `(${t.description.slice(0, 45)}...)` : ''}
                  </option>
                );
              })}
            </select>
          </div>

          {/* Actions for Selected Tender */}
          {selectedTenderId && activeTender && (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate(`/clerk/clerk1/tenders/edit/${selectedTenderId}`)}
                className="flex items-center gap-1.5 text-xs text-slate-700 hover:text-[#8B0A2B]"
                title="Open this tender in the Edit Tender form"
              >
                <span>Edit Full Tender</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Button>

              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate(`/clerk/clerk1/tenders/${selectedTenderId}/opening-sheet`)}
                className="flex items-center gap-1.5 text-xs text-emerald-800 hover:bg-emerald-50"
                title="View formatted printable preview & downloads"
              >
                <span>Print Preview</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </div>
          )}
        </div>

        {activeTender && (
          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-4 text-xs text-slate-600">
            <div>
              <span className="font-semibold text-slate-700">Tender: </span>
              <span className="font-bold text-[#8B0A2B] font-mono">{activeTenderNumber}</span>
            </div>
            <div>
              <span className="font-semibold text-slate-700">Category: </span>
              <span className="bg-slate-100 px-2 py-0.5 rounded border border-slate-200 font-medium">
                {activeTender.category || '—'}
              </span>
            </div>
            <div>
              <span className="font-semibold text-slate-700">Status: </span>
              <span className="text-slate-800 font-medium">{activeTender.status || 'Active'}</span>
            </div>
            {isDirty && (
              <span className="ml-auto text-amber-700 font-semibold flex items-center gap-1">
                • Unsaved changes in opening sheet
              </span>
            )}
          </div>
        )}
      </div>

      {/* Opening Sheet Panel or Prompt */}
      {!selectedTenderId ? (
        <div className="p-12 bg-white rounded-xl border border-dashed border-slate-300 text-center space-y-3 shadow-sm">
          <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center text-slate-400 mx-auto">
            <FileSpreadsheet className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-slate-800">
            Select a tender to manage its opening sheet
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Choose a tender from the dropdown above to load, edit, import, or manage bidders for {config.pageTitle}.
          </p>
        </div>
      ) : isLoadingSheet ? (
        <div className="p-16 bg-white rounded-xl border border-slate-200 text-center flex flex-col items-center justify-center gap-3">
          <RefreshCw className="w-8 h-8 animate-spin text-[#8B0A2B]" />
          <p className="text-sm font-medium text-slate-600">Loading opening sheet for {activeTenderNumber}...</p>
        </div>
      ) : (
        <div className="space-y-4">
          <OpeningSheetPanel
            tenderId={selectedTenderId}
            type={lockedType}
            onTypeChange={() => {}}
            lockType={true}
            bidders={bidders}
            onBiddersChange={handleBiddersChange}
            disabled={false}
            showSectionTitle={false}
          />
        </div>
      )}
    </div>
  );
}
