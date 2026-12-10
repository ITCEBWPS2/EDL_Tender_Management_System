import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Save,
  Plus,
  CheckCircle2,
  AlertCircle,
  Building2,
  X,
  Calendar,
  FileText
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { getBidderFormType } from '../config/bidderFormType';
import { Select } from '../components/ui/Select';
import { Textarea } from '../components/ui/Textarea';
import { DatePicker } from '../components/ui/DatePicker';
import { Modal } from '../components/ui/Modal';
import { FormActionBar } from '../components/shared/FormBottomArea';
import { Record as TmsRecord, Department, CategoryItem, Bidder, BidOpeningCommittee, Supplier } from '../utils/types';
import { apiFetch } from '../utils/api';
import { formatDate } from '../utils/date';
import { useRolePath, getClerkLevel } from '../utils/rolePath';
import { useAuth } from '../context/AuthContext';
import { useSelectedTender } from '../context/SelectedTenderContext';
import { TenderSelectCard } from '../components/clerk/TenderSelectCard';
import { BidderDetailsSection } from '../components/records/sections/BidderDetailsSection';
import { WorkflowStageBanner } from '../components/shared/WorkflowStepper';
import { WorkflowConfirmModal } from '../components/shared/WorkflowConfirmModal';
import { BondTypeSelect } from '../components/common/BondTypeSelect';
import { bondTypeRequiresBank, resolveBondTypeAndBank } from '../utils/bidSecurity';

// Toast notification
function Toast({ message, type, onDismiss }: { message: string; type: 'success' | 'error'; onDismiss: () => void }) {
  return (
    <div
      className={`fixed top-6 right-6 z-[999] flex items-center gap-3 px-5 py-4 rounded-xl shadow-2xl border max-w-md ${
        type === 'success'
          ? 'bg-green-50 border-green-200 text-green-800'
          : 'bg-red-50 border-red-200 text-red-800'
      }`}
    >
      {type === 'success' ? (
        <CheckCircle2 className="w-5 h-5 text-green-600 flex-shrink-0" />
      ) : (
        <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
      )}
      <span className="text-sm font-medium flex-1">{message}</span>
      <button type="button" onClick={onDismiss} className="text-slate-400 hover:text-slate-600 ml-1">
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

export function AddEditRecordPage() {
  const navigate = useNavigate();
  const { path } = useRolePath();
  const { user } = useAuth();
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const isEdit = !!id;

  const isClerk2 = getClerkLevel(user?.role) === 2;

  // General form data
  const [formData, setFormData] = useState<Partial<TmsRecord>>({
    status: 'Under Evaluation',
    remark: 'Under Evaluation'
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(isEdit);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // Dropdown data for non-Clerk-2
  const [departments, setDepartments] = useState<Department[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [bidders, setBidders] = useState<Bidder[]>([]);
  const [committees, setCommitCommittees] = useState<BidOpeningCommittee[]>([]);

  // Supplier state for Clerk 2
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [bidderTenderType, setBidderTenderType] = useState<'service_civil' | 'material' | ''>('');
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>('');
  const [agreementStartDate, setAgreementStartDate] = useState<string>('');
  const [agreementEndDate, setAgreementEndDate] = useState<string>('');
  const [dateOfAward, setDateOfAward] = useState<string>('');
  const [deliveryPeriod, setDeliveryPeriod] = useState<string>('');
  const [dateRangeError, setDateRangeError] = useState<string>('');
  const [approvedDate, setApprovedDate] = useState<string>('');
  const [fileSentToTecSecondTime, setFileSentToTecSecondTime] = useState<string>('');
  const [remark, setRemark] = useState<string>('');
  const [status, setStatus] = useState<string>('Under Evaluation');
  const [finalRemark, setFinalRemark] = useState<string>('');

  const {
    selectedTender: contextSelectedTender,
    setSelectedTender: setContextSelectedTender,
    clearSelectedTender: clearContextSelectedTender
  } = useSelectedTender();

  // Selected Tender for Clerk 2
  const [selectedTender, setSelectedTender] = useState<TmsRecord | null>(null);
  const [, setIsLoadingTender] = useState(false);

  // Workflow submission modal & loading states
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [isSubmittingWorkflow, setIsSubmittingWorkflow] = useState(false);

  // Add Supplier Modal State (Clerk 2)
  const [isSupplierModalOpen, setIsSupplierModalOpen] = useState(false);
  const [newSupplierForm, setNewSupplierForm] = useState({ name: '', address: '', contact: '', email: '', registrationNo: '' });
  const [supplierModalError, setSupplierModalError] = useState<string | null>(null);
  const [isSavingSupplier, setIsSavingSupplier] = useState(false);

  // Toast state
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [isSavingRecord, setIsSavingRecord] = useState(false);

  // Non-Clerk-2: Inline Supplier Modal
  const [isOldSupplierModalOpen, setIsOldSupplierModalOpen] = useState(false);
  const [newSupplier, setNewSupplier] = useState({ name: '', email: '', contact: '', address: '' });
  const [oldSupplierModalError, setOldSupplierModalError] = useState<string | null>(null);
  const [isSavingOldSupplier, setIsSavingOldSupplier] = useState(false);

  const showToast = useCallback((msg: string, type: 'success' | 'error') => {
    setToast({ message: msg, type });
    setTimeout(() => setToast(null), 4500);
  }, []);

  const loadSuppliers = useCallback(async () => {
    try {
      const res = await apiFetch('/api/suppliers');
      if (res.ok) setSuppliers(await res.json());
    } catch (err) {
      console.error('Failed to load suppliers:', err);
    }
  }, []);

  // Helper to apply loaded tender into Clerk 2 state
  const applyTenderData = useCallback((data: TmsRecord) => {
    setSelectedTender(data);
    setContextSelectedTender(data);

    // Initialize/sync Clerk 2 editable fields from the tender record
    if (data.approvedDate) setApprovedDate(String(data.approvedDate).slice(0, 10));
    if (data.fileSentToTecSecondTime) setFileSentToTecSecondTime(String(data.fileSentToTecSecondTime).slice(0, 10));

    if (data.awardedSupplier && typeof data.awardedSupplier === 'object' && (data.awardedSupplier.id || (data.awardedSupplier as any)._id)) {
      setSelectedSupplierId(data.awardedSupplier.id || (data.awardedSupplier as any)._id);
    } else if (typeof data.awardedSupplier === 'string' && data.awardedSupplier) {
      setSelectedSupplierId(data.awardedSupplier);
    }

    if (data.bidderTenderType) setBidderTenderType(data.bidderTenderType as any);
    else if ((data as any).bidder_tender_type) setBidderTenderType((data as any).bidder_tender_type);
    else setBidderTenderType('');

    if (data.serviceAgreementStartDate) setAgreementStartDate(String(data.serviceAgreementStartDate).slice(0, 10));
    if (data.serviceAgreementEndDate) setAgreementEndDate(String(data.serviceAgreementEndDate).slice(0, 10));

    if (data.dateOfAward) setDateOfAward(String(data.dateOfAward).slice(0, 10));
    else if ((data as any).date_of_award) setDateOfAward(String((data as any).date_of_award).slice(0, 10));
    else if ((data as any).awardedDate) setDateOfAward(String((data as any).awardedDate).slice(0, 10));

    if (data.deliveryPeriod) setDeliveryPeriod(data.deliveryPeriod);
    else if ((data as any).delivery_period) setDeliveryPeriod((data as any).delivery_period);

    if (data.remark) setRemark(data.remark);
    if (data.status) setStatus(data.status);
    if (data.finalRemark) setFinalRemark(data.finalRemark);
    else if ((data as any).final_remark) setFinalRemark((data as any).final_remark);
    else if (data.performanceBondRemark) setFinalRemark(data.performanceBondRemark);
  }, [setContextSelectedTender]);

  // Load tender by ID
  const fetchTenderById = useCallback(async (tenderId: string) => {
    setIsLoadingTender(true);
    setFetchError(null);
    try {
      const res = await apiFetch(`/api/records/${tenderId}`);
      if (!res.ok) throw new Error('Failed to load tender details');
      const data: TmsRecord = await res.json();
      applyTenderData(data);
    } catch (err: any) {
      console.error('Error fetching tender by id:', err);
      setFetchError(err.message || 'Failed to load tender details');
    } finally {
      setIsLoadingTender(false);
    }
  }, [applyTenderData]);

  // Track the tender ID currently loaded from URL query/route param
  const lastFetchedTenderIdRef = React.useRef<string | null>(null);

  // Handler for tender selection from TenderSelectCard
  const handleSelectTender = useCallback((t: TmsRecord) => {
    const tid = t.id || (t as any)._id;
    lastFetchedTenderIdRef.current = tid;
    applyTenderData(t);
    setSearchParams({ tenderId: tid }, { replace: true });
    if (errors.tenderNumber) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next.tenderNumber;
        return next;
      });
    }
  }, [applyTenderData, setSearchParams, errors.tenderNumber]);

  // Handler for clearing tender
  const handleClearTender = useCallback(() => {
    lastFetchedTenderIdRef.current = null;
    setSelectedTender(null);
    clearContextSelectedTender();
    setSearchParams({}, { replace: true });
    setApprovedDate('');
    setFileSentToTecSecondTime('');
    setSelectedSupplierId('');
    setBidderTenderType('');
    setAgreementStartDate('');
    setAgreementEndDate('');
    setDateOfAward('');
    setDeliveryPeriod('');
    setRemark('');
    setStatus('Under Evaluation');
    setFinalRemark('');
    showToast('Selection cleared', 'success');
  }, [clearContextSelectedTender, setSearchParams, showToast]);

  // Load suppliers for Clerk 2 once on mount
  useEffect(() => {
    if (isClerk2) {
      loadSuppliers();
    }
  }, [isClerk2, loadSuppliers]);

  // Handle URL param ?tenderId=<id> or route :id
  useEffect(() => {
    if (!isClerk2) return;

    const tenderIdParam = searchParams.get('tenderId') || (isEdit ? id : null);
    if (tenderIdParam) {
      if (lastFetchedTenderIdRef.current !== tenderIdParam) {
        lastFetchedTenderIdRef.current = tenderIdParam;
        fetchTenderById(tenderIdParam);
      }
    } else {
      lastFetchedTenderIdRef.current = null;
    }
  }, [isClerk2, isEdit, id, searchParams, fetchTenderById]);

  // Initial Data Loading for Non-Clerk-2
  useEffect(() => {
    if (getClerkLevel(user?.role) === 1) {
      navigate(isEdit ? `/clerk/clerk1/tenders/edit/${id}` : '/clerk/clerk1/tenders/add', { replace: true });
      return;
    }

    if (isClerk2) {
      setIsLoading(false);
      return;
    }

    // Non-Clerk-2 dropdowns and record loading
    const loadDropdownData = async () => {
      try {
        const [depRes, catRes, bidderRes, committeeRes] = await Promise.all([
          apiFetch('/api/departments'),
          apiFetch('/api/categories'),
          apiFetch('/api/bidders'),
          apiFetch('/api/committees')
        ]);
        if (depRes.ok) setDepartments(await depRes.json());
        if (catRes.ok) setCategories(await catRes.json());
        if (bidderRes.ok) setBidders(await bidderRes.json());
        if (committeeRes.ok) setCommitCommittees(await committeeRes.json());
      } catch (err) {
        console.error('Failed to load dropdown records:', err);
      }
    };

    const loadRecord = async () => {
      if (!isEdit) return;
      setIsLoading(true);
      setFetchError(null);
      try {
        const res = await apiFetch(`/api/records/${id}`);
        if (!res.ok) throw new Error('Failed to fetch tender record details');
        const data = await res.json();
        setFormData({
          ...data,
          id: data._id || data.id,
          bidStartDate: data.bidStartDate ? String(data.bidStartDate).slice(0, 10) : '',
          bidOpenDate: data.bidOpenDate ? String(data.bidOpenDate).slice(0, 10) : '',
          bidClosingDate: data.bidClosingDate ? String(data.bidClosingDate).slice(0, 10) : '',
          approvedDate: data.approvedDate ? String(data.approvedDate).slice(0, 10) : '',
          fileSentToTecDate: data.fileSentToTecDate ? String(data.fileSentToTecDate).slice(0, 10) : '',
          fileSentToTecSecondTime: data.fileSentToTecSecondTime ? String(data.fileSentToTecSecondTime).slice(0, 10) : '',
          bidValidityPeriod: data.bidValidityPeriod ? String(data.bidValidityPeriod).slice(0, 10) : '',
          serviceAgreementStartDate: data.serviceAgreementStartDate ? String(data.serviceAgreementStartDate).slice(0, 10) : '',
          serviceAgreementEndDate: data.serviceAgreementEndDate ? String(data.serviceAgreementEndDate).slice(0, 10) : ''
        });
      } catch (err: any) {
        setFetchError(err.message || 'Failed to load record details');
      } finally {
        setIsLoading(false);
      }
    };

    loadDropdownData();
    loadRecord();
  }, [id, isEdit, isClerk2, user?.role, navigate]);

  // Validate agreement end >= start whenever either changes
  useEffect(() => {
    if (agreementStartDate && agreementEndDate) {
      if (new Date(agreementEndDate) < new Date(agreementStartDate)) {
        setDateRangeError('End Date of Service Agreement must be on or after Start Date.');
      } else {
        setDateRangeError('');
      }
    } else {
      setDateRangeError('');
    }
  }, [agreementStartDate, agreementEndDate]);

  // Clerk 2 Save handler
  const handleClerk2Submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFetchError(null);

    if (!selectedTender || !selectedTender.id) {
      setErrors({ tenderNumber: 'Please select a tender first before saving.' });
      showToast('Please select a tender first before saving.', 'error');
      return;
    }

    if (agreementStartDate && agreementEndDate) {
      if (new Date(agreementEndDate) < new Date(agreementStartDate)) {
        setDateRangeError('End Date of Agreement must be on or after Start Date.');
        showToast('End Date of Agreement must be on or after Start Date.', 'error');
        return;
      }
    }

    setIsSavingRecord(true);
    try {
      const tenderId = selectedTender.id || (selectedTender as any)._id;
      // Send ONLY Clerk 2 fields to update; do not overwrite Clerk 1 fields
      const payload = {
        approvedDate: approvedDate || null,
        fileSentToTecSecondTime: fileSentToTecSecondTime || null,
        bidderTenderType: bidderTenderType || '',
        awardedSupplier: selectedSupplierId || null,
        serviceAgreementStartDate: agreementStartDate || null,
        serviceAgreementEndDate: agreementEndDate || null,
        agreementStartDate: agreementStartDate || null,
        agreementEndDate: agreementEndDate || null,
        dateOfAward: dateOfAward || null,
        deliveryPeriod: deliveryPeriod || ''
      };

      const res = await apiFetch(`/api/records/${tenderId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.message || 'Failed to save record details.');
      }

      const updatedRecord = await res.json().catch(() => null);
      if (updatedRecord) {
        applyTenderData(updatedRecord);
      }

      showToast('Record saved successfully!', 'success');
      return true;
    } catch (err: any) {
      console.error('Error saving record:', err);
      const errMsg = err?.message || 'Error: Failed to save record details. Please check connection.';
      setFetchError(errMsg);
      showToast(errMsg, 'error');
      return false;
    } finally {
      setIsSavingRecord(false);
    }
  };

  const handleClerk2SubmitWrapper = async (e: React.FormEvent) => {
    e.preventDefault();
    const success = await handleClerk2Submit(e);
    if (success) {
      setTimeout(() => {
        navigate(path('/records'));
      }, 1000);
    }
  };

  const handleConfirmSubmitToClerk3 = async () => {
    if (!selectedTender) return;
    const tenderId = selectedTender.id || (selectedTender as any)._id;

    // Save any draft edits first
    const saved = await handleClerk2Submit({ preventDefault: () => {} } as any);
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
        showToast(data.message || 'Failed to submit tender to Clerk 3', 'error');
        return;
      }

      showToast('Sent to Clerk 3', 'success');
      setIsSubmitModalOpen(false);
      setTimeout(() => {
        navigate(path('/records'));
      }, 1200);
    } catch (err: any) {
      console.error('Submit to Clerk 3 error:', err);
      showToast(err.message || 'Network error submitting to Clerk 3', 'error');
    } finally {
      setIsSubmittingWorkflow(false);
    }
  };

  // Clerk 2: Add New Supplier Modal save
  const handleSaveNewSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    setSupplierModalError(null);
    if (!newSupplierForm.name.trim()) {
      setSupplierModalError('Supplier name is required');
      return;
    }
    setIsSavingSupplier(true);
    try {
      const res = await apiFetch('/api/suppliers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newSupplierForm.name.trim(),
          address: newSupplierForm.address.trim(),
          contact: newSupplierForm.contact.trim(),
          email: newSupplierForm.email.trim(),
          registrationNo: newSupplierForm.registrationNo.trim()
        })
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(
          data?.errors ? Object.values(data.errors as Record<string, string>).join(', ') : data?.message || 'Failed to create supplier'
        );
      }
      const created: Supplier = await res.json();
      setSuppliers((prev) => [...prev, created]);
      setSelectedSupplierId(created.id || (created as any)._id || '');
      setIsSupplierModalOpen(false);
      setNewSupplierForm({ name: '', address: '', contact: '', email: '', registrationNo: '' });
      showToast(`Supplier "${created.name}" added and selected successfully.`, 'success');
    } catch (err: any) {
      setSupplierModalError(err?.message || 'Failed to create supplier');
    } finally {
      setIsSavingSupplier(false);
    }
  };

  // Options
  const supplierOptions = [
    { value: '', label: 'Select Supplier...' },
    ...suppliers.map((s) => ({ value: s.id || (s as any)._id || '', label: s.name }))
  ];

  const statusOptions = [
    { value: 'Awarded', label: 'Awarded' },
    { value: 'Cancel', label: 'Cancel' },
    { value: 'Close', label: 'Close' },
    { value: 'Doc Review', label: 'Doc Review' },
    { value: 'Negotiate or Clarification', label: 'Negotiate or Clarification' },
    { value: 'Re-evaluation', label: 'Re-evaluation' },
    { value: 'Reject', label: 'Reject' },
    { value: 'Retender', label: 'Retender' },
    { value: 'Under Evaluation', label: 'Under Evaluation' }
  ];

  const selectedSupplierName = suppliers.find(
    (s) => (s.id || (s as any)._id) === selectedSupplierId
  )?.name;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-12 h-full">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <span className="ml-3 text-slate-600 font-medium">Loading record details...</span>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────
  // RENDER: CLERK 2 REBUILT LAYOUT (MATCHING HAND-DRAWN SKETCH)
  // ─────────────────────────────────────────────────────────────
  if (isClerk2) {
    const clerk2Stage = selectedTender?.workflowStage || (selectedTender as any)?.workflow_stage || 'clerk1_pending';
    // When Clerk 2 is adding or editing a record, Section 3 (Bidder Details) is Clerk 2's primary form.
    // It is editable as long as a tender is selected and not locked past clerk2 (i.e. stage is clerk1_pending or clerk2_pending).
    // If clerk2 already submitted to clerk3 (stage is clerk3_pending or completed), then it is read-only.
    const isClerk2PastStage = !!selectedTender && (clerk2Stage === 'clerk3_pending' || clerk2Stage === 'completed');
    const isClerk2ReadOnly = !selectedTender ? false : isClerk2PastStage;

    return (
      <div className="max-w-7xl mx-auto space-y-6 pb-24">
        {/* Toast Notification */}
        {toast && (
          <Toast message={toast.message} type={toast.type} onDismiss={() => setToast(null)} />
        )}

        {/* Workflow Stage Banner */}
        {selectedTender && (
          <WorkflowStageBanner userRole={user?.role} stage={clerk2Stage} />
        )}

        {/* Page Title: white text with subtle text shadow */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate(path('/records'))}
              className="p-2 hover:bg-white/20 rounded-full transition-colors flex-shrink-0"
              title="Back to Records"
            >
              <ArrowLeft className="w-5 h-5 text-white drop-shadow" />
            </button>
            <div>
              <div className="flex items-center gap-2.5">
                <h1
                  className="text-2xl font-bold text-white tracking-tight"
                  style={{ textShadow: '0 1px 4px rgba(0,0,0,0.55)' }}
                >
                  Add New Record
                </h1>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-white/20 text-white border border-white/30 backdrop-blur-sm">
                  Clerk 2
                </span>
              </div>
              <p
                className="text-white/80 text-sm mt-0.5"
                style={{ textShadow: '0 1px 3px rgba(0,0,0,0.4)' }}
              >
                Create a new tender record
              </p>
            </div>
          </div>
        </div>

        {/* Fetch / Server Error Banner */}
        {fetchError && (
          <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm flex items-center justify-between shadow-sm">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
              <span>{fetchError}</span>
            </div>
            <button
              type="button"
              onClick={() => setFetchError(null)}
              className="text-xs font-semibold text-red-600 hover:text-red-800"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* MAIN FORM */}
        <form id="clerk2RecordForm" onSubmit={handleClerk2SubmitWrapper} className="space-y-6">
          {/* ═══════════════════════════════════════════════════════════
              SECTION 1: TENDER SELECT (REUSABLE CARD)
              ═══════════════════════════════════════════════════════════ */}
          <TenderSelectCard
            title="Section 1: Tender Select"
            subtitle="Search and load registered tender records created by Clerk 1"
            selectedTender={selectedTender}
            onSelectTender={handleSelectTender}
            onClearTender={handleClearTender}
            hasUnsavedChanges={
              !!(
                selectedSupplierId ||
                agreementStartDate ||
                agreementEndDate ||
                dateOfAward ||
                deliveryPeriod ||
                approvedDate ||
                fileSentToTecSecondTime
              )
            }
          />

          {/* ═══════════════════════════════════════════════════════════
              SECTION 2: TENDER DETAILS (READ-ONLY) + PREVIEW DATA PANEL
              ═══════════════════════════════════════════════════════════ */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            {/* Section 2 Card (Left 2 cols on lg) */}
            <div className="lg:col-span-2 bg-white rounded-xl shadow-sm border border-slate-200 p-6 md:p-8 space-y-6">
              {/* Card Header with READ-ONLY badge */}
              <div className="border-b border-slate-100 pb-4 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-slate-100 rounded-lg text-slate-600">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">Section 2: Tender Details</h2>
                    <p className="text-xs text-slate-500">Read-only information created by Clerk 1</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider rounded bg-slate-100 text-slate-600 border border-slate-200">
                    Read-Only
                  </span>
                </div>
              </div>

              {/* Read-Only Tender Identifiers & Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Tender Number (Read-Only) */}
                <Input
                  label="Tender Number"
                  name="roTenderNumber"
                  value={selectedTender?.tenderNumber || ''}
                  placeholder="Select tender in Section 1 above"
                  disabled
                  error={errors.tenderNumber}
                />

                {/* PL Code (Read-Only) */}
                <Input
                  label="PL Code"
                  name="roPlCode"
                  value={selectedTender?.plCode || '—'}
                  disabled
                />

                {/* Relevant to (Unit) (Read-Only) */}
                <Input
                  label="Relevant to (Unit)"
                  name="roRelevantTo"
                  value={selectedTender?.relevantTo || '—'}
                  disabled
                />

                {/* Category (Read-Only) */}
                <Input
                  label="Category"
                  name="roCategory"
                  value={selectedTender?.category || '—'}
                  disabled
                />

                {/* Description (wide) */}
                <div className="sm:col-span-2">
                  <Input
                    label="Description"
                    name="roDescription"
                    value={selectedTender?.description || '—'}
                    disabled
                  />
                </div>
              </div>

              {/* Important Dates (Clerk 1) */}
              <div className="border-t border-slate-100 pt-4 space-y-3">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">
                  Important Dates (Clerk 1)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                    <span className="text-[11px] text-slate-500 block">Bid Start Date</span>
                    <span className="font-semibold text-slate-800 text-sm">
                      {formatDate(selectedTender?.bidStartDate)}
                    </span>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                    <span className="text-[11px] text-slate-500 block">Bid Closing Date</span>
                    <span className="font-semibold text-slate-800 text-sm">
                      {formatDate(selectedTender?.bidClosingDate)}
                    </span>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                    <span className="text-[11px] text-slate-500 block">Bid Opening Date</span>
                    <span className="font-semibold text-slate-800 text-sm">
                      {formatDate(selectedTender?.bidOpenDate)}
                    </span>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                    <span className="text-[11px] text-slate-500 block">File Sent to BEC</span>
                    <span className="font-semibold text-slate-800 text-sm">
                      {formatDate(selectedTender?.fileSentToTecDate)}
                    </span>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                    <span className="text-[11px] text-slate-500 block">Status</span>
                    <span className="font-semibold text-amber-700 text-sm">
                      {selectedTender?.status || 'Under Evaluation'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* PREVIEW DATA PANEL (Right side on lg, below on small screens) */}
            <div className="lg:col-span-1 lg:sticky lg:top-4 space-y-4 min-h-[420px]">
              <div className="bg-white rounded-xl shadow-lg border border-slate-200 overflow-hidden min-h-[420px]">
                {/* Preview Header */}
                <div className="p-5 bg-gradient-to-r from-slate-900 to-slate-800 text-white flex items-center justify-between">
                  <div>
                    <h3 className="font-bold text-base tracking-tight flex items-center gap-2">
                      <span>Preview Data</span>
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">Live tender & record summary</p>
                  </div>
                  <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded bg-white/10 text-amber-300 border border-white/20">
                    Live
                  </span>
                </div>

                {/* Preview Body */}
                <div className="p-5 space-y-4 divide-y divide-slate-100 text-sm">
                  {/* Tender Identifier */}
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">
                      Tender Identifier
                    </span>
                    <p className="font-bold text-slate-900 text-base">
                      {selectedTender?.tenderNumber || 'None selected'}
                    </p>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-slate-500">PL Code:</span>
                      <span className="font-mono font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                        {selectedTender?.plCode || '—'}
                      </span>
                    </div>
                  </div>

                  {/* Section 2 Dates */}
                  <div className="pt-3 space-y-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">
                      Clerk 2 Dates
                    </span>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <span className="text-slate-400 block">Approved Date:</span>
                        <span className="font-medium text-slate-800">{approvedDate || '—'}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">File to BEC (2nd):</span>
                        <span className="font-medium text-slate-800">{fileSentToTecSecondTime || '—'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Bidder & Agreement / Award */}
                  <div className="pt-3 space-y-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">
                      {bidderTenderType === 'material' ? 'Bidder / Material Award' : 'Bidder / Service Agreement'}
                    </span>
                    <p className="font-semibold text-slate-900 text-xs">
                      {selectedSupplierName || 'No supplier selected'}
                    </p>
                    {bidderTenderType === 'material' ? (
                      <div className="grid grid-cols-2 gap-2 text-xs mt-1">
                        <div>
                          <span className="text-slate-400 block">Date of Award:</span>
                          <span className="font-medium text-slate-800">{dateOfAward || '—'}</span>
                        </div>
                        <div>
                          <span className="text-slate-400 block">Delivery Period:</span>
                          <span className="font-medium text-slate-800">{deliveryPeriod || '—'}</span>
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2 text-xs mt-1">
                        <div>
                          <span className="text-slate-400 block">Start Date:</span>
                          <span className="font-medium text-slate-800">{agreementStartDate || '—'}</span>
                        </div>
                        <div>
                          <span className="text-slate-400 block">End Date:</span>
                          <span className="font-medium text-slate-800">{agreementEndDate || '—'}</span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Status & Remarks */}
                  <div className="pt-3 space-y-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">
                      Status & Remarks
                    </span>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500">Remark:</span>
                      <span className="font-semibold text-slate-800">{remark || '—'}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500">Status:</span>
                      <span className="font-bold text-[#bd5d2a]">{status || '—'}</span>
                    </div>
                    {finalRemark && (
                      <div className="text-xs pt-1">
                        <span className="text-slate-400 block">Final Remark:</span>
                        <p className="text-slate-700 italic line-clamp-2 mt-0.5">{finalRemark}</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ═══════════════════════════════════════════════════════════
              SECTION 3: BIDDER DETAILS
              ═══════════════════════════════════════════════════════════ */}
          <BidderDetailsSection
            category={selectedTender?.category}
            title="Section 3: Bidder Details"
            readOnly={isClerk2ReadOnly}
            disabled={!selectedTender}
            bidderTenderType={bidderTenderType}
            onBidderTenderTypeChange={(t) => setBidderTenderType(t)}
            selectedSupplierId={selectedSupplierId}
            onSelectedSupplierIdChange={(id) => setSelectedSupplierId(id)}
            agreementStartDate={agreementStartDate}
            onAgreementStartDateChange={(d) => setAgreementStartDate(d)}
            agreementEndDate={agreementEndDate}
            onAgreementEndDateChange={(d) => setAgreementEndDate(d)}
            dateOfAward={dateOfAward}
            onDateOfAwardChange={(d) => setDateOfAward(d)}
            deliveryPeriod={deliveryPeriod}
            onDeliveryPeriodChange={(p) => setDeliveryPeriod(p)}
            dateRangeError={dateRangeError}
            accentColor="amber"
          />

          {/* ═══════════════════════════════════════════════════════════
              BUTTONS: CANCEL, SAVE DRAFT & SUBMIT TO CLERK 3
              ═══════════════════════════════════════════════════════════ */}
          {!isClerk2ReadOnly && (
            <FormActionBar
              onCancel={() => navigate(path('/records'))}
              cancelLabel="Cancel"
              cancelDisabled={isSavingRecord || isSubmittingWorkflow}
              submitLabel="Save Draft"
              isSubmitting={isSavingRecord}
              formId="clerk2RecordForm"
              workflowSubmitLabel="Submit to Clerk 3"
              onWorkflowSubmit={() => {
                if (!selectedTender) {
                  showToast('Please select a tender first', 'error');
                  return;
                }
                setIsSubmitModalOpen(true);
              }}
              isWorkflowSubmitting={isSubmittingWorkflow}
            />
          )}
        </form>

        {/* Workflow Confirmation Modal */}
        <WorkflowConfirmModal
          isOpen={isSubmitModalOpen}
          title="Submit to Clerk 3"
          message="After submitting you can't edit this record. Continue?"
          confirmLabel="Continue & Submit"
          isSubmitting={isSubmittingWorkflow}
          onConfirm={handleConfirmSubmitToClerk3}
          onCancel={() => setIsSubmitModalOpen(false)}
        />

        {/* Add New Supplier Modal (Clerk 2) */}
        {isSupplierModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden flex flex-col">
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-amber-50 rounded-lg text-[#bd5d2a]">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">Add New Supplier</h3>
                    <p className="text-xs text-slate-500">Register a new vendor/supplier</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsSupplierModalOpen(false);
                    setSupplierModalError(null);
                  }}
                  className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleSaveNewSupplier} className="p-6 space-y-4">
                {supplierModalError && (
                  <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-600" />
                    <span>{supplierModalError}</span>
                  </div>
                )}
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Supplier Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="newSupplierName"
                    type="text"
                    value={newSupplierForm.name}
                    onChange={(e) => setNewSupplierForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder="e.g. Lanka Electricity Engineering Ltd"
                    required
                    className="w-full h-10 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#bd5d2a]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Address</label>
                  <input
                    type="text"
                    value={newSupplierForm.address}
                    onChange={(e) => setNewSupplierForm((p) => ({ ...p, address: e.target.value }))}
                    placeholder="e.g. No. 45, Galle Road, Colombo 03"
                    className="w-full h-10 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#bd5d2a]"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Contact Number</label>
                    <input
                      type="text"
                      value={newSupplierForm.contact}
                      onChange={(e) => setNewSupplierForm((p) => ({ ...p, contact: e.target.value }))}
                      placeholder="e.g. +94 11 234 5678"
                      className="w-full h-10 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#bd5d2a]"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Email Address</label>
                    <input
                      type="email"
                      value={newSupplierForm.email}
                      onChange={(e) => setNewSupplierForm((p) => ({ ...p, email: e.target.value }))}
                      placeholder="e.g. info@supplier.lk"
                      className="w-full h-10 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#bd5d2a]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Registration No.</label>
                  <input
                    type="text"
                    value={newSupplierForm.registrationNo}
                    onChange={(e) => setNewSupplierForm((p) => ({ ...p, registrationNo: e.target.value }))}
                    placeholder="e.g. PV-12345 / REG-2024"
                    className="w-full h-10 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#bd5d2a]"
                  />
                </div>
                <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 mt-6">
                  <button
                    type="button"
                    onClick={() => {
                      setIsSupplierModalOpen(false);
                      setSupplierModalError(null);
                    }}
                    disabled={isSavingSupplier}
                    className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingSupplier}
                    className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#bd5d2a] hover:bg-[#a34e22] rounded-lg transition-colors disabled:opacity-50 shadow-sm"
                  >
                    {isSavingSupplier ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <Save className="w-4 h-4" />
                        Save Supplier
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────
  // RENDER: NON-CLERK-2 (ADMIN / PROCUREMENT / CLERK 3 / ETC.)
  // ─────────────────────────────────────────────────────────────
  const departmentOptions = [
    ...(departments?.filter((d) => !d.status || d.status.toLowerCase() === 'active').map((d) => ({
      value: d.name,
      label: d.name
    })) || []),
    { value: 'Other', label: 'Other' }
  ];

  const categoryOptions =
    categories?.filter((c) => !c.status || c.status.toLowerCase() === 'active').map((c) => ({
      value: c.name,
      label: c.name
    })) || [];

  const bidderOptions =
    bidders?.map((b) => ({
      value: b.name,
      label: b.name
    })) || [];

  const committeeOptions = (committees || [])
    .filter((c) => !c.status || c.status.toLowerCase() === 'active')
    .map((c) => {
      const num = c.committeeNumber || (c as any).committee_number || '';
      return { value: num, label: num };
    })
    .filter((opt) => opt.value !== '');

  const handleCommitteeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const committeeNumber = e.target.value;
    const committee = committees.find(
      (c) => (c.committeeNumber || (c as any).committee_number) === committeeNumber
    );

    setFormData((prev) => ({
      ...prev,
      tecCommitteeNumber: committeeNumber,
      tecChairman: committee?.member1 || (committee as any)?.member1 || '',
      tecMember1: committee?.member2 || (committee as any)?.member2 || '',
      tecMember2: committee?.member3 || (committee as any)?.member3 || '',
      tecMember3: committee?.member4 || (committee as any)?.member4 || ''
    }));
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value
    }));
  };

  const handleNonClerk2Submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const url = isEdit ? `/api/records/${id}` : '/api/records';
      const method = isEdit ? 'PUT' : 'POST';
      const res = await apiFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ message: 'Failed to save' }));
        alert(err.message || 'Error: Failed to save tender record details.');
        return;
      }
      navigate(path('/records'));
    } catch (err) {
      console.error(err);
      alert('Error: Failed to save tender record details.');
    }
  };

  const handleSaveInlineSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    setOldSupplierModalError(null);
    if (!newSupplier.name.trim()) {
      setOldSupplierModalError('Supplier name is required');
      return;
    }
    setIsSavingOldSupplier(true);
    try {
      const res = await apiFetch('/api/bidders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newSupplier)
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ message: 'Failed to create supplier' }));
        throw new Error(err.message || 'Failed to create supplier');
      }
      const createdBidder: Bidder = await res.json();
      setBidders((prev) => [...prev, createdBidder]);
      setFormData((prev) => ({ ...prev, awardedTo: createdBidder.name }));
      setIsOldSupplierModalOpen(false);
      setNewSupplier({ name: '', email: '', contact: '', address: '' });
    } catch (err: any) {
      setOldSupplierModalError(err.message || 'Failed to create supplier');
    } finally {
      setIsSavingOldSupplier(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto h-[calc(100vh-140px)] flex flex-col">
      {toast && (
        <Toast message={toast.message} type={toast.type} onDismiss={() => setToast(null)} />
      )}
      <div className="flex-shrink-0 flex items-center gap-4 mb-6">
        <button
          onClick={() => navigate(path('/records'))}
          className="p-2 hover:bg-white/20 rounded-full transition-colors flex-shrink-0"
        >
          <ArrowLeft className="w-5 h-5 text-white drop-shadow" />
        </button>
        <div>
          <h2
            className="text-2xl font-bold text-white"
            style={{ textShadow: '0 1px 4px rgba(0,0,0,0.55)' }}
          >
            {isEdit ? 'Edit Record' : 'Add New Record'}
          </h2>
          <p className="text-white/75 text-sm mt-0.5" style={{ textShadow: '0 1px 3px rgba(0,0,0,0.4)' }}>
            {isEdit ? `Editing tender ${formData.tenderNumber}` : 'Create a new tender record'}
          </p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar">
        {fetchError && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 text-red-600 rounded-lg text-sm">
            {fetchError}
          </div>
        )}
        <form id="recordForm" onSubmit={handleNonClerk2Submit} className="space-y-6 pb-24">
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 md:p-8">
            <h3 className="text-lg font-semibold text-slate-900 mb-6 pb-3 border-b border-slate-100">
              Tender Information
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Input
                label="Tender Number"
                name="tenderNumber"
                value={formData.tenderNumber || ''}
                onChange={handleChange}
                error={errors.tenderNumber}
                placeholder="e.g. TEC-2023-001"
              />
              <Select
                label="Relevant To (Unit)"
                name="relevantTo"
                value={formData.relevantTo || ''}
                onChange={handleChange}
                options={departmentOptions}
              />
              <Select
                label="Category"
                name="category"
                value={formData.category || ''}
                onChange={handleChange}
                options={categoryOptions}
              />
              <div className="md:col-span-2">
                <Textarea
                  label="Description"
                  name="description"
                  value={formData.description || ''}
                  onChange={handleChange}
                  placeholder="Detailed description of the tender..."
                  rows={4}
                />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 md:p-8">
            <h3 className="text-lg font-semibold text-slate-900 mb-6 pb-3 border-b border-slate-100">
              Important Dates
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <DatePicker label="Bid Start Date" name="bidStartDate" value={formData.bidStartDate || ''} onChange={handleChange} />
              <DatePicker label="Tender Open Date" name="bidOpenDate" value={formData.bidOpenDate || ''} onChange={handleChange} />
              <DatePicker label="Bid Closing Date" name="bidClosingDate" value={formData.bidClosingDate || ''} onChange={handleChange} />
              <DatePicker label="Approved Date" name="approvedDate" value={formData.approvedDate || ''} onChange={handleChange} />
              <DatePicker label="File Sent to BEC on" name="fileSentToTecDate" value={formData.fileSentToTecDate || ''} onChange={handleChange} />
              <DatePicker label="File Sent to BEC on Second Time" name="fileSentToTecSecondTime" value={formData.fileSentToTecSecondTime || ''} onChange={handleChange} />
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 md:p-8">
            <h3 className="text-lg font-semibold text-slate-900 mb-6 pb-3 border-b border-slate-100">
              Bid Bond
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Input label="Bid Bond Number" name="bidBondNumber" value={formData.bidBondNumber || ''} onChange={handleChange} placeholder="e.g. BB-2023-001" />
              <BondTypeSelect
                label="Bank / PIV / Cheque"
                namePrefix="addEditBidBond"
                bondType={formData.bidBondType || ''}
                bank={formData.bidBondBank || ''}
                onChange={({ bondType: nextType, bank: nextBank }) =>
                  setFormData((prev) => ({
                    ...prev,
                    bidBondType: nextType,
                    bidBondBank: nextType === 'piv' || !nextType ? '' : nextBank
                  }))
                }
              />
              <DatePicker label="Bid Bond Expired on" name="bidValidityPeriod" value={formData.bidValidityPeriod || ''} onChange={handleChange} />
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 md:p-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Select label="Status" name="status" value={formData.status || 'Under Evaluation'} onChange={handleChange} options={statusOptions} />
              <Input label="Remark" name="remark" value={formData.remark || ''} onChange={handleChange} placeholder="Type a remark..." />
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 md:p-8">
            <h3 className="text-lg font-semibold text-slate-900 mb-6 pb-3 border-b border-slate-100">
              BEC Committee
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Select label="BEC Committee Number" name="tecCommitteeNumber" value={formData.tecCommitteeNumber || ''} onChange={handleCommitteeChange} options={committeeOptions} />
              <div className="bg-slate-50/80 backdrop-blur-sm rounded-lg p-5 border border-slate-100 space-y-3">
                <div className="flex items-center justify-between py-1 border-b border-white/50">
                  <span className="text-sm font-medium text-slate-500 uppercase tracking-wider">Chairman</span>
                  <span className="text-sm text-slate-900 font-bold">{formData.tecChairman || '—'}</span>
                </div>
                <div className="flex items-center justify-between py-1 border-b border-white/50">
                  <span className="text-sm font-medium text-slate-500 uppercase tracking-wider">Member 1</span>
                  <span className="text-sm text-slate-800 font-semibold">{formData.tecMember1 || '—'}</span>
                </div>
                <div className="flex items-center justify-between py-1 border-b border-white/50">
                  <span className="text-sm font-medium text-slate-500 uppercase tracking-wider">Member 2</span>
                  <span className="text-sm text-slate-800 font-semibold">{formData.tecMember2 || '—'}</span>
                </div>
                <div className="flex items-center justify-between py-1">
                  <span className="text-sm font-medium text-slate-500 uppercase tracking-wider">Member 3 (Optional)</span>
                  <span className="text-sm text-slate-800 font-semibold">{formData.tecMember3 || '—'}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 md:p-8">
            <div className="flex items-center justify-between mb-6 pb-3 border-b border-slate-100">
              <h3 className="text-lg font-semibold text-slate-900">Selected Bidder Details</h3>
              <Button type="button" variant="secondary" onClick={() => setIsOldSupplierModalOpen(true)} leftIcon={<Plus className="w-4 h-4" />} className="text-xs py-1.5">
                Add New Supplier
              </Button>
            </div>
            {(() => {
              const legacyFormType = getBidderFormType(formData.category);
              return (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="md:col-span-2">
                    <Select label="Awarded To (Supplier)" name="awardedTo" value={formData.awardedTo || ''} onChange={handleChange} options={bidderOptions} />
                  </div>
                  {legacyFormType === 'agreement' ? (
                    <>
                      <DatePicker label="Start Date of Agreement" name="serviceAgreementStartDate" value={formData.serviceAgreementStartDate || ''} onChange={handleChange} />
                      <DatePicker label="End Date of Agreement" name="serviceAgreementEndDate" value={formData.serviceAgreementEndDate || ''} onChange={handleChange} />
                    </>
                  ) : (
                    <>
                      <DatePicker label="Date of Award" name="dateOfAward" value={formData.dateOfAward || ''} onChange={handleChange} />
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Delivery Period</label>
                        <input
                          type="text"
                          name="deliveryPeriod"
                          placeholder="e.g. 90 days or 60 days from award"
                          value={formData.deliveryPeriod || ''}
                          onChange={handleChange}
                          className="w-full h-10 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] focus:border-transparent"
                        />
                      </div>
                    </>
                  )}
                </div>
              );
            })()}
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 md:p-8">
            <h3 className="text-lg font-semibold text-slate-900 mb-6 pb-3 border-b border-slate-100">
              Performance Bond
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Input label="Performance Bond Number" name="performanceBondNumber" value={formData.performanceBondNumber || ''} onChange={handleChange} placeholder="e.g. PB-2023-001" />
              <BondTypeSelect
                label="Bank / PIV / Cheque"
                namePrefix="addEditPerfBond"
                bondType={formData.performanceBondType || ''}
                bank={formData.performanceBondBank || ''}
                onChange={({ bondType: nextType, bank: nextBank }) =>
                  setFormData((prev) => ({
                    ...prev,
                    performanceBondType: nextType,
                    performanceBondBank: nextType === 'piv' || !nextType ? '' : nextBank,
                    performanceBondBranch: nextType === 'piv' || !nextType ? '' : prev.performanceBondBranch
                  }))
                }
              />
              {bondTypeRequiresBank(resolveBondTypeAndBank(formData.performanceBondType, formData.performanceBondBank).bondType) && (
                <Input label="Branch" name="performanceBondBranch" value={formData.performanceBondBranch || ''} onChange={handleChange} placeholder="Enter branch" />
              )}
              <DatePicker label="Validity Period (Expiry Date)" name="performanceBondExpiryDate" value={formData.performanceBondExpiryDate || (formData as any).performanceBondExpiry || ''} onChange={handleChange} />
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 md:p-8">
            <Textarea label="Final Remark" name="performanceBondRemark" value={formData.performanceBondRemark || ''} onChange={handleChange} placeholder="Final remarks and additional notes..." rows={4} />
          </div>

          <div className="sticky bottom-0 z-30 mt-4 flex items-center justify-end gap-4 bg-white/95 backdrop-blur-md rounded-xl shadow-lg border border-slate-200 px-6 py-4 ring-1 ring-slate-100">
            <Button type="button" variant="secondary" onClick={() => navigate(path('/records'))}>
              Cancel
            </Button>
            <Button type="submit" form="recordForm" leftIcon={<Save className="w-4 h-4" />}>
              Save Record
            </Button>
          </div>
        </form>
      </div>

      <Modal
        isOpen={isOldSupplierModalOpen}
        onClose={() => {
          setIsOldSupplierModalOpen(false);
          setOldSupplierModalError(null);
          setNewSupplier({ name: '', email: '', contact: '', address: '' });
        }}
        title="Add New Supplier"
        footer={
          <div className="flex gap-3">
            <Button type="button" variant="secondary" onClick={() => { setIsOldSupplierModalOpen(false); setOldSupplierModalError(null); }}>Cancel</Button>
            <Button type="button" onClick={handleSaveInlineSupplier} isLoading={isSavingOldSupplier} leftIcon={<Save className="w-4 h-4" />}>Save Supplier</Button>
          </div>
        }
      >
        <form onSubmit={handleSaveInlineSupplier} className="space-y-4">
          {oldSupplierModalError && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-600 rounded-md text-sm">{oldSupplierModalError}</div>
          )}
          <Input label="Supplier / Company Name" value={newSupplier.name} onChange={(e) => setNewSupplier((prev) => ({ ...prev, name: e.target.value }))} placeholder="e.g. Lanka Electrical Co." required />
          <Input label="Email Address" type="email" value={newSupplier.email} onChange={(e) => setNewSupplier((prev) => ({ ...prev, email: e.target.value }))} placeholder="e.g. info@lankaelectrical.lk" />
          <Input label="Contact Number (+94 format)" value={newSupplier.contact} onChange={(e) => setNewSupplier((prev) => ({ ...prev, contact: e.target.value }))} placeholder="e.g. +94771234567" />
          <Textarea label="Address" value={newSupplier.address} onChange={(e) => setNewSupplier((prev) => ({ ...prev, address: e.target.value }))} placeholder="Supplier address..." rows={2} />
        </form>
      </Modal>
    </div>
  );
}
