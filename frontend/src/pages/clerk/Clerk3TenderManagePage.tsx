import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Search,
  CheckCircle2,
  AlertCircle,
  X,
  Shield,
  Check,
  XCircle
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Textarea } from '../../components/ui/Textarea';
import { Clerk3Sections } from '../../components/records/sections/Clerk3Sections';
import { FormActionBar } from '../../components/shared/FormBottomArea';
import { Record as TmsRecord } from '../../utils/types';
import { apiFetch } from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { useSelectedTender } from '../../context/SelectedTenderContext';
import { WorkflowStageBadgeComponent, WorkflowStageBanner } from '../../components/shared/WorkflowStepper';
import { WorkflowConfirmModal } from '../../components/shared/WorkflowConfirmModal';
import { BidBondTabs } from '../../components/clerk/BidBondTabs';
import { BidBondItem } from '../../types/bidBond';

export function Clerk3TenderManagePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const {
    selectedTender,
    setSelectedTender,
    selectTenderById,
    clearSelectedTender
  } = useSelectedTender();

  // -------------------------------------------------------------
  // SECTION 1: TENDER SELECT & TABLE SEARCH STATE
  // -------------------------------------------------------------
  const [searchMode, setSearchMode] = useState<'tenderNumber' | 'plCode'>('tenderNumber');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [tenderList, setTenderList] = useState<TmsRecord[]>([]);
  const [hasSearched, setHasSearched] = useState(false);

  // Workflow submission modal & loading states
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [isSubmittingWorkflow, setIsSubmittingWorkflow] = useState(false);

  // -------------------------------------------------------------
  // CLERK 3 FORM DATA STATES
  // -------------------------------------------------------------
  // Bid Bond (read-only from Clerk 1 + verification) - array of bid bonds per bidder
  const [bidBonds, setBidBonds] = useState<BidBondItem[]>([]);
  const [activeBidBondTabIndex, setActiveBidBondTabIndex] = useState<number>(0);
  const [bidBondNumber, setBidBondNumber] = useState('');
  const [bidBondBank, setBidBondBank] = useState('');
  const [bidBondBranch, setBidBondBranch] = useState('');
  const [bidValidityDate, setBidValidityDate] = useState('');
  const [bidBondVerificationStatus, setBidBondVerificationStatus] = useState<'pending' | 'verified' | 'rejected'>('pending');
  const [bidBondVerifiedBy, setBidBondVerifiedBy] = useState('');
  const [bidBondVerifiedAt, setBidBondVerifiedAt] = useState('');
  const [bidBondVerificationNote, setBidBondVerificationNote] = useState('');

  // Reject Modal state
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectNote, setRejectNote] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);

  // Performance Bond
  const [performanceBondNumber, setPerformanceBondNumber] = useState('');
  const [performanceBondBank, setPerformanceBondBank] = useState('');
  const [performanceBondBranch, setPerformanceBondBranch] = useState('');
  const [performanceBondExpiryDate, setPerformanceBondExpiryDate] = useState('');

  // UI status states
  const [isSaving, setIsSaving] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const showToast = useCallback((message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4500);
  }, []);

  // Pre-fill existing Clerk 3 values when tender is selected
  const applyTenderValues = useCallback((tender: TmsRecord | null) => {
    if (!tender) {
      setBidBonds([]);
      setBidBondNumber('');
      setBidBondBank('');
      setBidBondBranch('');
      setBidValidityDate('');
      setBidBondVerificationStatus('pending');
      setBidBondVerifiedBy('');
      setBidBondVerifiedAt('');
      setBidBondVerificationNote('');
      setPerformanceBondNumber('');
      setPerformanceBondBank('');
      setPerformanceBondBranch('');
      setPerformanceBondExpiryDate('');
      return;
    }

    // Bid bonds list
    let loadedBonds: BidBondItem[] = [];
    if (Array.isArray((tender as any).bidBonds) && (tender as any).bidBonds.length > 0) {
      loadedBonds = (tender as any).bidBonds.map((b: any) => ({
        bidderId: b.bidderId || '',
        bidderName: b.bidderName || '',
        bidderAddress: b.bidderAddress || '',
        bidBondNumber: b.bidBondNumber || b.reference || '',
        bank: b.bank || b.issuer || '',
        branch: b.branch || '',
        expiryDate: b.expiryDate ? String(b.expiryDate).slice(0, 10) : '',
        source: b.source || 'opening-sheet',
        verification: b.verification || {
          status: b.bidBondVerificationStatus || 'pending',
          verifiedBy: b.bidBondVerifiedBy || '',
          verifiedAt: b.bidBondVerifiedAt || null,
          remark: b.bidBondVerificationNote || ''
        }
      }));
    } else if (Array.isArray((tender as any).bid_bonds) && (tender as any).bid_bonds.length > 0) {
      loadedBonds = (tender as any).bid_bonds.map((b: any) => ({
        bidderId: b.bidderId || '',
        bidderName: b.bidderName || '',
        bidderAddress: b.bidderAddress || '',
        bidBondNumber: b.bidBondNumber || b.reference || '',
        bank: b.bank || b.issuer || '',
        branch: b.branch || '',
        expiryDate: b.expiryDate ? String(b.expiryDate).slice(0, 10) : '',
        source: b.source || 'opening-sheet',
        verification: b.verification || {
          status: 'pending',
          remark: ''
        }
      }));
    } else if (tender.bidBondNumber) {
      // Legacy single bid bond fallback
      loadedBonds = [{
        bidderId: 'bidder_legacy_0',
        bidderName: 'Bidder 1',
        bidderAddress: '',
        bidBondNumber: tender.bidBondNumber,
        bank: tender.bidBondBank || '',
        branch: tender.bidBondBranch || '',
        expiryDate: (tender as any).bidValidityDate || tender.bidValidityPeriod ? String((tender as any).bidValidityDate || tender.bidValidityPeriod).slice(0, 10) : '',
        source: 'opening-sheet',
        verification: {
          status: tender.bidBondVerificationStatus || 'pending',
          verifiedBy: tender.bidBondVerifiedBy || '',
          verifiedAt: tender.bidBondVerifiedAt ? String(tender.bidBondVerifiedAt) : null,
          remark: tender.bidBondVerificationNote || ''
        }
      }];
    }
    setBidBonds(loadedBonds);

    setBidBondNumber(tender.bidBondNumber || '');
    setBidBondBank(tender.bidBondBank || '');
    setBidBondBranch(tender.bidBondBranch || '');
    const valDate = (tender as any).bidValidityDate || tender.bidValidityPeriod || '';
    setBidValidityDate(valDate ? String(valDate).slice(0, 10) : '');
    setBidBondVerificationStatus(tender.bidBondVerificationStatus || 'pending');
    setBidBondVerifiedBy(tender.bidBondVerifiedBy || '');
    setBidBondVerifiedAt(tender.bidBondVerifiedAt ? String(tender.bidBondVerifiedAt) : '');
    setBidBondVerificationNote(tender.bidBondVerificationNote || '');

    setPerformanceBondNumber(tender.performanceBondNumber || '');
    setPerformanceBondBank(tender.performanceBondBank || '');
    setPerformanceBondBranch(tender.performanceBondBranch || '');
    const pbExp = tender.performanceBondExpiryDate || tender.performanceBondExpiry || '';
    setPerformanceBondExpiryDate(pbExp ? String(pbExp).slice(0, 10) : '');
  }, []);

  // Sync state if context already has a selected tender on mount
  useEffect(() => {
    if (selectedTender) {
      applyTenderValues(selectedTender);
    }
  }, [selectedTender, applyTenderValues]);

  // Initial load of latest tenders for the table
  const fetchTenders = useCallback(async (query = '', mode: 'tenderNumber' | 'plCode' = 'tenderNumber') => {
    setIsSearching(true);
    try {
      const q = query.trim();
      let url = '/api/records';
      if (q) {
        url = `/api/tenders/search?by=${mode}&q=${encodeURIComponent(q)}`;
      }
      const res = await apiFetch(url);
      if (res.ok) {
        const data = await res.json();
        setTenderList(Array.isArray(data) ? data : []);
      } else {
        showToast('Failed to load tenders from server', 'error');
      }
    } catch (err: any) {
      console.error('Error fetching tenders:', err);
      showToast('Error connecting to backend server', 'error');
    } finally {
      setIsSearching(false);
      setHasSearched(true);
    }
  }, [showToast]);

  // Load initial tender list once on mount
  useEffect(() => {
    fetchTenders();
  }, [fetchTenders]);

  // Handle Search Trigger
  const handleSearch = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    fetchTenders(searchQuery, searchMode);
  };

  // Sync from URL ?tenderId=...
  useEffect(() => {
    const tid = searchParams.get('tenderId');
    if (tid && (!selectedTender || (selectedTender.id !== tid && (selectedTender as any)._id !== tid))) {
      selectTenderById(tid).then((loaded) => {
        if (loaded) {
          applyTenderValues(loaded);
        }
      });
    } else if (!tid && selectedTender) {
      // Clear values when URL has no tenderId
      setSelectedTender(null);
      applyTenderValues(null);
    }
  }, [searchParams, selectTenderById, selectedTender, applyTenderValues, setSelectedTender]);

  // Select a tender
  const handleSelectTender = (t: TmsRecord) => {
    setSelectedTender(t);
    applyTenderValues(t);
    setSearchParams({ tenderId: t.id || (t as any)._id });
    setErrors({});
    showToast(`Tender ${t.tenderNumber} selected.`, 'success');
  };

  // Clear tender
  const handleClear = () => {
    if (performanceBondNumber || performanceBondBank || performanceBondBranch || performanceBondExpiryDate) {
      const confirmDiscard = window.confirm('Discard unsaved changes?');
      if (!confirmDiscard) return;
    }
    clearSelectedTender();
    setSelectedTender(null);
    applyTenderValues(null);
    setSearchParams({}, { replace: true });
    setErrors({});
    showToast('Selection cleared', 'success');
  };

  // Save handler
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedTender) {
      setErrors({ tender: 'Please select a tender first before saving.' });
      showToast('Please select a tender first before saving.', 'error');
      return;
    }

    const tenderId = selectedTender.id || (selectedTender as any)._id;
    if (!tenderId) {
      showToast('Invalid tender ID. Please re-select a tender.', 'error');
      return;
    }

    setIsSaving(true);
    setErrors({});

    const payload = {
      performanceBondNumber: performanceBondNumber.trim(),
      performanceBondBank: performanceBondBank.trim(),
      performanceBondBranch: performanceBondBranch.trim(),
      performanceBondExpiryDate: performanceBondExpiryDate || null
    };

    try {
      const res = await apiFetch(`/api/tenders/${tenderId}/clerk3`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => null);
        throw new Error(errorData?.message || 'Failed to save Clerk 3 record.');
      }

      const updatedData: TmsRecord = await res.json();
      setSelectedTender((prev) => (prev ? { ...prev, ...updatedData } : updatedData));
      showToast('Record saved successfully!', 'success');
      return true;
    } catch (err: any) {
      console.error('Error saving Clerk 3 record:', err);
      showToast(err?.message || 'Failed to save record details.', 'error');
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  // Verify / Reject Bid Bond handler per bidder or aggregate
  const handleVerifyBidBond = async (status: 'verified' | 'rejected', note?: string, bidderId?: string) => {
    if (!selectedTender) return;
    const tenderId = selectedTender.id || (selectedTender as any)._id;
    if (!tenderId) return;

    if (status === 'rejected' && (!note || !note.trim())) {
      showToast('A reason note is required when rejecting a bid bond.', 'error');
      return;
    }

    setIsVerifying(true);
    try {
      const res = await apiFetch(`/api/tenders/${tenderId}/bid-bond/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bidderId,
          status,
          note: note ? note.trim() : undefined
        })
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || 'Failed to verify bid bond.');
      }

      // Update local bidBonds array
      if (bidderId) {
        setBidBonds(prev => prev.map(b => {
          if (b.bidderId !== bidderId) return b;
          return {
            ...b,
            verification: {
              status,
              verifiedBy: data.bidBondVerifiedBy || user?.name || user?.email || 'Clerk 3',
              verifiedAt: new Date().toISOString(),
              remark: note ? note.trim() : ''
            }
          };
        }));
      } else if (Array.isArray(data.bidBonds)) {
        setBidBonds(data.bidBonds);
      }

      setBidBondVerificationStatus(data.bidBondVerificationStatus);
      setBidBondVerifiedBy(data.bidBondVerifiedBy || '');
      setBidBondVerifiedAt(data.bidBondVerifiedAt ? String(data.bidBondVerifiedAt) : '');
      setBidBondVerificationNote(data.bidBondVerificationNote || '');
      setSelectedTender((prev) =>
        prev
          ? {
            ...prev,
            bidBonds: data.bidBonds || prev.bidBonds,
            bidBondVerificationStatus: data.bidBondVerificationStatus,
            bidBondVerifiedBy: data.bidBondVerifiedBy,
            bidBondVerifiedAt: data.bidBondVerifiedAt,
            bidBondVerificationNote: data.bidBondVerificationNote
          }
          : prev
      );

      setRejectModalOpen(false);
      setRejectNote('');
      showToast(
        status === 'verified'
          ? 'Bid Bond verified successfully!'
          : 'Bid Bond marked as rejected.',
        'success'
      );
    } catch (err: any) {
      console.error('Error verifying bid bond:', err);
      showToast(err?.message || 'Failed to update verification status.', 'error');
    } finally {
      setIsVerifying(false);
    }
  };

  const handleConfirmCompleteRecord = async () => {
    if (!selectedTender) return;
    const tenderId = selectedTender.id || (selectedTender as any)._id;

    // Save current values first
    const saved = await handleSave({ preventDefault: () => { } } as any);
    if (!saved) {
      setIsSubmitModalOpen(false);
      return;
    }

    setIsSubmittingWorkflow(true);
    try {
      const res = await apiFetch(`/api/tenders/${tenderId}/workflow/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.message || 'Failed to complete record', 'error');
        return;
      }

      showToast('Record completed', 'success');
      setIsSubmitModalOpen(false);
      // Reload updated tender record
      await selectTenderById(tenderId);
    } catch (err: any) {
      console.error('Complete record workflow error:', err);
      showToast(err.message || 'Network error completing record', 'error');
    } finally {
      setIsSubmittingWorkflow(false);
    }
  };

  const clerk3Stage = selectedTender?.workflowStage || (selectedTender as any)?.workflow_stage || 'clerk1_pending';
  const isStageReady = selectedTender ? clerk3Stage === 'clerk3_pending' : false;
  const isFormDisabled = !selectedTender || !isStageReady;

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-20">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed top-6 right-6 z-[999] flex items-center gap-3 px-5 py-4 rounded-xl shadow-2xl border max-w-md ${toast.type === 'success'
            ? 'bg-green-50 border-green-200 text-green-800'
            : 'bg-red-50 border-red-200 text-red-800'
            }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-green-600 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
          )}
          <span className="text-sm font-medium flex-1">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-slate-400 hover:text-slate-600 ml-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Workflow Stage Banner */}
      {selectedTender && (
        <WorkflowStageBanner userRole={user?.role} stage={clerk3Stage} />
      )}

      {/* Page Title: White with subtle text-shadow */}
      <div>
        <div className="flex items-center gap-2.5">
          <h1
            className="text-2xl font-bold text-white tracking-tight"
            style={{ textShadow: '0 1px 4px rgba(0,0,0,0.55)' }}
          >
            Add New Record
          </h1>
          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-white/20 text-white border border-white/30 backdrop-blur-sm">
            Clerk 3
          </span>
        </div>
        <p
          className="text-white/80 text-sm mt-0.5"
          style={{ textShadow: '0 1px 3px rgba(0,0,0,0.4)' }}
        >
          Record bond details and remarks for a tender
        </p>
      </div>

      {/* ═══════════════════════════════════════════════════════════
          SECTION 1: TENDER SELECT (Search mode, results table, read-only block)
          ═══════════════════════════════════════════════════════════ */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 md:p-8 space-y-6">
        <div className="border-b border-slate-100 pb-4 flex items-center gap-2.5">
          <div className="p-2 bg-[#FFF6E5] rounded-lg text-[#8B0A2B]">
            <Search className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Tender Select</h2>
            <p className="text-xs text-slate-500">Search and select a tender</p>
          </div>
        </div>

        {/* Search Controls */}
        <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3">
          <div className="w-full sm:w-60">
            <select
              value={searchMode}
              onChange={(e) => setSearchMode(e.target.value as 'tenderNumber' | 'plCode')}
              className="w-full h-10 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] focus:border-transparent"
            >
              <option value="tenderNumber">Search by Tender Number</option>
              <option value="plCode">Search by PL Code</option>
            </select>
          </div>

          <div className="flex-1 relative">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                searchMode === 'tenderNumber'
                  ? 'Enter tender number (e.g. WPSII/T/2026/0010)...'
                  : 'Enter PL code (e.g. A0001)...'
              }
              className="w-full h-10 px-3.5 pr-10 rounded-md border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] focus:border-transparent"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  fetchTenders('', searchMode);
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <Button
            type="submit"
            isLoading={isSearching}
            leftIcon={<Search className="w-4 h-4" />}
          >
            Search
          </Button>
        </form>

        {/* Results Table (Scrollable List) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase tracking-wider">
            <span>Tender Search Results</span>
            <span>{tenderList.length} records found</span>
          </div>

          <div className="border border-slate-200 rounded-lg overflow-hidden max-h-60 overflow-y-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-slate-600 uppercase bg-slate-50 border-b border-slate-200 sticky top-0 z-10">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Tender Number</th>
                  <th className="px-4 py-2.5 font-semibold">PL Code</th>
                  <th className="px-4 py-2.5 font-semibold">Description</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {isSearching ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                      <div className="flex items-center justify-center gap-2">
                        <div className="w-4 h-4 border-2 border-[#8B0A2B] border-t-transparent rounded-full animate-spin" />
                        <span>Searching tenders...</span>
                      </div>
                    </td>
                  </tr>
                ) : tenderList.length > 0 ? (
                  tenderList
                    .map((t) => {
                      const isSelected = selectedTender && (selectedTender.id === t.id || (selectedTender as any)._id === t.id);
                      const stage = t.workflowStage || (t as any).workflow_stage || 'clerk1_pending';
                      const isReady = stage === 'clerk3_pending';

                      return (
                        <tr
                          key={t.id || (t as any)._id}
                          className={`transition-colors ${isSelected ? 'bg-[#FFF6E5]/80 font-medium' : isReady ? 'hover:bg-slate-50' : 'opacity-75 bg-slate-50/50'
                            }`}
                        >
                          <td className="px-4 py-2.5 font-medium text-slate-900 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <span>{t.tenderNumber}</span>
                              <WorkflowStageBadgeComponent stage={stage} size="sm" />
                            </div>
                          </td>
                          <td className="px-4 py-2.5 font-mono text-xs text-slate-600 whitespace-nowrap">
                            {t.plCode || '—'}
                          </td>
                          <td className="px-4 py-2.5 text-slate-600 line-clamp-1 max-w-md">
                            {t.description || t.relevantTo || '—'}
                          </td>
                          <td className="px-4 py-2.5 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleSelectTender(t)}
                              className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors ${isSelected
                                ? 'bg-green-600 text-white'
                                : isReady
                                  ? 'bg-gradient-to-r from-[#8B0A2B] to-[#A50D32] hover:from-[#A50D32] hover:to-[#B8143C] text-white shadow-sm'
                                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200'
                                }`}
                            >
                              {isSelected ? 'Selected' : 'Select'}
                            </button>
                          </td>
                        </tr>
                      );
                    })
                ) : (
                  <tr>
                    <td colSpan={4} className="px-4 py-6 text-center text-slate-400 text-sm">
                      {hasSearched ? 'No tenders found matching search criteria.' : 'No tenders available.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Selected Tender Read-Only Block */}
        <div className="pt-2 border-t border-slate-100 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Select Tender
            </span>
            {selectedTender && (
              <button
                type="button"
                onClick={handleClear}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-red-600 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
                <span>Clear Selection</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Tender Number"
              name="roTenderNumber"
              value={selectedTender?.tenderNumber || ''}
              placeholder="No tender selected"
              disabled
              error={errors.tender}
            />
            <Input
              label="PL Code"
              name="roPlCode"
              value={selectedTender?.plCode || ''}
              placeholder="—"
              disabled
            />
            <div className="sm:col-span-2">
              <Input
                label="Description"
                name="roDescription"
                value={selectedTender?.description || ''}
                placeholder="—"
                disabled
              />
            </div>
          </div>
        </div>
      </div>

      {/* Friendly Hint if no tender selected */}
      {isFormDisabled && (
        <div className="p-4 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl text-sm flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0" />
          <span>
            Please select a tender above to fill and save Bid Bond, Performance Bond, and remarks.
          </span>
        </div>
      )}

      {/* MAIN FORM */}
      <form onSubmit={handleSave} className={`space-y-6 ${isFormDisabled ? 'opacity-60 pointer-events-none select-none' : ''}`}>
        {/* SECTION 1: BID BOND VERIFICATION (Clerk 1 details read-only + verification controls per bidder) */}
        <BidBondTabs
          bidBonds={bidBonds}
          readOnly={true}
          isVerificationMode={true}
          sectionTitle="Section 1: Bid Bond Verification"
          isVerifying={isVerifying}
          onVerify={(bidderId, status, note) => handleVerifyBidBond(status, note, bidderId)}
          activeTabIndex={activeBidBondTabIndex}
          onTabChange={setActiveBidBondTabIndex}
        />

        {/* SECTION 2: PERFORMANCE BOND */}
        <Clerk3Sections
          readOnly={isFormDisabled}
          sectionTitles={{
            performanceBond: 'Section 2: Performance Bond'
          }}
          performanceBondNumber={performanceBondNumber}
          onPerformanceBondNumberChange={setPerformanceBondNumber}
          performanceBondBank={performanceBondBank}
          onPerformanceBondBankChange={setPerformanceBondBank}
          performanceBondBranch={performanceBondBranch}
          onPerformanceBondBranchChange={setPerformanceBondBranch}
          performanceBondExpiryDate={performanceBondExpiryDate}
          onPerformanceBondExpiryDateChange={setPerformanceBondExpiryDate}
        />

        {/* ═══════════════════════════════════════════════════════════
            6. BUTTONS: CANCEL, SAVE DRAFT & COMPLETE RECORD
            ═══════════════════════════════════════════════════════════ */}
        {!isFormDisabled && (
          <FormActionBar
            onCancel={handleClear}
            cancelLabel="Cancel"
            cancelDisabled={isSaving || isSubmittingWorkflow}
            submitLabel="Save Draft"
            isSubmitting={isSaving}
            workflowSubmitLabel="Complete Record"
            onWorkflowSubmit={() => setIsSubmitModalOpen(true)}
            isWorkflowSubmitting={isSubmittingWorkflow}
          />
        )}
      </form>

      {/* Workflow Confirmation Modal */}
      <WorkflowConfirmModal
        isOpen={isSubmitModalOpen}
        title="Complete Record"
        message="After submitting you can't edit this record. Continue?"
        confirmLabel="Continue & Complete"
        isSubmitting={isSubmittingWorkflow}
        onConfirm={handleConfirmCompleteRecord}
        onCancel={() => setIsSubmitModalOpen(false)}
      />

      {/* Reject Bid Bond Modal */}
      {rejectModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <XCircle className="w-5 h-5 text-red-600" />
                Reject Bid Bond
              </h3>
              <button
                type="button"
                onClick={() => setRejectModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-slate-600">
              Please enter the reason for rejecting this Bid Bond. Clerk 1 will be notified with this note.
            </p>
            <Textarea
              label="Rejection Reason"
              name="rejectNote"
              placeholder="e.g. Bank guarantee format is invalid, validity period expires before requirement..."
              value={rejectNote}
              onChange={(e) => setRejectNote(e.target.value)}
              rows={3}
              required
            />
            <div className="flex items-center justify-end gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setRejectModalOpen(false)}
                disabled={isVerifying}
              >
                Cancel
              </Button>
              <Button
                type="button"
                className="bg-red-600 hover:bg-red-700 text-white"
                isLoading={isVerifying}
                onClick={() => handleVerifyBidBond('rejected', rejectNote)}
              >
                Confirm Rejection
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
