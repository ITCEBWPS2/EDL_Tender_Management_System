import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Mail,
  Search,
  RefreshCw,
  FileText,
  Download,
  AlertCircle,
  CheckCircle2,
  AlertTriangle,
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
  tec_chairman?: string;
  tecChairman?: string;
  tec_member1?: string;
  tecMember1?: string;
  tec_member2?: string;
  tecMember2?: string;
  tec_member3?: string;
  tecMember3?: string;
  tec_committee_number?: string;
  tecCommitteeNumber?: string;
  bid_open_date?: string;
  created_at?: string;
}

export function BecAppointmentLetterListPage() {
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

  const hasCommittee = (t: TenderItem) => {
    return Boolean(
      (t.tec_chairman && t.tec_chairman.trim()) ||
      (t.tecChairman && t.tecChairman.trim()) ||
      (t.tec_member1 && t.tec_member1.trim()) ||
      (t.tecMember1 && t.tecMember1.trim())
    );
  };

  const filteredTenders = useMemo(() => {
    return tenders.filter(t => {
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

  const handleDownload = async (tenderId: string, format: 'pdf' | 'docx', tenderNo: string) => {
    setDownloadingId(tenderId);
    try {
      const res = await apiFetch(`/api/tenders/${tenderId}/bec-letter/download?format=${format}`);
      if (!res.ok) {
        if (res.status === 400 || res.status === 404) {
          showToast('Open Letter Details & Preview first and save the letter', 'error');
          return;
        }
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.message || `Download failed (${res.status})`);
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `BEC_Letter_${tenderNo.replace(/[^a-zA-Z0-9_-]/g, '_')}.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      showToast(`BEC Letter (${format.toUpperCase()}) downloaded successfully.`);
    } catch (err: any) {
      showToast(err.message || 'Open Letter Details & Preview first and save the letter', 'error');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/clerk/dashboard');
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
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleBack}
              className="p-2 hover:bg-slate-100 rounded-lg text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
              title="Back"
              aria-label="Go back"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="p-2 bg-[#6B0720]/10 text-[#6B0720] rounded-lg">
              <Mail className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                BEC Appointment Letter
              </h1>
              <p className="text-sm text-slate-500 mt-0.5">
                Generate, customize, and download official Bid Evaluation Committee appointment letters per tender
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
            placeholder="Search by tender number or description..."
            value={searchTerm}
            onChange={e => {
              setSearchTerm(e.target.value);
              setPage(1);
            }}
            className="w-full pl-9 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#bd5d2a]/30 focus:border-[#bd5d2a] transition-colors"
          />
        </div>

        <div className="text-xs text-slate-500 font-medium">
          Showing <span className="font-semibold text-slate-800">{filteredTenders.length}</span> tenders
        </div>
      </div>

      {/* Main Table Card */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="py-20 flex flex-col items-center justify-center text-slate-400 gap-3">
            <RefreshCw className="w-8 h-8 animate-spin text-[#bd5d2a]" />
            <p className="text-sm font-medium">Loading tenders list...</p>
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
            <FileText className="w-10 h-10 text-slate-300 mb-2" />
            <h3 className="text-base font-semibold text-slate-900">No tenders found</h3>
            <p className="text-sm text-slate-500 mt-1">
              {searchTerm ? 'No tenders match your search criteria.' : 'No tenders are currently registered.'}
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
                  <th className="py-3 px-4">BEC Committee Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedTenders.map(t => {
                  const tenderId = t._id || t.id || '';
                  const tenderNo = t.tender_number || t.tenderNumber || 'N/A';
                  const committeeSaved = hasCommittee(t);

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
                          {t.category || 'General'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {committeeSaved ? (
                          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Committee saved</span>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200" title="Committee has not been assigned in Section 3 of tender yet">
                            <AlertCircle className="w-3.5 h-3.5" />
                            <span>No Committee Saved</span>
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {/* Customize / Preview Letter button */}
                          <button
                            type="button"
                            onClick={() => navigate(`/clerk/clerk1/tenders/${tenderId}/bec-letter`)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#6B0720] hover:bg-[#8B0A2B] text-white font-medium rounded-lg text-xs transition-colors shadow-sm focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-[#6B0720] cursor-pointer"
                            title="Open BEC Letter Details & Preview"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>Letter Details & Preview</span>
                          </button>

                          {/* Quick PDF download */}
                          <button
                            type="button"
                            disabled={downloadingId === tenderId}
                            onClick={() => {
                              if (!committeeSaved) {
                                showToast('Open Letter Details & Preview first and save the letter', 'error');
                                return;
                              }
                              handleDownload(tenderId, 'pdf', tenderNo);
                            }}
                            title="Download PDF"
                            aria-label="Download PDF"
                            className="p-1.5 rounded-lg border text-slate-600 hover:text-[#6B0720] hover:bg-slate-100 border-slate-200 transition-colors focus:outline-none focus:ring-1 focus:ring-[#6B0720] cursor-pointer disabled:opacity-50"
                          >
                            <Download className="w-4 h-4" />
                          </button>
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
