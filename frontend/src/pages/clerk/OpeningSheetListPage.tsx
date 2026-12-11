import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileSpreadsheet,
  Search,
  RefreshCw,
  Download,
  AlertCircle,
  CheckCircle2,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Clock
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { apiFetch } from '../../utils/api';
import { formatDate } from '../../utils/date';

export interface OpeningSheetTypeConfig {
  sheetTypeKey: string;
  pageTitle: string;
  subtitle: string;
  categoryFilterRegex: RegExp;
  categoryDisplayName: string;
  templateStatus: 'available' | 'placeholder';
}

export const OPENING_SHEET_CONFIGS: Record<string, OpeningSheetTypeConfig> = {
  'building-rental': {
    sheetTypeKey: 'building_rental',
    pageTitle: 'Building Rental Opening Sheet',
    subtitle: 'Manage and generate official opening sheets for building rental tenders',
    categoryFilterRegex: /^(renting building|building rental|building)$/i,
    categoryDisplayName: 'Renting Building',
    templateStatus: 'available'
  },
  'vehicle-hiring': {
    sheetTypeKey: 'vehicle_hiring',
    pageTitle: 'Vehicle Hiring Opening Sheet',
    subtitle: 'Manage and generate official opening sheets for vehicle hiring tenders',
    categoryFilterRegex: /^(hiring vehicle|vehicle hiring|vehicle)$/i,
    categoryDisplayName: 'Hiring Vehicle',
    templateStatus: 'available'
  },
  'security-services': {
    sheetTypeKey: 'security_services',
    pageTitle: 'Security Services Opening Sheet',
    subtitle: 'Manage and generate official opening sheets for security services tenders',
    categoryFilterRegex: /^(security services|security)$/i,
    categoryDisplayName: 'Security Services',
    templateStatus: 'available'
  },
  'janitorial-services': {
    sheetTypeKey: 'janitorial_services',
    pageTitle: 'Janitorial Services Opening Sheet',
    subtitle: 'Manage and generate official opening sheets for janitorial services tenders',
    categoryFilterRegex: /^(janitorial services|janitorial)$/i,
    categoryDisplayName: 'Janitorial Services',
    templateStatus: 'available'
  },
  'canteen-services': {
    sheetTypeKey: 'canteen_services',
    pageTitle: 'Canteen Services Opening Sheet',
    subtitle: 'Manage and generate official opening sheets for canteen services tenders',
    categoryFilterRegex: /^(canteen services|canteen)$/i,
    categoryDisplayName: 'Canteen Services',
    templateStatus: 'available'
  },
  'material-1': {
    sheetTypeKey: 'material_1',
    pageTitle: 'Material 1 Opening Sheet',
    subtitle: 'Manage and generate official Material 1 opening sheets for materials supply tenders',
    categoryFilterRegex: /^(material 1|materials supply|material supplies|materials|stores|goods)$/i,
    categoryDisplayName: 'Material 1',
    templateStatus: 'available'
  },
  'material-2': {
    sheetTypeKey: 'bolts_nuts',
    pageTitle: 'Materials 2 (Bolts & Nuts) Opening Sheet',
    subtitle: 'Manage and generate official Materials 2 - Bolts & Nuts opening sheets',
    categoryFilterRegex: /^(materials\s*-\s*bolts\s*&\s*nuts|bolts\s*&\s*nuts|material\s*2|materials\s*2|materials supply|material supplies|materials|stores|goods)$/i,
    categoryDisplayName: 'Materials 2 - Bolts & Nuts',
    templateStatus: 'available'
  },
  'material-supply': {
    sheetTypeKey: 'material_1',
    pageTitle: 'Material 1 Opening Sheet',
    subtitle: 'Manage and generate official Material 1 opening sheets for materials supply tenders',
    categoryFilterRegex: /^(material 1|materials supply|material supplies|materials|stores|goods)$/i,
    categoryDisplayName: 'Material 1',
    templateStatus: 'available'
  },
  'poles-supply': {
    sheetTypeKey: 'poles_supply',
    pageTitle: 'Poles Supply Opening Sheet',
    subtitle: 'Manage and generate official opening sheets for concrete poles supply tenders',
    categoryFilterRegex: /^(poles supply|poles|concrete poles)$/i,
    categoryDisplayName: 'Poles Supply',
    templateStatus: 'available'
  },
  'unserviceable-items': {
    sheetTypeKey: 'lot_wise_bids',
    pageTitle: 'Unserviceable Items Opening Sheet',
    subtitle: 'Manage and generate official lot-wise opening sheets for unserviceable items disposal',
    categoryFilterRegex: /^(unserviceable items|unserviceable|disposal|auction|lot)$/i,
    categoryDisplayName: 'Unserviceable Items',
    templateStatus: 'available'
  },
  'civil': {
    sheetTypeKey: 'civil_boq_numbered',
    pageTitle: 'Civil Opening Sheet',
    subtitle: 'Manage and generate official Civil Bill of Quantities opening sheets',
    categoryFilterRegex: /^(civil|civil works|construction|building works|renovation)$/i,
    categoryDisplayName: 'Civil',
    templateStatus: 'available'
  },
  'it-related-items': {
    sheetTypeKey: 'it_related_items',
    pageTitle: 'IT Related Items Opening Sheet',
    subtitle: 'Manage and generate official opening sheets for IT related items tenders',
    categoryFilterRegex: /^(it|it related|it related items|it equipment|it relevant|it items|computers|computer|hardware|software)$/i,
    categoryDisplayName: 'IT Related Items',
    templateStatus: 'available'
  }
};

interface TenderItem {
  _id: string;
  id?: string;
  tender_number: string;
  tenderNumber?: string;
  description: string;
  category: string;
  status: string;
  bid_open_date?: string;
  bidders?: any[];
  created_at?: string;
}

interface OpeningSheetListPageProps {
  typeKey: string;
}

export function OpeningSheetListPage({ typeKey }: OpeningSheetListPageProps) {
  const navigate = useNavigate();
  const config = OPENING_SHEET_CONFIGS[typeKey] || OPENING_SHEET_CONFIGS['building-rental'];

  const [tenders, setTenders] = useState<TenderItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const pageSize = 10;

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  const fetchTenders = useCallback(async () => {
    setIsLoading(true);
    setFetchError(null);
    try {
      const res = await apiFetch('/api/records?limit=1000');
      if (!res.ok) {
        throw new Error('Failed to load tenders');
      }
      const data = await res.json();
      const list = Array.isArray(data) ? data : (data.records || data.data || []);
      setTenders(list);
    } catch (err: any) {
      setFetchError(err.message || 'Error loading tenders');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTenders();
  }, [fetchTenders]);

  // Filter tenders matching this opening sheet's category or relevant scope
  const scopedTenders = useMemo(() => {
    return tenders.filter(t => {
      const cat = (t.category || '').trim();
      const desc = (t.description || '').trim();

      // Category matches regex
      if (config.categoryFilterRegex.test(cat)) return true;

      // Special fallback matching based on description keywords
      if (typeKey === 'unserviceable-items' && /unserviceable|disposal|auction/i.test(desc)) {
        return true;
      }
      if (typeKey === 'poles-supply' && /pole|concrete/i.test(desc)) {
        return true;
      }
      if (typeKey === 'security-services' && /security/i.test(desc)) {
        return true;
      }
      if (typeKey === 'janitorial-services' && /janitorial/i.test(desc)) {
        return true;
      }

      return false;
    });
  }, [tenders, config, typeKey]);

  const filteredTenders = useMemo(() => {
    return scopedTenders.filter(t => {
      const tNo = (t.tender_number || t.tenderNumber || '').toLowerCase();
      const desc = (t.description || '').toLowerCase();
      const s = searchTerm.toLowerCase().trim();
      if (!s) return true;
      return tNo.includes(s) || desc.includes(s);
    });
  }, [scopedTenders, searchTerm]);

  const totalPages = Math.max(1, Math.ceil(filteredTenders.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paginatedTenders = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredTenders.slice(start, start + pageSize);
  }, [filteredTenders, currentPage, pageSize]);

  const handleDownload = async (tenderId: string, format: 'pdf' | 'docx', tenderNo: string) => {
    if (config.templateStatus === 'placeholder') {
      showToast('Template coming soon. Please contact system administrator.', 'error');
      return;
    }
    setDownloadingId(tenderId);
    try {
      const res = await apiFetch(`/api/tenders/${tenderId}/opening-sheet/download?format=${format}`);
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.message || `Download failed (${res.status})`);
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Opening_Sheet_${tenderNo.replace(/[^a-zA-Z0-9_-]/g, '_')}.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      showToast(`Opening Sheet (${format.toUpperCase()}) downloaded successfully.`);
    } catch (err: any) {
      showToast(err.message || 'Download failed. Please check opening sheet details.', 'error');
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="flex flex-col gap-5 p-6 max-w-7xl mx-auto">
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

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-[#6B0720]/10 text-[#6B0720] rounded-lg">
              <FileSpreadsheet className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                  {config.pageTitle}
                </h1>
                {config.templateStatus === 'placeholder' && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200">
                    <Clock className="w-3 h-3" />
                    Template coming soon
                  </span>
                )}
              </div>
              <p className="text-sm text-slate-500 mt-0.5">
                {config.subtitle}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchTenders}
            disabled={isLoading}
            className="flex items-center gap-1.5"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Search and summary bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search tenders by number or description..."
            value={searchTerm}
            onChange={e => {
              setSearchTerm(e.target.value);
              setPage(1);
            }}
            className="w-full pl-9 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#bd5d2a]/30 focus:border-[#bd5d2a] transition-colors"
          />
        </div>

        <div className="text-xs text-slate-500 font-medium">
          Category: <span className="font-semibold text-slate-800">{config.categoryDisplayName}</span> ({filteredTenders.length} tenders)
        </div>
      </div>

      {/* Main Table Card */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="py-20 flex flex-col items-center justify-center text-slate-400 gap-3">
            <RefreshCw className="w-8 h-8 animate-spin text-[#bd5d2a]" />
            <p className="text-sm font-medium">Loading {config.pageTitle} tenders...</p>
          </div>
        ) : fetchError ? (
          <div className="py-16 flex flex-col items-center justify-center text-center px-4">
            <AlertTriangle className="w-10 h-10 text-rose-500 mb-2" />
            <h3 className="text-base font-semibold text-slate-900">Failed to load tenders</h3>
            <p className="text-sm text-slate-500 mt-1 max-w-md">{fetchError}</p>
            <Button variant="outline" size="sm" onClick={fetchTenders} className="mt-4">
              Try Again
            </Button>
          </div>
        ) : filteredTenders.length === 0 ? (
          <div className="py-16 flex flex-col items-center justify-center text-center px-4">
            <FileSpreadsheet className="w-10 h-10 text-slate-300 mb-2" />
            <h3 className="text-base font-semibold text-slate-900">No tenders in this category</h3>
            <p className="text-sm text-slate-500 mt-1 max-w-md">
              {searchTerm
                ? 'No tenders match your search filter.'
                : `No tenders currently match the ${config.categoryDisplayName} category.`}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                  <th className="py-3 px-4">Tender Number</th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Opening Date</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedTenders.map(t => {
                  const tenderId = t._id || t.id || '';
                  const tenderNo = t.tender_number || t.tenderNumber || 'N/A';
                  const dateStr = formatDate(t.bid_open_date || t.bidOpenDate);

                  return (
                    <tr key={tenderId} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4 font-semibold text-slate-900 whitespace-nowrap">
                        {tenderNo}
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 max-w-xs truncate" title={t.description}>
                        {t.description || '—'}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200">
                          {t.category || config.categoryDisplayName}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                        {dateStr}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {config.templateStatus === 'placeholder' ? (
                            <span className="text-xs text-amber-700 font-medium bg-amber-50 px-2 py-1 rounded border border-amber-200">
                              Template coming soon
                            </span>
                          ) : (
                            <>
                              <Button
                                size="sm"
                                variant="primary"
                                onClick={() => navigate(`/clerk/clerk1/tenders/${tenderId}/opening-sheet`)}
                                className="bg-[#6B0720] hover:bg-[#8B0A2B] text-white flex items-center gap-1.5 text-xs h-8"
                              >
                                <FileSpreadsheet className="w-3.5 h-3.5" />
                                Opening Sheet Details & Preview
                              </Button>

                              <button
                                disabled={downloadingId === tenderId}
                                onClick={() => handleDownload(tenderId, 'pdf', tenderNo)}
                                title="Download PDF"
                                className="p-1.5 rounded-lg border text-slate-600 hover:text-[#6B0720] hover:bg-slate-100 border-slate-200 transition-colors"
                              >
                                <Download className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Bar */}
        {!isLoading && filteredTenders.length > pageSize && (
          <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border-t border-slate-200 text-xs text-slate-600">
            <div>
              Page <span className="font-semibold text-slate-800">{currentPage}</span> of{' '}
              <span className="font-semibold text-slate-800">{totalPages}</span>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="p-1 rounded hover:bg-slate-200 disabled:opacity-40 disabled:cursor-not-allowed"
                title="Previous Page"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="p-1 rounded hover:bg-slate-200 disabled:opacity-40 disabled:cursor-not-allowed"
                title="Next Page"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
