import React, { useEffect, useState, useMemo } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  AlertCircle,
  Save,
  Trash2,
  Edit2,
  Layers,
  Package,
  Wrench,
  Check,
  FileQuestion,
  ExternalLink,
  Download,
  FileSpreadsheet,
  Plus,
  Boxes,
  ArrowLeft
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { DatePicker } from '../../components/ui/DatePicker';
import { PillTabs } from '../../components/ui/PillTabs';
import { TenderSelectCard } from '../../components/clerk/TenderSelectCard';
import { WorkflowStageBanner } from '../../components/shared/WorkflowStepper';
import { useAuth } from '../../context/AuthContext';
import { PoleRecord, MaterialRecord, ServiceRecord, Record as TmsRecord } from '../../utils/types';
import { apiFetch } from '../../utils/api';
import { useSelectedTender } from '../../context/SelectedTenderContext';
import { mapTenderToClerk2Defaults } from '../../utils/mapTenderToClerk2Defaults';

export function Clerk2TenderManagePage({
  embeddedInAdmin = false,
  recordId
}: {
  embeddedInAdmin?: boolean;
  recordId?: string;
} = {}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    selectedTender,
    setSelectedTender,
    selectTenderById,
    clearSelectedTender,
    isLoadingTender: isContextLoadingTender
  } = useSelectedTender();

  const [isLoadingTender, setIsLoadingTender] = useState(false);

  // Tab selection: 'poles' | 'materials' | 'service'
  const [activeTab, setActiveTab] = useState<'poles' | 'materials' | 'service'>('poles');

  // Sub-items data
  const [poles, setPoles] = useState<PoleRecord[]>([]);
  const [materials, setMaterials] = useState<MaterialRecord[]>([]);
  const [services, setServices] = useState<ServiceRecord[]>([]);

  // Suppliers master list
  const [suppliersList, setSuppliersList] = useState<{ id: string; name: string }[]>([]);

  // Pole Form State
  const [poleType, setPoleType] = useState<'RC' | 'PS'>('RC');
  const [poleLength, setPoleLength] = useState<string>('8');
  const [poleWeight, setPoleWeight] = useState<string>('100');
  const [totalPoles, setTotalPoles] = useState<string>('');
  const [unitPrice, setUnitPrice] = useState<string>('');
  const [serialNumberAssign, setSerialNumberAssign] = useState('');
  const [batchNo, setBatchNo] = useState('');
  const [batchQuantity, setBatchQuantity] = useState('');
  const [deliveryDate, setDeliveryDate] = useState('');
  const [readyLetterReceivedDate, setReadyLetterReceivedDate] = useState('');
  const [testingTeamAppointedDate, setTestingTeamAppointedDate] = useState('');
  const [teamMembers, setTeamMembers] = useState('');
  const [testReportReceivedOn, setTestReportReceivedOn] = useState('');
  const [deliveredQuantity, setDeliveredQuantity] = useState('');
  const [grnSignedDate, setGrnSignedDate] = useState('');
  const [paymentProcessDate, setPaymentProcessDate] = useState('');
  const [poleSupplier, setPoleSupplier] = useState('');
  const [poleSupplierName, setPoleSupplierName] = useState('');
  const [poleAwardedDate, setPoleAwardedDate] = useState('');
  const [polePerformanceBondExpiry, setPolePerformanceBondExpiry] = useState('');
  const [poleDeliveryDueDate, setPoleDeliveryDueDate] = useState('');
  const [poleTestedSerialNumbers, setPoleTestedSerialNumbers] = useState('');
  const [poleTestPass, setPoleTestPass] = useState<'Yes' | 'No' | ''>('');
  const [poleRemarks, setPoleRemarks] = useState('');
  const [editingPoleId, setEditingPoleId] = useState<string | null>(null);
  const [isExportingTenderPoles, setIsExportingTenderPoles] = useState(false);

  // Material Form State
  const [matItemCode, setMatItemCode] = useState('');
  const [matNoPl, setMatNoPl] = useState(false);
  const [matDescription, setMatDescription] = useState('');
  const [matQuantity, setMatQuantity] = useState('');
  const [matUnit, setMatUnit] = useState('Nos');
  const [matUnitPrice, setMatUnitPrice] = useState('');
  const [matAwardedSupplier, setMatAwardedSupplier] = useState('');
  const [matAwardDate, setMatAwardDate] = useState('');
  const [matAwardGroupId, setMatAwardGroupId] = useState('');
  const [matAwardTotalPrice, setMatAwardTotalPrice] = useState('');
  const [matPaymentDate, setMatPaymentDate] = useState('');
  const [editingMaterialId, setEditingMaterialId] = useState<string | null>(null);
  const [isExportingTenderMaterials, setIsExportingTenderMaterials] = useState(false);

  // Service Form State
  const [srvDescription, setSrvDescription] = useState('');
  const [srvAwardedPrice, setSrvAwardedPrice] = useState('');
  const [srvServiceType, setSrvServiceType] = useState<string>('');
  const [srvAwardedSupplier, setSrvAwardedSupplier] = useState<string>('');
  const [srvAwardedDate, setSrvAwardedDate] = useState<string>('');
  const [srvAwardedPriceExVat, setSrvAwardedPriceExVat] = useState<string>('');
  const [srvContractStartDate, setSrvContractStartDate] = useState<string>('');
  const [srvContractEndDate, setSrvContractEndDate] = useState<string>('');
  const [srvPerformanceBondExpiry, setSrvPerformanceBondExpiry] = useState<string>('');
  const [srvNote, setSrvNote] = useState<string>('');
  const [editingServiceId, setEditingServiceId] = useState<string | null>(null);
  const [isExportingTenderServices, setIsExportingTenderServices] = useState(false);

  // Status & Notification states
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isSavingPole, setIsSavingPole] = useState(false);
  const [isSavingMaterial, setIsSavingMaterial] = useState(false);
  const [isSavingService, setIsSavingService] = useState(false);

  // Auto-fill matching Clerk 2 fields from Clerk 1 tender data when a tender is selected
  useEffect(() => {
    if (!selectedTender) return;
    const defaults = mapTenderToClerk2Defaults(selectedTender);
    if (!editingMaterialId) {
      setMatItemCode((prev) => prev || defaults.matItemCode);
      setMatDescription((prev) => prev || defaults.matDescription);
    }
    if (!editingServiceId) {
      setSrvDescription((prev) => prev || defaults.srvDescription);
      setSrvServiceType((prev) => prev || defaults.srvServiceType);
    }
  }, [selectedTender, editingMaterialId, editingServiceId]);

  const resetPoleForm = () => {
    setEditingPoleId(null);
    setTotalPoles('');
    setUnitPrice('');
    setSerialNumberAssign('');
    setBatchNo('');
    setBatchQuantity('');
    setDeliveryDate('');
    setReadyLetterReceivedDate('');
    setTestingTeamAppointedDate('');
    setTeamMembers('');
    setTestReportReceivedOn('');
    setDeliveredQuantity('');
    setGrnSignedDate('');
    setPaymentProcessDate('');
    setPoleSupplier('');
    setPoleSupplierName('');
    setPoleAwardedDate('');
    setPolePerformanceBondExpiry('');
    setPoleDeliveryDueDate('');
    setPoleTestedSerialNumbers('');
    setPoleTestPass('');
    setPoleRemarks('');
  };

  const resetMaterialForm = () => {
    setEditingMaterialId(null);
    setMatItemCode('');
    setMatNoPl(false);
    setMatDescription('');
    setMatQuantity('');
    setMatUnit('Nos');
    setMatUnitPrice('');
    setMatAwardedSupplier('');
    setMatAwardDate('');
    setMatAwardGroupId('');
    setMatAwardTotalPrice('');
    setMatPaymentDate('');
  };

  const resetServiceForm = () => {
    setEditingServiceId(null);
    setSrvDescription('');
    setSrvAwardedPrice('');
    setSrvServiceType('');
    setSrvAwardedSupplier('');
    setSrvAwardedDate('');
    setSrvAwardedPriceExVat('');
    setSrvContractStartDate('');
    setSrvContractEndDate('');
    setSrvPerformanceBondExpiry('');
    setSrvNote('');
  };

  const loadSubItems = async (tenderId: string) => {
    try {
      const [poleRes, matRes, srvRes] = await Promise.all([
        apiFetch(`/api/tenders/${tenderId}/poles`),
        apiFetch(`/api/tenders/${tenderId}/materials`),
        apiFetch(`/api/tenders/${tenderId}/service`)
      ]);
      if (poleRes.ok) setPoles(await poleRes.json());
      if (matRes.ok) setMaterials(await matRes.json());
      if (srvRes.ok) setServices(await srvRes.json());
    } catch (err) {
      console.error('Failed to load tender sub-items:', err);
    }
  };

  const applyLoadedTender = (tender: any) => {
    if (!tender) {
      setPoles([]);
      setMaterials([]);
      setServices([]);
      return;
    }

    // Auto-select tab according to category
    const cat = (tender.category || '').toLowerCase();
    if (cat.includes('pole')) {
      setActiveTab('poles');
    } else if (cat.includes('service') || cat.includes('consult')) {
      setActiveTab('service');
    } else if (cat.includes('material') || cat.includes('good') || cat.includes('civil') || cat.includes('work')) {
      setActiveTab('materials');
    }

    // Load sub-items
    loadSubItems(tender.id || tender._id);
  };

  const handleSelectTender = (t: TmsRecord) => {
    setSelectedTender(t);
    applyLoadedTender(t);
    setSearchParams({ tenderId: t.id || (t as any)._id });
    setStatusMessage({ type: 'success', text: `Tender ${t.tenderNumber} selected.` });
  };

  const handleClearTender = () => {
    clearSelectedTender();
    setSelectedTender(null);
    setPoles([]);
    setMaterials([]);
    setServices([]);
    resetPoleForm();
    resetMaterialForm();
    resetServiceForm();
    setSearchParams({}, { replace: true });
    setStatusMessage({ type: 'success', text: 'Selection cleared' });
  };

  const tenderSelectRef = React.useRef<HTMLDivElement>(null);

  const clerk2Stage = selectedTender?.workflowStage || (selectedTender as any)?.workflow_stage || 'clerk1_pending';
  const isStageReady = selectedTender ? clerk2Stage === 'clerk2_pending' : false;
  const isFormDisabled = !selectedTender || !isStageReady;

  const handleChangeTenderClick = () => {
    handleClearTender();
    if (tenderSelectRef.current) {
      tenderSelectRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      const input = tenderSelectRef.current.querySelector('input');
      if (input) input.focus();
    }
  };

  // Synchronize when selectedTender changes (from context or initial load)
  useEffect(() => {
    if (selectedTender) {
      applyLoadedTender(selectedTender);
    }
  }, [selectedTender]);

  useEffect(() => {
    const tid = recordId || searchParams.get('tenderId');
    if (tid && (!selectedTender || (selectedTender.id !== tid && (selectedTender as any)._id !== tid))) {
      setIsLoadingTender(true);
      selectTenderById(tid).finally(() => setIsLoadingTender(false));
    } else if (!tid && selectedTender) {
      // If URL does not have tenderId, clear selection so reload or navigate-away doesn't keep it
      setSelectedTender(null);
      setPoles([]);
      setMaterials([]);
      setServices([]);
    }
  }, [recordId, searchParams, selectTenderById, selectedTender, setSelectedTender]);

  // Fetch suppliers list for dropdown
  useEffect(() => {
    apiFetch('/api/suppliers')
      .then(res => res.ok ? res.json() : [])
      .then(data => {
        if (Array.isArray(data)) {
          setSuppliersList(data.map((s: any) => ({
            id: s.id || s._id,
            name: s.name
          })));
        }
      })
      .catch(() => {});
  }, []);

  // Computed pole label live
  const computedPoleLabel = useMemo(() => {
    const l = poleLength || '0';
    const w = poleWeight || '0';
    return `${l}m/${w}kg ${poleType} Pole`;
  }, [poleLength, poleWeight, poleType]);

  // Computed pole total price live
  const computedPoleTotal = useMemo(() => {
    const q = parseFloat(totalPoles) || 0;
    const u = parseFloat(unitPrice) || 0;
    return q * u;
  }, [totalPoles, unitPrice]);

  // --- SAVE POLE BATCH ---
  const handleSavePole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTender || isFormDisabled) return;

    if (!totalPoles || parseFloat(totalPoles) <= 0) {
      setStatusMessage({ type: 'error', text: 'Total number of poles must be greater than 0' });
      return;
    }
    if (!unitPrice || parseFloat(unitPrice) <= 0) {
      setStatusMessage({ type: 'error', text: 'Unit price must be greater than 0' });
      return;
    }

    setIsSavingPole(true);
    setStatusMessage(null);

    const payload = {
      poleType,
      poleLength: parseFloat(poleLength) || 0,
      poleWeight: parseFloat(poleWeight) || 0,
      totalPoles: parseFloat(totalPoles),
      unitPrice: parseFloat(unitPrice),
      serialNumberAssign: serialNumberAssign.trim(),
      batchNo: batchNo.trim(),
      batchQuantity: parseFloat(batchQuantity) || 0,
      deliveryDate: deliveryDate || null,
      readyLetterReceivedDate: readyLetterReceivedDate || null,
      testingTeamAppointedDate: testingTeamAppointedDate || null,
      teamMembers: teamMembers.trim(),
      testReportReceivedOn: testReportReceivedOn || null,
      deliveredQuantity: parseFloat(deliveredQuantity) || 0,
      grnSignedDate: grnSignedDate || null,
      paymentProcessDate: paymentProcessDate || null,
      supplier: poleSupplier || null,
      supplierName: poleSupplierName.trim(),
      awardedDate: poleAwardedDate || null,
      performanceBondExpiry: polePerformanceBondExpiry || null,
      deliveryDueDate: poleDeliveryDueDate || null,
      testedSerialNumbers: poleTestedSerialNumbers.trim(),
      testPass: poleTestPass || '',
      remarks: poleRemarks.trim()
    };

    try {
      const url = editingPoleId
        ? `/api/tenders/${selectedTender.id}/poles/${editingPoleId}`
        : `/api/tenders/${selectedTender.id}/poles`;
      const method = editingPoleId ? 'PUT' : 'POST';

      const res = await apiFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.message || 'Failed to save pole batch');
      }

      const saved: PoleRecord = await res.json();
      if (editingPoleId) {
        setPoles(prev => prev.map(p => p.id === editingPoleId ? saved : p));
        setEditingPoleId(null);
      } else {
        setPoles(prev => [saved, ...prev]);
      }

      // Reset pole form
      resetPoleForm();

      setStatusMessage({ type: 'success', text: 'Pole batch saved successfully' });
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err?.message || 'Failed to save pole record' });
    } finally {
      setIsSavingPole(false);
    }
  };

  const handleEditPole = (p: PoleRecord) => {
    setEditingPoleId(p.id);
    setPoleType(p.poleType || 'RC');
    setPoleLength(String(p.poleLength || '8'));
    setPoleWeight(String(p.poleWeight || '100'));
    setTotalPoles(String(p.totalPoles || ''));
    setUnitPrice(String(p.unitPrice || ''));
    setSerialNumberAssign(p.serialNumberAssign || '');
    setBatchNo(p.batchNo || '');
    setBatchQuantity(p.batchQuantity ? String(p.batchQuantity) : '');
    setDeliveryDate(p.deliveryDate ? p.deliveryDate.slice(0, 10) : '');
    setReadyLetterReceivedDate(p.readyLetterReceivedDate ? p.readyLetterReceivedDate.slice(0, 10) : '');
    setTestingTeamAppointedDate(p.testingTeamAppointedDate ? p.testingTeamAppointedDate.slice(0, 10) : '');
    setTeamMembers(p.teamMembers || '');
    setTestReportReceivedOn(p.testReportReceivedOn ? p.testReportReceivedOn.slice(0, 10) : '');
    setDeliveredQuantity(p.deliveredQuantity ? String(p.deliveredQuantity) : '');
    setGrnSignedDate(p.grnSignedDate ? p.grnSignedDate.slice(0, 10) : '');
    setPaymentProcessDate(p.paymentProcessDate ? p.paymentProcessDate.slice(0, 10) : '');
    setPoleSupplier(p.supplier || '');
    setPoleSupplierName(p.supplierName || '');
    setPoleAwardedDate(p.awardedDate ? p.awardedDate.slice(0, 10) : '');
    setPolePerformanceBondExpiry(p.performanceBondExpiry ? p.performanceBondExpiry.slice(0, 10) : '');
    setPoleDeliveryDueDate(p.deliveryDueDate ? p.deliveryDueDate.slice(0, 10) : '');
    setPoleTestedSerialNumbers(p.testedSerialNumbers || '');
    setPoleTestPass((p.testPass as any) || '');
    setPoleRemarks(p.remarks || '');
  };

  const handleDownloadPolesReport = async (format: 'pdf' | 'xlsx') => {
    if (!selectedTender) return;
    setIsExportingTenderPoles(true);
    try {
      const res = await apiFetch(`/api/reports/poles?tenderId=${selectedTender.id}&format=${format}`);
      if (!res.ok) throw new Error('Failed to generate report');
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const todayStr = new Date().toISOString().slice(0, 10);
      a.download = `Poles_Report_${todayStr}.${format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      setStatusMessage({ type: 'success', text: `Poles Report (${format.toUpperCase()}) downloaded successfully` });
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err?.message || 'Download failed' });
    } finally {
      setIsExportingTenderPoles(false);
    }
  };

  const handleDeletePole = async (poleId: string) => {
    if (!window.confirm('Are you sure you want to delete this pole batch?')) return;
    if (!selectedTender) return;

    try {
      const res = await apiFetch(`/api/tenders/${selectedTender.id}/poles/${poleId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete pole batch');
      setPoles(prev => prev.filter(p => p.id !== poleId));
      setStatusMessage({ type: 'success', text: 'Pole batch deleted' });
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err?.message || 'Failed to delete' });
    }
  };

  // --- SAVE MATERIAL ITEM ---
  const computedMaterialTotal = useMemo(() => {
    if (matAwardTotalPrice && parseFloat(matAwardTotalPrice) > 0) {
      return parseFloat(matAwardTotalPrice);
    }
    const q = parseFloat(matQuantity) || 0;
    const u = parseFloat(matUnitPrice) || 0;
    return q * u;
  }, [matQuantity, matUnitPrice, matAwardTotalPrice]);

  const handleSaveMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTender || isFormDisabled) return;

    const finalItemCode = matNoPl ? 'No PL' : matItemCode.trim();
    if (!finalItemCode) {
      setStatusMessage({ type: 'error', text: 'Item code is required (e.g. L123 or check No PL)' });
      return;
    }
    if (!matQuantity || parseFloat(matQuantity) <= 0) {
      setStatusMessage({ type: 'error', text: 'Quantity must be greater than 0' });
      return;
    }

    setIsSavingMaterial(true);
    setStatusMessage(null);

    const payload = {
      itemCode: finalItemCode,
      materialName: matDescription.trim(),
      description: matDescription.trim(),
      quantity: parseFloat(matQuantity),
      unit: matUnit || 'Nos',
      unitPrice: matUnitPrice !== '' ? parseFloat(matUnitPrice) : 0,
      totalPrice: computedMaterialTotal,
      awardedSupplier: matAwardedSupplier || null,
      awardDate: matAwardDate || null,
      awardGroupId: matAwardGroupId.trim() || null,
      awardTotalPrice: matAwardTotalPrice !== '' ? parseFloat(matAwardTotalPrice) : null,
      paymentDate: matPaymentDate || null
    };

    try {
      const url = editingMaterialId
        ? `/api/tenders/${selectedTender.id}/materials/${editingMaterialId}`
        : `/api/tenders/${selectedTender.id}/materials`;
      const method = editingMaterialId ? 'PUT' : 'POST';

      const res = await apiFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.message || 'Failed to save material item');
      }

      const saved: MaterialRecord = await res.json();
      if (editingMaterialId) {
        setMaterials(prev => prev.map(m => m.id === editingMaterialId ? saved : m));
        setEditingMaterialId(null);
      } else {
        setMaterials(prev => [saved, ...prev]);
      }

      resetMaterialForm();
      setStatusMessage({ type: 'success', text: 'Material item saved successfully' });
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err?.message || 'Failed to save material' });
    } finally {
      setIsSavingMaterial(false);
    }
  };

  const handleEditMaterial = (m: MaterialRecord) => {
    setEditingMaterialId(m.id);
    const isNoPl = (m.itemCode || '').toLowerCase() === 'no pl';
    setMatNoPl(isNoPl);
    setMatItemCode(isNoPl ? '' : (m.itemCode || ''));
    setMatDescription(m.materialName || m.description || '');
    setMatQuantity(String(m.quantity || ''));
    setMatUnit(m.unit || 'Nos');
    setMatUnitPrice(m.unitPrice !== undefined && m.unitPrice !== null ? String(m.unitPrice) : '');
    setMatAwardedSupplier(m.awardedSupplier || '');
    setMatAwardDate(m.awardDate ? m.awardDate.slice(0, 10) : '');
    setMatAwardGroupId(m.awardGroupId || '');
    setMatAwardTotalPrice(m.awardTotalPrice !== undefined && m.awardTotalPrice !== null ? String(m.awardTotalPrice) : '');
    setMatPaymentDate(m.paymentDate ? m.paymentDate.slice(0, 10) : '');
  };

  const handleDownloadMaterialsReport = async (format: 'pdf' | 'xlsx') => {
    if (!selectedTender) return;
    setIsExportingTenderMaterials(true);
    try {
      const res = await apiFetch(`/api/reports/materials?tenderId=${selectedTender.id}&format=${format}`);
      if (!res.ok) throw new Error('Failed to generate Materials Report');
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const todayStr = new Date().toISOString().slice(0, 10);
      a.download = `Materials_Report_${todayStr}.${format}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err?.message || 'Failed to download report' });
    } finally {
      setIsExportingTenderMaterials(false);
    }
  };

  const handleDeleteMaterial = async (matId: string) => {
    if (!window.confirm('Are you sure you want to delete this material item?')) return;
    if (!selectedTender) return;

    try {
      const res = await apiFetch(`/api/tenders/${selectedTender.id}/materials/${matId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete material item');
      setMaterials(prev => prev.filter(m => m.id !== matId));
      setStatusMessage({ type: 'success', text: 'Material item deleted' });
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err?.message || 'Failed to delete' });
    }
  };

  // --- SAVE SERVICE ITEM ---
  const handleSaveService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTender || isFormDisabled) return;

    if (srvContractStartDate && srvContractEndDate && new Date(srvContractEndDate) < new Date(srvContractStartDate)) {
      setStatusMessage({ type: 'error', text: 'Contract End Date cannot be earlier than Contract Start Date' });
      return;
    }

    setIsSavingService(true);
    setStatusMessage(null);

    const priceVal = srvAwardedPriceExVat ? parseFloat(srvAwardedPriceExVat) : (srvAwardedPrice ? parseFloat(srvAwardedPrice) : 0);
    const selectedSupp = suppliersList.find(s => s.id === srvAwardedSupplier);

    const payload = {
      description: srvDescription.trim(),
      awardedPrice: priceVal,
      serviceType: srvServiceType || '',
      awardedDate: srvAwardedDate || null,
      awardedSupplierId: srvAwardedSupplier || null,
      awardedSupplierName: selectedSupp ? selectedSupp.name : '',
      awardedPriceExVat: srvAwardedPriceExVat ? parseFloat(srvAwardedPriceExVat) : (priceVal || null),
      contractStartDate: srvContractStartDate || null,
      contractEndDate: srvContractEndDate || null,
      performanceBondExpiry: srvPerformanceBondExpiry || null,
      note: srvNote.trim()
    };

    try {
      const url = editingServiceId
        ? `/api/tenders/${selectedTender.id}/service/${editingServiceId}`
        : `/api/tenders/${selectedTender.id}/service`;
      const method = editingServiceId ? 'PUT' : 'POST';

      const res = await apiFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.message || 'Failed to save service record');
      }

      const saved: ServiceRecord = await res.json();
      if (editingServiceId) {
        setServices(prev => prev.map(s => s.id === editingServiceId ? saved : s));
        setEditingServiceId(null);
      } else {
        setServices(prev => [saved, ...prev]);
      }

      resetServiceForm();
      setStatusMessage({ type: 'success', text: 'Service record saved successfully' });
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err?.message || 'Failed to save service' });
    } finally {
      setIsSavingService(false);
    }
  };

  const handleEditService = (s: ServiceRecord) => {
    setEditingServiceId(s.id);
    setSrvDescription(s.description || '');
    setSrvAwardedPrice(String(s.awardedPrice || s.awardedPriceExVat || ''));
    setSrvServiceType(s.serviceType || '');
    setSrvAwardedSupplier(s.awardedSupplierId || '');
    setSrvAwardedDate(s.awardedDate ? s.awardedDate.slice(0, 10) : '');
    setSrvAwardedPriceExVat(s.awardedPriceExVat !== undefined && s.awardedPriceExVat !== null ? String(s.awardedPriceExVat) : String(s.awardedPrice || ''));
    setSrvContractStartDate(s.contractStartDate ? s.contractStartDate.slice(0, 10) : '');
    setSrvContractEndDate(s.contractEndDate ? s.contractEndDate.slice(0, 10) : '');
    setSrvPerformanceBondExpiry(s.performanceBondExpiry ? s.performanceBondExpiry.slice(0, 10) : '');
    setSrvNote(s.note || '');
  };

  const handleDownloadServicesReport = async (format: 'pdf' | 'xlsx') => {
    if (!selectedTender) return;
    setIsExportingTenderServices(true);
    try {
      const res = await apiFetch(`/api/reports/services?tenderId=${selectedTender.id}&format=${format}`);
      if (!res.ok) throw new Error('Failed to generate Services Report');
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const todayStr = new Date().toISOString().slice(0, 10);
      a.download = `Services_Report_${todayStr}.${format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      setStatusMessage({ type: 'success', text: `Services Report (${format.toUpperCase()}) downloaded successfully` });
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err?.message || 'Download failed' });
    } finally {
      setIsExportingTenderServices(false);
    }
  };

  const handleDeleteService = async (srvId: string) => {
    if (!window.confirm('Are you sure you want to delete this service record?')) return;
    if (!selectedTender) return;

    try {
      const res = await apiFetch(`/api/tenders/${selectedTender.id}/service/${srvId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete service record');
      setServices(prev => prev.filter(s => s.id !== srvId));
      setStatusMessage({ type: 'success', text: 'Service record deleted' });
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err?.message || 'Failed to delete' });
    }
  };

  return (
    <div className={embeddedInAdmin ? 'space-y-6' : 'max-w-7xl mx-auto space-y-6 pb-16'}>
      {!embeddedInAdmin && (
        <div className="mb-6">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              aria-label="Go back"
              title="Back"
              onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/clerk/clerk2/dashboard'))}
              className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white border border-white/25 backdrop-blur-sm transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h1
              className="text-2xl font-bold text-white tracking-tight"
              style={{ textShadow: '0 1px 6px rgba(0,0,0,0.55)' }}
            >
              Tender Select & Manage
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-white/20 text-white border border-white/30 backdrop-blur-sm">
              Clerk 2
            </span>
          </div>
          <p
            className="text-white/80 text-sm mt-1"
            style={{ textShadow: '0 1px 4px rgba(0,0,0,0.4)' }}
          >
            Select a tender, assign PPC milestones, and manage poles, materials, or services
          </p>
        </div>
      )}

      {/* Global Status Banner */}
      {statusMessage && (
        <div
          className={`p-4 rounded-xl border flex items-center justify-between gap-3 shadow-sm ${
            statusMessage.type === 'success'
              ? 'bg-green-50 border-green-200 text-green-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <div className="flex items-center gap-3">
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-green-600 flex-shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
            )}
            <span className="text-sm font-medium">{statusMessage.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="text-slate-400 hover:text-slate-600 text-sm font-semibold"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Workflow Stage Banner (shown when a tender is selected) */}
      {!embeddedInAdmin && selectedTender && (
        <WorkflowStageBanner userRole={user?.role} stage={clerk2Stage} />
      )}

      {/* Tender Select Card */}
      {!embeddedInAdmin && (
        <div ref={tenderSelectRef}>
          <TenderSelectCard
            title="Tender Select"
            subtitle="Search and load registered tender records"
            selectedTender={selectedTender}
            onSelectTender={handleSelectTender}
            onClearTender={handleClearTender}
            targetRole="clerk2"
            hasUnsavedChanges={
              !!(
                totalPoles || unitPrice || serialNumberAssign || batchNo ||
                matItemCode || matDescription || matQuantity || matUnitPrice ||
                srvDescription || srvAwardedPrice || srvServiceType
              )
            }
          />
        </div>
      )}

      {/* Selected Tender Summary Line */}
      {selectedTender && (
        <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-sm flex flex-wrap items-center justify-between gap-3 text-sm">
          <div className="flex items-center gap-3">
            <div className="p-1.5 bg-[#FFF6E5] text-[#8B0A2B] rounded-lg">
              <Check className="w-4 h-4" />
            </div>
            <div>
              <span className="text-xs text-slate-400 font-medium block">Selected Tender</span>
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-900 text-base">{selectedTender.tenderNumber}</span>
                {selectedTender.plCode && (
                  <span className="font-mono text-xs bg-blue-50 text-blue-700 border border-blue-200 px-2 py-0.5 rounded font-bold">
                    {selectedTender.plCode}
                  </span>
                )}
                {selectedTender.category && (
                  <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-medium">
                    {selectedTender.category}
                  </span>
                )}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleChangeTenderClick}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8B0A2B] hover:text-[#6B0720] hover:underline cursor-pointer"
          >
            <span>Change tender</span>
          </button>
        </div>
      )}

      {/* Loading tender spinner */}
      {(isLoadingTender || isContextLoadingTender) && (
        <div className="bg-white rounded-xl p-8 border border-slate-200 text-center space-y-3">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#8B0A2B] mx-auto"></div>
          <p className="text-sm text-slate-600 font-medium">Loading tender data...</p>
        </div>
      )}

      {/* Hint when no tender selected */}
      {!selectedTender && (
        <div className="p-4 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl text-sm flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0" />
          <span>Select a tender to start</span>
        </div>
      )}

      {/* Main Items Content Card (Poles / Materials / Service Tabs) */}
      <div>
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="bg-white p-6 md:p-8 pb-4">
            <div className="border-b border-slate-100 pb-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-[#FFF6E5] rounded-lg text-[#8B0A2B]">
                  <Boxes className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Items</h2>
                  <p className="text-xs text-slate-500">Manage poles, materials and services</p>
                </div>
              </div>
            </div>

            {/* Pill Style Tabs Bar */}
            <div className="pt-4">
              <PillTabs
                tabs={[
                  {
                    key: 'poles',
                    label: 'Poles',
                    icon: <Layers className="w-4 h-4" />,
                    badge: poles.length > 0 ? poles.length : null
                  },
                  {
                    key: 'materials',
                    label: 'Materials',
                    icon: <Package className="w-4 h-4" />,
                    badge: materials.length > 0 ? materials.length : null
                  },
                  {
                    key: 'service',
                    label: 'Service',
                    icon: <Wrench className="w-4 h-4" />,
                    badge: services.length > 0 ? services.length : null
                  }
                ]}
                activeKey={activeTab}
                onChange={(key) => setActiveTab(key as 'poles' | 'materials' | 'service')}
              />
            </div>
          </div>

          {/* SPECIFICATIONS & ITEMS (Poles / Materials / Service Content) */}
          <div className="border-t border-slate-100 bg-white">
            <div className="p-6 md:p-8 bg-white">
              {/* TAB A: POLES */}
              {activeTab === 'poles' && (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center justify-between border-b border-slate-100 pb-3 gap-3">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">
                        {editingPoleId ? 'Edit Pole Batch' : 'Add Pole Batch'}
                      </h3>
                      <p className="text-xs text-slate-500">Record batch inspection, delivery, and testing data</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleDownloadPolesReport('pdf')}
                        disabled={isExportingTenderPoles}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 transition-colors disabled:opacity-50"
                        title="Download Poles Report for this tender (PDF)"
                      >
                        <Download className="w-3.5 h-3.5 text-red-600" />
                        <span>Download PDF</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadPolesReport('xlsx')}
                        disabled={isExportingTenderPoles}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#FFF6E5] hover:bg-[#FFE08A]/40 text-[#8B0A2B] border border-[#FFE08A] transition-colors disabled:opacity-50"
                        title="Download Poles Report for this tender (Excel)"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5 text-[#8B0A2B]" />
                        <span>Download Excel</span>
                      </button>
                      {editingPoleId && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPoleId(null);
                            setTotalPoles('');
                            setUnitPrice('');
                          }}
                          className="text-xs text-slate-500 hover:text-slate-800 underline ml-2"
                        >
                          Cancel Editing
                        </button>
                      )}
                    </div>
                  </div>

                  <form onSubmit={handleSavePole} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                      <Input
                        label="Tender Number"
                        name="poleTenderNumber"
                        value={selectedTender?.tenderNumber || '—'}
                        disabled
                      />
                      <Input
                        label="PL Code"
                        name="polePlCode"
                        value={selectedTender?.plCode || '—'}
                        disabled
                      />

                      {/* Supplier Selection for multi-supplier tender support */}
                      <div className="space-y-1.5">
                        <label className="block text-sm font-medium text-slate-700">Awarded To (Supplier)</label>
                        <select
                          className="w-full h-10 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] focus:border-transparent"
                          value={poleSupplier}
                          onChange={(e) => {
                            const val = e.target.value;
                            setPoleSupplier(val);
                            const found = suppliersList.find(s => s.id === val);
                            if (found) setPoleSupplierName(found.name);
                          }}
                        >
                          <option value="">{selectedTender?.awardedTo || '— Select Supplier —'}</option>
                          {suppliersList.map(s => (
                            <option key={s.id} value={s.id}>{s.name}</option>
                          ))}
                        </select>
                      </div>

                      <DatePicker
                        label="Awarded Date"
                        name="poleAwardedDate"
                        value={poleAwardedDate}
                        onChange={(e) => setPoleAwardedDate(e.target.value)}
                      />

                      <DatePicker
                        label="Performance Bond Expiry"
                        name="polePerformanceBondExpiry"
                        value={polePerformanceBondExpiry}
                        onChange={(e) => setPolePerformanceBondExpiry(e.target.value)}
                      />

                      <DatePicker
                        label="Delivery Due Date"
                        name="poleDeliveryDueDate"
                        value={poleDeliveryDueDate}
                        onChange={(e) => setPoleDeliveryDueDate(e.target.value)}
                      />

                      {/* Pole Type Radio */}
                      <div className="space-y-1.5">
                        <label className="block text-sm font-medium text-slate-700">Type of Pole</label>
                        <div className="flex items-center gap-4 pt-1">
                          <label className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 cursor-pointer">
                            <input
                              type="radio"
                              name="poleType"
                              value="RC"
                              checked={poleType === 'RC'}
                              onChange={() => setPoleType('RC')}
                              className="text-[#8B0A2B] focus:ring-[#F5B700]"
                            />
                            RC (Reinforced Concrete)
                          </label>
                          <label className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 cursor-pointer">
                            <input
                              type="radio"
                              name="poleType"
                              value="PS"
                              checked={poleType === 'PS'}
                              onChange={() => setPoleType('PS')}
                              className="text-[#8B0A2B] focus:ring-[#F5B700]"
                            />
                            PS (Prestressed)
                          </label>
                        </div>
                      </div>

                      <Input
                        label="Pole Length (meters)"
                        name="poleLength"
                        type="number"
                        value={poleLength}
                        onChange={(e) => setPoleLength(e.target.value)}
                        placeholder="e.g. 8"
                        required
                      />

                      <Input
                        label="Pole Weight (kg)"
                        name="poleWeight"
                        type="number"
                        value={poleWeight}
                        onChange={(e) => setPoleWeight(e.target.value)}
                        placeholder="e.g. 100"
                        required
                      />

                      {/* Computed Label Preview */}
                      <div className="space-y-1.5">
                        <label className="block text-sm font-medium text-slate-700">Computed Label</label>
                        <div className="p-2.5 rounded-lg bg-[#FFF6E5]/70 border border-[#FFE08A] text-sm font-bold text-[#8B0A2B]">
                          {computedPoleLabel}
                        </div>
                      </div>

                      <Input
                        label="Total No. of Poles"
                        name="totalPoles"
                        type="number"
                        value={totalPoles}
                        onChange={(e) => setTotalPoles(e.target.value)}
                        placeholder="e.g. 500"
                        required
                      />

                      <Input
                        label="Unit Price (LKR)"
                        name="unitPrice"
                        type="number"
                        value={unitPrice}
                        onChange={(e) => setUnitPrice(e.target.value)}
                        placeholder="e.g. 24500"
                        required
                      />

                      {/* Computed Total Price */}
                      <div className="space-y-1.5">
                        <label className="block text-sm font-medium text-slate-700">Total Price (LKR)</label>
                        <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-sm font-bold text-slate-800">
                          {computedPoleTotal.toLocaleString()} LKR
                        </div>
                      </div>

                      <Input
                        label="Serial Numbers Assigned"
                        name="serialNumberAssign"
                        value={serialNumberAssign}
                        onChange={(e) => setSerialNumberAssign(e.target.value)}
                        placeholder="e.g. 29140 - 29442"
                      />

                      <Input
                        label="Batch No."
                        name="batchNo"
                        value={batchNo}
                        onChange={(e) => setBatchNo(e.target.value)}
                        placeholder="e.g. 1st, 2nd, All"
                      />

                      <Input
                        label="Batch Quantity"
                        name="batchQuantity"
                        type="number"
                        value={batchQuantity}
                        onChange={(e) => setBatchQuantity(e.target.value)}
                        placeholder="e.g. 250"
                      />

                      <DatePicker
                        label="Delivery Date"
                        name="deliveryDate"
                        value={deliveryDate}
                        onChange={(e) => setDeliveryDate(e.target.value)}
                      />

                      <DatePicker
                        label="Ready Letter Received Date"
                        name="readyLetterReceivedDate"
                        value={readyLetterReceivedDate}
                        onChange={(e) => setReadyLetterReceivedDate(e.target.value)}
                      />

                      <Input
                        label="Serial Numbers (tested/inspected)"
                        name="poleTestedSerialNumbers"
                        value={poleTestedSerialNumbers}
                        onChange={(e) => setPoleTestedSerialNumbers(e.target.value)}
                        placeholder="e.g. 29140 - 29160"
                      />

                      <DatePicker
                        label="Testing Team Appointed Date"
                        name="testingTeamAppointedDate"
                        value={testingTeamAppointedDate}
                        onChange={(e) => setTestingTeamAppointedDate(e.target.value)}
                      />

                      <div className="sm:col-span-2">
                        <Input
                          label="Team Members"
                          name="teamMembers"
                          value={teamMembers}
                          onChange={(e) => setTeamMembers(e.target.value)}
                          placeholder="e.g. Eng. Perera, Tech. Silva"
                        />
                      </div>

                      <DatePicker
                        label="Test Report Received On"
                        name="testReportReceivedOn"
                        value={testReportReceivedOn}
                        onChange={(e) => setTestReportReceivedOn(e.target.value)}
                      />

                      {/* Test Pass dropdown */}
                      <div className="space-y-1.5">
                        <label className="block text-sm font-medium text-slate-700">Test Pass (Yes/No)</label>
                        <select
                          className="w-full h-10 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] focus:border-transparent"
                          value={poleTestPass}
                          onChange={(e) => setPoleTestPass(e.target.value as any)}
                        >
                          <option value="">— Select —</option>
                          <option value="Yes">Yes</option>
                          <option value="No">No</option>
                        </select>
                      </div>

                      <Input
                        label="Delivered Quantity"
                        name="deliveredQuantity"
                        type="number"
                        value={deliveredQuantity}
                        onChange={(e) => setDeliveredQuantity(e.target.value)}
                        placeholder="e.g. 250"
                      />

                      <DatePicker
                        label="GRN Signed Date"
                        name="grnSignedDate"
                        value={grnSignedDate}
                        onChange={(e) => setGrnSignedDate(e.target.value)}
                      />

                      <DatePicker
                        label="Payment Process Date"
                        name="paymentProcessDate"
                        value={paymentProcessDate}
                        onChange={(e) => setPaymentProcessDate(e.target.value)}
                      />

                      <div className="sm:col-span-3">
                        <Input
                          label="Remarks"
                          name="poleRemarks"
                          value={poleRemarks}
                          onChange={(e) => setPoleRemarks(e.target.value)}
                          placeholder="e.g. Revised delivery date as per PPC decision / PCA3 not submitted"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                      <Button
                        type="submit"
                        isLoading={isSavingPole}
                        leftIcon={<Save className="w-4 h-4" />}
                      >
                        {editingPoleId ? 'Update Batch' : 'Save Pole Batch'}
                      </Button>
                    </div>
                  </form>

                  {/* Poles Table */}
                  <div className="pt-4 space-y-3">
                    <h4 className="text-sm font-bold text-slate-800">
                      Saved Pole Batches ({poles.length})
                    </h4>
                    {poles.length === 0 ? (
                      <p className="text-xs text-slate-400 italic">No pole batches recorded for this tender yet.</p>
                    ) : (
                      <div className="border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 font-semibold uppercase tracking-wider">
                              <tr>
                                <th className="p-3">Batch / Label</th>
                                <th className="p-3">Supplier</th>
                                <th className="p-3">Qty</th>
                                <th className="p-3">Unit Price (LKR)</th>
                                <th className="p-3">Total (LKR)</th>
                                <th className="p-3">Delivery</th>
                                <th className="p-3">GRN Signed</th>
                                <th className="p-3 text-right">Actions</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {poles.map((p) => (
                                <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                                  <td className="p-3">
                                    <span className="font-bold text-slate-900 block">{p.computedLabel || 'Pole'}</span>
                                    <span className="text-[11px] text-slate-400">Batch: {p.batchNo || '—'}</span>
                                  </td>
                                  <td className="p-3 font-medium text-slate-700">
                                    {p.supplierName || selectedTender?.awardedTo || '—'}
                                  </td>
                                  <td className="p-3 font-semibold text-slate-800">{p.totalPoles}</td>
                                  <td className="p-3 text-slate-700">{p.unitPrice?.toLocaleString()}</td>
                                  <td className="p-3 font-bold text-[#8B0A2B]">
                                    {(p.totalPrice || (p.totalPoles * p.unitPrice))?.toLocaleString()}
                                  </td>
                                  <td className="p-3 text-slate-600">{p.deliveryDate || '—'}</td>
                                  <td className="p-3 text-slate-600">{p.grnSignedDate || '—'}</td>
                                  <td className="p-3 text-right">
                                    <div className="inline-flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => handleEditPole(p)}
                                        className="p-1.5 text-slate-500 hover:text-blue-600 rounded hover:bg-slate-100"
                                        title="Edit Batch"
                                      >
                                        <Edit2 className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleDeletePole(p.id)}
                                        className="p-1.5 text-slate-500 hover:text-red-600 rounded hover:bg-slate-100"
                                        title="Delete Batch"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB B: MATERIALS */}
              {activeTab === 'materials' && (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center justify-between border-b border-slate-100 pb-3 gap-3">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">
                        {editingMaterialId ? 'Edit Material Item' : 'Add Material Item'}
                      </h3>
                      <p className="text-xs text-slate-500">Record hardware, cables, civil or IT material items with item codes and awards</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleDownloadMaterialsReport('pdf')}
                        disabled={isExportingTenderMaterials}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-white hover:bg-[#FFF6E5] text-slate-700 border border-slate-300 transition-colors disabled:opacity-50"
                        title="Download Materials Report for this tender (PDF)"
                      >
                        <Download className="w-3.5 h-3.5 text-[#8B0A2B]" />
                        <span>Download PDF</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadMaterialsReport('xlsx')}
                        disabled={isExportingTenderMaterials}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#FFF6E5] hover:bg-[#FFE08A]/40 text-[#8B0A2B] border border-[#FFE08A] transition-colors disabled:opacity-50"
                        title="Download Materials Report for this tender (Excel)"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5 text-[#8B0A2B]" />
                        <span>Download Excel</span>
                      </button>
                      {editingMaterialId && (
                        <button
                          type="button"
                          onClick={resetMaterialForm}
                          className="text-xs text-slate-500 hover:text-slate-800 underline ml-2"
                        >
                          Cancel Editing
                        </button>
                      )}
                    </div>
                  </div>

                  <form onSubmit={handleSaveMaterial} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                      <Input
                        label="Tender / Quotation No"
                        name="matTenderNumber"
                        value={selectedTender?.tenderNumber || '—'}
                        disabled
                      />

                      {/* Item Code with No PL checkbox */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label className="block text-xs font-semibold text-slate-700">Item Code</label>
                          <label className="inline-flex items-center gap-1.5 text-xs text-slate-500 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={matNoPl}
                              onChange={(e) => {
                                setMatNoPl(e.target.checked);
                                if (e.target.checked) setMatItemCode('');
                              }}
                              className="rounded border-slate-300 text-[#8B0A2B] focus:ring-[#F5B700]"
                            />
                            <span>No PL</span>
                          </label>
                        </div>
                        <input
                          type="text"
                          className="w-full h-10 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] focus:border-transparent text-slate-800 font-mono disabled:bg-slate-100 disabled:text-slate-400"
                          value={matNoPl ? 'No PL' : matItemCode}
                          onChange={(e) => setMatItemCode(e.target.value)}
                          placeholder="e.g. L0727, E0111"
                          disabled={matNoPl}
                          required={!matNoPl}
                        />
                      </div>

                      <Input
                        label="Material Name"
                        name="matDescription"
                        value={matDescription}
                        onChange={(e) => setMatDescription(e.target.value)}
                        placeholder="e.g. 12V 26Ah AGM VRLA Battery"
                        required
                      />

                      {/* Quantity + Unit */}
                      <div className="grid grid-cols-3 gap-2">
                        <div className="col-span-2">
                          <Input
                            label="Quantity"
                            name="matQuantity"
                            type="number"
                            value={matQuantity}
                            onChange={(e) => setMatQuantity(e.target.value)}
                            placeholder="e.g. 500"
                            required
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-slate-700">Unit</label>
                          <select
                            className="w-full h-10 px-2 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] focus:border-transparent text-slate-800"
                            value={matUnit}
                            onChange={(e) => setMatUnit(e.target.value)}
                          >
                            <option value="Nos">Nos</option>
                            <option value="m">m</option>
                            <option value="kg">kg</option>
                            <option value="Sets">Sets</option>
                            <option value="L">L</option>
                            <option value="Other">Other</option>
                          </select>
                        </div>
                      </div>

                      {/* Awarded Supplier with + Add New Supplier */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label className="block text-xs font-semibold text-slate-700">Awarded To</label>
                          <button
                            type="button"
                            onClick={() => navigate('/clerk/bidders')}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#8B0A2B] hover:underline"
                          >
                            <Plus className="w-3 h-3" /> Add Supplier
                          </button>
                        </div>
                        <select
                          className="w-full h-10 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] focus:border-transparent text-slate-800"
                          value={matAwardedSupplier}
                          onChange={(e) => setMatAwardedSupplier(e.target.value)}
                        >
                          <option value="">Select Supplier (Optional)</option>
                          {suppliersList.map(s => (
                            <option key={s.id} value={s.id}>{s.name}</option>
                          ))}
                        </select>
                      </div>

                      <DatePicker
                        label="Award Date"
                        name="matAwardDate"
                        value={matAwardDate}
                        onChange={(e) => setMatAwardDate(e.target.value)}
                      />

                      <Input
                        label="Unit Price (LKR)"
                        name="matUnitPrice"
                        type="number"
                        value={matUnitPrice}
                        onChange={(e) => setMatUnitPrice(e.target.value)}
                        placeholder="e.g. 5000 (optional if lump sum)"
                      />

                      {/* Total Price & Optional Lump-Sum Group Total */}
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-700">
                          Total Price (LKR)
                          {matAwardTotalPrice ? ' (Lump Sum Group Total)' : ' (Auto: Qty × Unit Price)'}
                        </label>
                        <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-sm font-bold text-slate-800">
                          {computedMaterialTotal ? computedMaterialTotal.toLocaleString() : '0'} LKR
                        </div>
                      </div>

                      {/* Award Group ID (for merging items awarded together) */}
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-700">
                          Award Group ID <span className="text-slate-400 font-normal">(for items awarded together)</span>
                        </label>
                        <input
                          type="text"
                          className="w-full h-10 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] focus:border-transparent text-slate-800 font-mono"
                          value={matAwardGroupId}
                          onChange={(e) => setMatAwardGroupId(e.target.value)}
                          placeholder="e.g. AWARD-01"
                        />
                      </div>

                      <Input
                        label="Lump-Sum Group Total (Optional)"
                        name="matAwardTotalPrice"
                        type="number"
                        value={matAwardTotalPrice}
                        onChange={(e) => setMatAwardTotalPrice(e.target.value)}
                        placeholder="e.g. 32064298.66"
                      />

                      <DatePicker
                        label="Payment Date"
                        name="matPaymentDate"
                        value={matPaymentDate}
                        onChange={(e) => setMatPaymentDate(e.target.value)}
                      />
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                      <Button
                        type="submit"
                        isLoading={isSavingMaterial}
                        leftIcon={<Save className="w-4 h-4" />}
                      >
                        {editingMaterialId ? 'Update Item' : 'Save Material Item'}
                      </Button>
                    </div>
                  </form>

                  {/* Materials Table */}
                  <div className="pt-4 space-y-3">
                    <h4 className="text-sm font-bold text-slate-800">
                      Saved Material Items ({materials.length})
                    </h4>
                    {materials.length === 0 ? (
                      <p className="text-xs text-slate-400 italic">No material items recorded for this tender yet.</p>
                    ) : (
                      <div className="border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 font-semibold uppercase tracking-wider">
                              <tr>
                                <th className="p-3">Item Code</th>
                                <th className="p-3">Material Name</th>
                                <th className="p-3 text-right">Quantity</th>
                                <th className="p-3">Awarded To</th>
                                <th className="p-3 text-center">Award Date</th>
                                <th className="p-3 text-right">Unit Price (LKR)</th>
                                <th className="p-3 text-right">Total Price (LKR)</th>
                                <th className="p-3 text-center">Payment Date</th>
                                <th className="p-3 text-right">Actions</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {materials.map((m) => (
                                <tr key={m.id} className="hover:bg-slate-50/80 transition-colors">
                                  <td className="p-3 font-mono font-bold text-blue-700">{m.itemCode}</td>
                                  <td className="p-3 font-medium text-slate-800 max-w-xs">{m.materialName || m.description || '—'}</td>
                                  <td className="p-3 font-semibold text-slate-800 text-right">{m.quantity} {m.unit || 'Nos'}</td>
                                  <td className="p-3 font-medium text-slate-700">{m.awardedSupplierName || m.awardedTo || '—'}</td>
                                  <td className="p-3 text-center text-slate-600">{m.awardDate || '—'}</td>
                                  <td className="p-3 text-right text-slate-700">{m.unitPrice ? m.unitPrice.toLocaleString() : '—'}</td>
                                  <td className="p-3 font-bold text-[#8B0A2B] text-right">
                                    {(m.awardTotalPrice || m.totalPrice || (m.quantity * m.unitPrice))?.toLocaleString()}
                                  </td>
                                  <td className="p-3 text-center text-slate-600">{m.paymentDate || '—'}</td>
                                  <td className="p-3 text-right">
                                    <div className="inline-flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => handleEditMaterial(m)}
                                        className="p-1.5 text-slate-500 hover:text-blue-600 rounded hover:bg-slate-100"
                                        title="Edit Item"
                                      >
                                        <Edit2 className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteMaterial(m.id)}
                                        className="p-1.5 text-slate-500 hover:text-red-600 rounded hover:bg-slate-100"
                                        title="Delete Item"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB C: SERVICE */}
              {activeTab === 'service' && (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center justify-between border-b border-slate-100 pb-3 gap-3">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">
                        {editingServiceId ? 'Edit Service Record' : 'Add Service Record'}
                      </h3>
                      <p className="text-xs text-slate-500">Service contract scope, supplier, contract dates, and awarded price</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleDownloadServicesReport('pdf')}
                        disabled={isExportingTenderServices}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-white hover:bg-[#FFF6E5] text-slate-700 border border-slate-300 transition-colors disabled:opacity-50"
                        title="Download Services Report for this tender (PDF)"
                      >
                        <Download className="w-3.5 h-3.5 text-[#8B0A2B]" />
                        <span>Download PDF</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadServicesReport('xlsx')}
                        disabled={isExportingTenderServices}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#FFF6E5] hover:bg-[#FFE08A]/40 text-[#8B0A2B] border border-[#FFE08A] transition-colors disabled:opacity-50"
                        title="Download Services Report for this tender (Excel)"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5 text-[#8B0A2B]" />
                        <span>Download Excel</span>
                      </button>
                      {editingServiceId && (
                        <button
                          type="button"
                          onClick={resetServiceForm}
                          className="text-xs text-slate-500 hover:text-slate-800 underline ml-2"
                        >
                          Cancel Editing
                        </button>
                      )}
                    </div>
                  </div>

                  <form onSubmit={handleSaveService} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                      <Input
                        label="Tender Number"
                        name="srvTenderNumber"
                        value={selectedTender?.tenderNumber || '—'}
                        disabled
                      />

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-700">Service Type</label>
                        <select
                          className="w-full h-10 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] focus:border-transparent text-slate-800"
                          value={srvServiceType}
                          onChange={(e) => setSrvServiceType(e.target.value)}
                        >
                          <option value="">Select Service Type</option>
                          <option value="Janitorial">Janitorial</option>
                          <option value="Security">Security</option>
                          <option value="Building">Building</option>
                          <option value="Vehicle">Vehicle</option>
                          <option value="Retender">Retender</option>
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label className="block text-xs font-semibold text-slate-700">Awarded To (Supplier)</label>
                          <button
                            type="button"
                            onClick={() => navigate('/clerk/bidders')}
                            className="text-[11px] text-[#8B0A2B] hover:underline flex items-center gap-0.5"
                          >
                            <Plus className="w-3 h-3" /> Add Supplier
                          </button>
                        </div>
                        <select
                          className="w-full h-10 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] focus:border-transparent text-slate-800"
                          value={srvAwardedSupplier}
                          onChange={(e) => setSrvAwardedSupplier(e.target.value)}
                        >
                          <option value="">Select Awarded Supplier</option>
                          {suppliersList.map(s => (
                            <option key={s.id} value={s.id}>{s.name}</option>
                          ))}
                        </select>
                      </div>

                      <div className="sm:col-span-2 md:col-span-3">
                        <Input
                          label="Description / Scope of Work"
                          name="srvDescription"
                          value={srvDescription}
                          onChange={(e) => setSrvDescription(e.target.value)}
                          placeholder="e.g. Annual Maintenance / Security services for WPS II grid"
                        />
                      </div>

                      <DatePicker
                        label="Awarded Date"
                        name="srvAwardedDate"
                        value={srvAwardedDate}
                        onChange={(e) => setSrvAwardedDate(e.target.value)}
                      />

                      <Input
                        label="Awarded Price - Total Ex VAT (LKR)"
                        name="srvAwardedPriceExVat"
                        type="number"
                        value={srvAwardedPriceExVat}
                        onChange={(e) => {
                          setSrvAwardedPriceExVat(e.target.value);
                          setSrvAwardedPrice(e.target.value);
                        }}
                        placeholder="e.g. 16836000"
                      />

                      <DatePicker
                        label="Contract Start Date"
                        name="srvContractStartDate"
                        value={srvContractStartDate}
                        onChange={(e) => setSrvContractStartDate(e.target.value)}
                      />

                      <DatePicker
                        label="Contract End Date"
                        name="srvContractEndDate"
                        value={srvContractEndDate}
                        onChange={(e) => setSrvContractEndDate(e.target.value)}
                      />

                      <DatePicker
                        label="Performance Bond Expiry Date"
                        name="srvPerformanceBondExpiry"
                        value={srvPerformanceBondExpiry}
                        onChange={(e) => setSrvPerformanceBondExpiry(e.target.value)}
                      />

                      <div className="sm:col-span-2 md:col-span-3">
                        <Input
                          label="Note / Remark (e.g. Re-tender 2026/057)"
                          name="srvNote"
                          value={srvNote}
                          onChange={(e) => setSrvNote(e.target.value)}
                          placeholder="e.g. Re-tender 2026/057"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                      <Button
                        type="submit"
                        isLoading={isSavingService}
                        leftIcon={<Save className="w-4 h-4" />}
                      >
                        {editingServiceId ? 'Update Service' : 'Save Service Record'}
                      </Button>
                    </div>
                  </form>

                  {/* Services Table */}
                  <div className="pt-4 space-y-3">
                    <h4 className="text-sm font-bold text-slate-800">
                      Saved Service Records ({services.length})
                    </h4>
                    {services.length === 0 ? (
                      <p className="text-xs text-slate-400 italic">No service records entered for this tender yet.</p>
                    ) : (
                      <div className="border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 font-semibold uppercase tracking-wider">
                              <tr>
                                <th className="p-3">Type</th>
                                <th className="p-3">Description</th>
                                <th className="p-3">Awarded To</th>
                                <th className="p-3">Awarded Date</th>
                                <th className="p-3">Awarded Price Ex VAT</th>
                                <th className="p-3">Contract Period</th>
                                <th className="p-3">Bond Expiry</th>
                                <th className="p-3 text-right">Actions</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {services.map((s) => (
                                <tr key={s.id} className="hover:bg-slate-50/80 transition-colors">
                                  <td className="p-3 font-semibold text-slate-700">{s.serviceType || '—'}</td>
                                  <td className="p-3 font-medium text-slate-800 max-w-[200px] truncate">{s.description || '—'}</td>
                                  <td className="p-3 text-slate-700">{s.awardedSupplierName || (s.note ? <span className="italic text-slate-500">{s.note}</span> : '—')}</td>
                                  <td className="p-3 text-slate-600">{s.awardedDate || '—'}</td>
                                  <td className="p-3 font-bold text-[#8B0A2B]">
                                    {(s.awardedPriceExVat || s.awardedPrice) ? Number(s.awardedPriceExVat || s.awardedPrice).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '—'} LKR
                                  </td>
                                  <td className="p-3 text-slate-600 font-mono text-[11px]">
                                    {s.contractStartDate && s.contractEndDate ? `${s.contractStartDate} - ${s.contractEndDate}` : (s.contractStartDate || s.contractEndDate || '—')}
                                  </td>
                                  <td className="p-3 text-slate-600">{s.performanceBondExpiry || '—'}</td>
                                  <td className="p-3 text-right">
                                    <div className="inline-flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => handleEditService(s)}
                                        className="p-1.5 text-slate-500 hover:text-blue-600 rounded hover:bg-slate-100"
                                        title="Edit Service"
                                      >
                                        <Edit2 className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteService(s.id)}
                                        className="p-1.5 text-slate-500 hover:text-red-600 rounded hover:bg-slate-100"
                                        title="Delete Service"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
