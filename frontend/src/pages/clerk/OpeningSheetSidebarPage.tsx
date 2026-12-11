import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import {
  FileSpreadsheet,
  Search,
  RefreshCw,
  FolderOpen,
  ArrowRight,
  ArrowLeft,
  ExternalLink,
  ChevronDown
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { apiFetch } from '../../utils/api';
import { OPENING_SHEET_CONFIGS } from './OpeningSheetListPage';
import { getOpeningSheetForCategory, normalizeTemplateKeyAlias } from '../../config/categoryOpeningSheetMap';
import { OpeningSheetEditor } from '../../components/clerk/OpeningSheetEditor';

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
    return urlTenderId || '';
  });
  const [tenderSearchQuery, setTenderSearchQuery] = useState('');
  const [isLoadingTenders, setIsLoadingTenders] = useState(true);
  const [tenderListError, setTenderListError] = useState<string | null>(null);

  // Active tender details
  const [activeTender, setActiveTender] = useState<TenderSummary | null>(null);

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

  // Load selected tender record summary
  const loadTenderRecord = useCallback(async (tenderId: string) => {
    if (!tenderId) {
      setActiveTender(null);
      return;
    }
    try {
      const res = await apiFetch(`/api/records/${tenderId}`);
      if (!res.ok) throw new Error('Failed to load tender record details');
      const data: TenderSummary = await res.json();
      setActiveTender(data);
    } catch (err: any) {
      console.error(err);
    }
  }, []);

  // Sync selectedTenderId with URL
  useEffect(() => {
    if (selectedTenderId) {
      setSearchParams({ tenderId: selectedTenderId }, { replace: true });
      loadTenderRecord(selectedTenderId);
    } else {
      setSearchParams({}, { replace: true });
      setActiveTender(null);
    }
  }, [selectedTenderId, loadTenderRecord, setSearchParams]);

  // Filter & prioritize category-matching tenders
  const filteredTenders = useMemo(() => {
    const q = tenderSearchQuery.toLowerCase().trim();
    let list = tenders;

    if (q) {
      list = list.filter((t) => {
        const num = (t.tenderNumber || t.tender_number || '').toLowerCase();
        const desc = (t.description || '').toLowerCase();
        const cat = (t.category || '').toLowerCase();
        return num.includes(q) || desc.includes(q) || cat.includes(q);
      });
    }

    return [...list].sort((a, b) => {
      const typeA = normalizeTemplateKeyAlias(a.openingSheetType || a.opening_sheet_type);
      const typeB = normalizeTemplateKeyAlias(b.openingSheetType || b.opening_sheet_type);
      const catA = getOpeningSheetForCategory(a.category || '');
      const catB = getOpeningSheetForCategory(b.category || '');
      const matchesA = typeA === lockedType || catA === lockedType || (lockedType === 'bolts_nuts' && (catA === 'material_1' || catA === 'bolts_nuts'));
      const matchesB = typeB === lockedType || catB === lockedType || (lockedType === 'bolts_nuts' && (catB === 'material_1' || catB === 'bolts_nuts'));
      if (matchesA && !matchesB) return -1;
      if (!matchesA && matchesB) return 1;
      return 0;
    });
  }, [tenders, tenderSearchQuery, lockedType]);

  const activeTenderNumber = activeTender
    ? (activeTender.tenderNumber || activeTender.tender_number || 'Tender')
    : '';

  return (
    <div className="space-y-6">
      {/* Top Banner & Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-white/10 rounded-xl text-white backdrop-blur-sm border border-white/20 shadow-inner">
            <FileSpreadsheet className="w-6 h-6 text-emerald-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1
                className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight"
                style={{ textShadow: '0 1px 6px rgba(0,0,0,0.55)' }}
              >
                {config.pageTitle}
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#FFF1C2] text-[#7A5600] border border-[#FFE08A] shadow-sm">
                Official Opening Sheet
              </span>
            </div>
            <p
              className="text-white/80 text-xs sm:text-sm mt-0.5 font-normal"
              style={{ textShadow: '0 1px 4px rgba(0,0,0,0.4)' }}
            >
              {config.subtitle}
            </p>
          </div>
        </div>

        {/* Global actions: Refresh & Back */}
        <div className="flex items-center gap-2">
          {selectedTenderId && (
            <Link
              to={`/clerk/clerk1/tenders/edit/${selectedTenderId}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-white/90 bg-white/15 hover:bg-white/25 border border-white/20 transition-all shadow-sm"
              title="Return to the tender form"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to tender
            </Link>
          )}

          <Button
            variant="secondary"
            onClick={fetchTenders}
            isLoading={isLoadingTenders}
            leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
            className="text-xs py-1.5 px-3 bg-white/90 hover:bg-white text-slate-800 shadow-sm"
          >
            Refresh Tenders
          </Button>
        </div>
      </div>

      {/* Tender Selection Card */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-blue-50 text-blue-700 rounded-lg">
              <FolderOpen className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Select Tender</h2>
              <p className="text-[11px] text-slate-500">
                Choose a tender to load and edit its official {config.pageTitle}
              </p>
            </div>
          </div>

          {activeTender && (
            <div className="flex items-center gap-2">
              <Link
                to={`/clerk/clerk1/tenders/edit/${selectedTenderId}`}
                className="inline-flex items-center gap-1 text-xs text-[#8B0A2B] hover:text-[#6b0720] font-semibold hover:underline"
              >
                Edit Full Tender <ExternalLink className="w-3 h-3" />
              </Link>
            </div>
          )}
        </div>

        {/* Search & Dropdown Picker */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          {/* Quick Search */}
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search by tender no or description..."
              value={tenderSearchQuery}
              onChange={(e) => setTenderSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] focus:bg-white text-slate-800"
            />
          </div>

          {/* Selector */}
          <div className="md:col-span-7 relative">
            <select
              value={selectedTenderId}
              onChange={(e) => setSelectedTenderId(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] text-slate-800 font-medium truncate"
            >
              <option value="">-- Choose a tender ({filteredTenders.length} available) --</option>
              {filteredTenders.map((t) => {
                const tId = t._id || t.id || '';
                const tNum = t.tenderNumber || t.tender_number || 'Untitled';
                const cat = t.category || 'Uncategorized';
                const desc = (t.description || '').slice(0, 50);
                const tSheet = normalizeTemplateKeyAlias(t.openingSheetType || t.opening_sheet_type);
                const tCatKey = getOpeningSheetForCategory(cat);
                const isMatched = tSheet === lockedType || tCatKey === lockedType || (lockedType === 'bolts_nuts' && (tCatKey === 'material_1' || tCatKey === 'bolts_nuts'));
                return (
                  <option key={tId} value={tId}>
                    {isMatched ? '★ ' : ''}{tNum} — [{cat}] ({desc}{desc.length >= 50 ? '...' : ''})
                  </option>
                );
              })}
            </select>
          </div>
        </div>

        {/* Active Tender Badge & Category Context */}
        {activeTender && (
          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-3 text-xs text-slate-600">
            <span>
              Tender: <strong className="text-slate-900 font-semibold">{activeTenderNumber}</strong>
            </span>
            <span className="text-slate-300">•</span>
            <span>
              Category: <strong className="text-slate-800">{activeTender.category || 'N/A'}</strong>
            </span>
            <span className="text-slate-300">•</span>
            <span>
              Status: <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">{activeTender.status || 'Active'}</span>
            </span>
          </div>
        )}
      </div>

      {/* Official Opening Sheet Editor or Select Prompt */}
      {!selectedTenderId ? (
        <div className="p-12 bg-white rounded-xl border border-dashed border-slate-300 text-center space-y-3 shadow-sm">
          <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center text-slate-400 mx-auto">
            <FileSpreadsheet className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-slate-800">
            Select a tender to view and edit its official opening sheet
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Choose an existing tender from the dropdown above to load its live A4 landscape opening sheet editor for {config.pageTitle}.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <OpeningSheetEditor
            tenderId={selectedTenderId}
            type={lockedType}
            lockType={true}
            showBack={false}
          />
        </div>
      )}
    </div>
  );
}
