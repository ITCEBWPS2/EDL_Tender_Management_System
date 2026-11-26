import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileText,
  Search,
  RefreshCw,
  ArrowRight,
  Shield,
  Calendar,
  AlertCircle
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { apiFetch } from '../../utils/api';

export interface BondExtendListPageProps {
  bondType: 'bid' | 'performance';
}

interface TenderBondItem {
  _id: string;
  tenderNumber: string;
  description: string;
  category: string;
  status: string;
  bondNumber?: string;
  bankName?: string;
  bankBranch?: string;
  contractorName?: string;
  expiryDate?: string | null;
  bidBondCount?: number;
  nearestExpiryDate?: string | null;
}

export function BondExtendListPage({ bondType }: BondExtendListPageProps) {
  const navigate = useNavigate();
  const [items, setItems] = useState<TenderBondItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [totalCount, setTotalCount] = useState<number>(0);

  const isPerf = bondType === 'performance';
  const pageTitle = isPerf ? 'Performance Bond Extend Letters' : 'Bid Bond Extend Letters';
  const endpointBase = isPerf ? '/api/tenders/performance-bond-extend' : '/api/tenders/bid-bond-extend';
  const editorPath = (id: string) =>
    isPerf
      ? `/clerk/clerk3/tenders/${id}/performance-bond-extend-letter`
      : `/clerk/clerk3/tenders/${id}/bid-bond-extend-letter`;

  const fetchTenders = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const q = encodeURIComponent(search.trim());
      const res = await apiFetch(`${endpointBase}/list?search=${q}&page=${page}&limit=15`);
      if (!res.ok) throw new Error('Failed to load tenders');
      const data = await res.json();
      setItems(data.items || []);
      setTotalPages(data.pages || 1);
      setTotalCount(data.total || 0);
    } catch (err: any) {
      setError(err.message || 'Error loading tenders list');
    } finally {
      setIsLoading(false);
    }
  }, [endpointBase, search, page]);

  useEffect(() => {
    fetchTenders();
  }, [fetchTenders]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchTenders();
  };

  const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '—';
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}.${month}.${year}`;
  };

  return (
    <div className="p-4 sm:p-6 max-w-[1400px] mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <FileText className="w-5 h-5 text-[#8B0A2B]" />
            <span>{pageTitle}</span>
            <span className="text-xs px-2.5 py-0.5 rounded-full font-semibold bg-[#8B0A2B]/10 text-[#8B0A2B]">
              Clerk 3
            </span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {isPerf
              ? 'Select an awarded tender to draft, customize, preview, print, or download official Performance Bond extension letters.'
              : 'Select a tender to generate, preview, print, or download official Bid Bond extension letters.'}
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={fetchTenders}
          className="bg-white border-slate-300 text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-[#8B0A2B] ${isLoading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </Button>
      </div>

      {/* Search Toolbar */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4">
        <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by tender number, description, category..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] focus:border-[#8B0A2B] text-slate-900"
            />
          </div>
          <Button type="submit" size="sm" className="bg-[#8B0A2B] hover:bg-[#6b0720] text-white">
            Search
          </Button>
        </form>
      </div>

      {/* Main Table */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center text-xs text-slate-500">
            <RefreshCw className="w-5 h-5 animate-spin mx-auto text-[#8B0A2B] mb-2" />
            <span>Loading tenders with {isPerf ? 'performance' : 'bid'} bond data...</span>
          </div>
        ) : error ? (
          <div className="p-8 text-center space-y-3">
            <AlertCircle className="w-6 h-6 text-red-600 mx-auto" />
            <p className="text-xs text-red-600">{error}</p>
            <Button size="sm" variant="outline" onClick={fetchTenders}>
              Retry
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-500 space-y-2">
            <Shield className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="font-medium text-slate-700">No tenders found with {isPerf ? 'performance bond' : 'bid bond'} data.</p>
            <p className="text-[11px] text-slate-400">
              {isPerf
                ? 'Make sure performance bond details (number/expiry) are recorded on tenders in Clerk 3.'
                : 'Make sure bid bond details or opening sheet bidders are recorded.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-700 uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">Tender No</th>
                  <th className="px-4 py-3">{isPerf ? 'Contractor' : 'Description'}</th>
                  <th className="px-4 py-3">{isPerf ? 'Performance Bond No' : 'Category'}</th>
                  <th className="px-4 py-3">{isPerf ? 'Bank / Branch' : 'Bidders / Bonds'}</th>
                  <th className="px-4 py-3">Expiry Date</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => {
                  const targetExpiry = isPerf ? item.expiryDate : item.nearestExpiryDate;
                  const hasData = isPerf ? Boolean(item.bondNumber) : (item.bidBondCount || 0) > 0;

                  return (
                    <tr key={item._id} className="hover:bg-slate-50/70 transition">
                      <td className="px-4 py-3 font-semibold text-slate-900 whitespace-nowrap">
                        {item.tenderNumber}
                      </td>
                      <td className="px-4 py-3 max-w-xs truncate">
                        {isPerf ? (item.contractorName || '—') : item.description}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {isPerf ? (
                          <span className="font-mono text-slate-800 bg-slate-100 px-2 py-0.5 rounded">
                            {item.bondNumber || 'Not set'}
                          </span>
                        ) : (
                          item.category || '—'
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {isPerf ? (
                          <span className="text-slate-700">
                            {item.bankName ? `${item.bankName} (${item.bankBranch || '—'})` : '—'}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                            <Shield className="w-3.5 h-3.5 text-slate-400" />
                            <span>{item.bidBondCount || 0} letter(s)</span>
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 text-slate-700">
                          <Calendar className="w-3 h-3 text-slate-400" />
                          <span>{formatDate(targetExpiry)}</span>
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <Button
                          size="sm"
                          onClick={() => navigate(editorPath(item._id))}
                          className="bg-[#8B0A2B] hover:bg-[#6b0720] text-white text-xs px-2.5 py-1 inline-flex items-center gap-1"
                        >
                          <span>Letter Details &amp; Preview</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 text-xs text-slate-500">
            <span>
              Total {totalCount} records (Page {page} of {totalPages})
            </span>
            <div className="flex items-center gap-1">
              <Button
                size="sm"
                variant="outline"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
                className="px-2 py-1 text-xs"
              >
                Previous
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={page >= totalPages}
                onClick={() => setPage(page + 1)}
                className="px-2 py-1 text-xs"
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
