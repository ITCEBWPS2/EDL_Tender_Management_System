import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarClock,
  Search,
  RefreshCw,
  FileText,
  Download,
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { apiFetch } from '../../utils/api';

interface TenderItem {
  _id: string;
  id?: string;
  tender_number?: string;
  tenderNumber?: string;
  description: string;
  category: string;
  status: string;
  timeSchedule?: Array<{ expectedDate?: string; notRequired?: boolean }>;
}

export function TimeScheduleListPage() {
  const navigate = useNavigate();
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

  const filteredTenders = useMemo(() => {
    return tenders.filter((t) => {
      const tNo = (t.tender_number || t.tenderNumber || '').toLowerCase();
      const desc = (t.description || '').toLowerCase();
      const s = searchTerm.toLowerCase().trim();
      if (!s) return true;
      return tNo.includes(s) || desc.includes(s);
    });
  }, [tenders, searchTerm]);

  const totalPages = Math.max(1, Math.ceil(filteredTenders.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paginatedTenders = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredTenders.slice(start, start + pageSize);
  }, [filteredTenders, currentPage, pageSize]);

  const handleDownload = async (tenderId: string, format: 'docx' | 'pdf', tenderNo: string) => {
    setDownloadingId(`${tenderId}_${format}`);
    try {
      const res = await apiFetch(`/api/tenders/${tenderId}/time-schedule/download?format=${format}`);
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.message || `Download failed (${res.status})`);
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const safeNo = (tenderNo || 'DRAFT').replace(/\//g, '-').replace(/[^a-zA-Z0-9._-]/g, '_');
      a.download = `Time_Schedule_${safeNo}.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      showToast(`Time Schedule (${format.toUpperCase()}) downloaded.`);
    } catch (err: any) {
      showToast(err.message || 'Failed to download Time Schedule', 'error');
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="flex flex-col gap-5 p-6 max-w-7xl mx-auto">
      {toast && (
        <div
          className={`fixed top-4 right-4 z-50 flex items-center gap-2.5 px-4 py-3 rounded-lg shadow-lg text-sm font-medium ${
            toast.type === 'success' ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'
          }`}
        >
          {toast.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>{toast.message}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="p-2.5 rounded-xl bg-[#FFF6E5] text-[#8B0A2B]">
            <CalendarClock className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Bid Time Schedules</h1>
            <p className="text-xs text-slate-500">
              Select a tender to edit its Bid Time Schedule in Section 3 or download as Word / PDF
            </p>
          </div>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={fetchTenders}
          leftIcon={<RefreshCw className="w-4 h-4" />}
        >
          Refresh
        </Button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
        <div className="relative max-w-md mb-4">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setPage(1);
            }}
            placeholder="Search by Tender Number or Description..."
            className="w-full pl-9 pr-4 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#8B0A2B]/30 focus:border-[#8B0A2B]"
          />
        </div>

        {isLoading ? (
          <div className="py-12 text-center text-sm text-slate-500">Loading tenders...</div>
        ) : fetchError ? (
          <div className="py-8 text-center text-sm text-red-600">{fetchError}</div>
        ) : paginatedTenders.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">No matching tenders found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-slate-50 border-y border-slate-200 text-left text-xs font-semibold text-slate-600 uppercase">
                  <th className="py-3 px-4">Tender No.</th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-4">Schedule Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedTenders.map((t) => {
                  const id = t._id || t.id || '';
                  const tenderNo = t.tenderNumber || t.tender_number || 'N/A';
                  const filled = Array.isArray(t.timeSchedule)
                    ? t.timeSchedule.filter((r) => !r.notRequired && r.expectedDate).length
                    : 0;

                  return (
                    <tr key={id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-semibold text-slate-900 whitespace-nowrap">
                        {tenderNo}
                      </td>
                      <td className="py-3 px-4 text-slate-600 max-w-md truncate">
                        {t.description || '—'}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                            filled > 0
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {filled > 0 ? `${filled} milestone(s) set` : 'Default / Empty'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => navigate(`/clerk/clerk1/tenders/edit/${id}#section-important-dates`)}
                            leftIcon={<FileText className="w-3.5 h-3.5" />}
                            className="text-xs border-[#8B0A2B]/30 text-[#8B0A2B] hover:bg-[#FFF6E5]"
                          >
                            Edit Schedule
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleDownload(id, 'docx', tenderNo)}
                            isLoading={downloadingId === `${id}_docx`}
                            leftIcon={<Download className="w-3.5 h-3.5" />}
                            className="text-xs"
                          >
                            Word
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleDownload(id, 'pdf', tenderNo)}
                            isLoading={downloadingId === `${id}_pdf`}
                            leftIcon={<Download className="w-3.5 h-3.5" />}
                            className="text-xs"
                          >
                            PDF
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between pt-4 mt-4 border-t border-slate-100 text-xs text-slate-600">
            <span>
              Page {currentPage} of {totalPages} ({filteredTenders.length} tenders)
            </span>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                leftIcon={<ChevronLeft className="w-3.5 h-3.5" />}
              >
                Prev
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                rightIcon={<ChevronRight className="w-3.5 h-3.5" />}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
