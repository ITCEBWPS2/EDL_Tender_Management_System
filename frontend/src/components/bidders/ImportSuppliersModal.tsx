import React, { useMemo, useState } from 'react';
import {
  Upload,
  X,
  AlertTriangle,
  CheckCircle2,
  Download,
  Search,
  FileText,
  ClipboardPaste
} from 'lucide-react';
import { getStoredToken } from '../../utils/api';
import { normalizeSriLankanPhone } from '../../utils/phone';

export interface ImportedSupplierRow {
  tempId: string;
  name: string;
  email: string;
  emails?: string[];
  contactNumber: string;
  phones?: string[];
  address: string;
  additionalPhones: string[];
  additionalEmails: string[];
  fax: string;
  categories: { code: string; name: string }[];
  areas: string[];
  registrationNo?: string;
  notes?: string;
  source?: string;
  emailSuggestions?: string[];
  possibleDuplicates?: string[];
  status: 'new' | 'exists';
  existingId?: string;
  existingName?: string;
  issues: string[];
  selected?: boolean;
  action?: 'auto' | 'skip' | 'update' | 'replace';
}

interface PreviewResponse {
  fileType: string;
  totalParsed: number;
  uniqueSuppliers: number;
  newCount: number;
  existingCount: number;
  attentionCount: number;
  maxImportRows?: number;
  overRowLimit?: boolean;
  detectedCategories?: { code: string; name: string }[];
  warnings: string[];
  sheets?: string[];
  selectedSheet?: string;
  detectedColumns?: string[];
  columnMapping?: Record<string, number>;
  suppliers: ImportedSupplierRow[];
}

interface ImportSuppliersModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const MAX_FILE_BYTES = 20 * 1024 * 1024;

export const ImportSuppliersModal: React.FC<ImportSuppliersModalProps> = ({
  isOpen,
  onClose,
  onSuccess
}) => {
  const [step, setStep] = useState<'upload' | 'map' | 'review' | 'result'>('upload');
  const [inputMode, setInputMode] = useState<'file' | 'paste'>('file');
  const [file, setFile] = useState<File | null>(null);
  const [pastedText, setPastedText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [rows, setRows] = useState<ImportedSupplierRow[]>([]);
  const [selectedSheet, setSelectedSheet] = useState<string>('');
  const [colMap, setColMap] = useState<Record<string, number>>({});
  const [duplicateMode, setDuplicateMode] = useState<'skip' | 'update' | 'replace'>('update');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'new' | 'exists' | 'attention'>('all');
  const [result, setResult] = useState<{
    importBatchId?: string;
    created: number;
    merged: number;
    skipped: number;
    failed: { name: string; reason: string }[];
  } | null>(null);

  const baseUrl = (import.meta as any).env?.VITE_API_URL || '';

  const resetAll = () => {
    setStep('upload');
    setInputMode('file');
    setFile(null);
    setPastedText('');
    setError(null);
    setPreview(null);
    setRows([]);
    setSelectedSheet('');
    setColMap({});
    setDuplicateMode('update');
    setSearch('');
    setStatusFilter('all');
    setResult(null);
  };

  const handleClose = () => {
    resetAll();
    onClose();
  };

  const handleDownloadTemplate = async () => {
    try {
      const token = getStoredToken();
      const res = await fetch(`${baseUrl}/api/bidders/import/template`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (!res.ok) throw new Error('Failed to download template');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Supplier_Import_Template.xlsx';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e: any) {
      setError(e?.message || 'Could not download template');
    }
  };

  const analyzeInput = async (sheetOverride?: string, mappingOverride?: Record<string, number>) => {
    if (inputMode === 'file' && !file) return;
    if (inputMode === 'paste' && !pastedText.trim()) return;
    if (inputMode === 'file' && file && file.size > MAX_FILE_BYTES) {
      setError('File size exceeds the 20 MB maximum limit.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const token = getStoredToken();
      let res: Response;

      if (inputMode === 'file' && file) {
        const formData = new FormData();
        formData.append('file', file);
        if (sheetOverride) formData.append('sheet', sheetOverride);
        if (mappingOverride) formData.append('columnMapping', JSON.stringify(mappingOverride));

        res = await fetch(`${baseUrl}/api/bidders/import/preview`, {
          method: 'POST',
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          body: formData
        });
      } else {
        res = await fetch(`${baseUrl}/api/bidders/import/preview`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify({ pastedText })
        });
      }

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Failed to analyze supplier data.');
      }

      setPreview(data);
      setSelectedSheet(data.selectedSheet || '');
      setColMap(data.columnMapping || {});
      setRows(
        (data.suppliers || []).map((s: ImportedSupplierRow) => ({
          ...s,
          selected: true,
          action: s.status === 'exists' ? 'auto' : undefined
        }))
      );

      if (
        !mappingOverride &&
        data.detectedColumns &&
        data.detectedColumns.length > 0 &&
        ['xlsx', 'xls', 'csv', 'docx'].includes(data.fileType)
      ) {
        setStep('map');
      } else {
        setStep('review');
      }
    } catch (e: any) {
      setError(e?.message || 'Failed to parse supplier data.');
    } finally {
      setLoading(false);
    }
  };

  const filteredRows = useMemo(() => {
    return rows.filter((r) => {
      if (statusFilter === 'new' && r.status !== 'new') return false;
      if (statusFilter === 'exists' && r.status !== 'exists') return false;
      if (statusFilter === 'attention' && (!r.issues || r.issues.length === 0)) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const catText = (r.categories || []).map((c) => `${c.code} ${c.name}`).join(' ').toLowerCase();
        const areaText = (r.areas || []).join(' ').toLowerCase();
        return (
          r.name.toLowerCase().includes(q) ||
          r.email.toLowerCase().includes(q) ||
          (r.additionalEmails || []).some((e) => e.toLowerCase().includes(q)) ||
          r.contactNumber.toLowerCase().includes(q) ||
          (r.additionalPhones || []).some((p) => p.toLowerCase().includes(q)) ||
          r.address.toLowerCase().includes(q) ||
          catText.includes(q) ||
          areaText.includes(q)
        );
      }
      return true;
    });
  }, [rows, statusFilter, search]);

  const selectedCount = useMemo(() => rows.filter((r) => Boolean(r.selected)).length, [rows]);

  const handleConfirm = async () => {
    const toImport = rows.filter((r) => Boolean(r.selected));
    if (toImport.length === 0) return;

    setLoading(true);
    setError(null);
    try {
      const token = getStoredToken();
      const res = await fetch(`${baseUrl}/api/bidders/import/confirm`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          fileName: inputMode === 'file' ? file?.name || 'import' : 'pasted-text',
          duplicateMode,
          suppliers: toImport
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Import failed.');
      setResult(data);
      setStep('result');
      onSuccess();
    } catch (e: any) {
      setError(e?.message || 'Import failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadFailureCsv = () => {
    if (!result?.failed?.length) return;
    const esc = (v: string) => `"${String(v || '').replace(/"/g, '""')}"`;
    const csv = [
      ['Company Name', 'Failure Reason'].map(esc).join(','),
      ...result.failed.map((f) => [f.name, f.reason].map(esc).join(','))
    ].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Supplier_Import_Failures.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="px-6 py-4 bg-[#8B0A2B] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Upload className="w-5 h-5" />
            <div>
              <h3 className="text-base font-bold">Import Suppliers</h3>
              <p className="text-xs text-white/80">
                Step {step === 'upload' ? '1' : step === 'result' ? '3' : '2'} of 3 — Registration Book PDF, Excel, CSV, Word, or Pasted Text
              </p>
            </div>
          </div>
          <button onClick={handleClose} className="p-1 rounded-lg hover:bg-white/10">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {step === 'upload' && (
            <div className="space-y-4">
              {/* Input Mode Toggle */}
              <div className="inline-flex rounded-lg border border-slate-200 p-1 bg-slate-100 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setInputMode('file');
                    setError(null);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-semibold transition ${
                    inputMode === 'file'
                      ? 'bg-white text-[#8B0A2B] shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  Upload File
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setInputMode('paste');
                    setError(null);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-semibold transition ${
                    inputMode === 'paste'
                      ? 'bg-white text-[#8B0A2B] shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <ClipboardPaste className="w-3.5 h-3.5" />
                  Paste Text
                </button>
              </div>

              {inputMode === 'file' ? (
                <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-xl p-8 cursor-pointer hover:border-[#8B0A2B] hover:bg-slate-50 transition">
                  <Upload className="w-10 h-10 text-[#8B0A2B] mb-2" />
                  <span className="text-sm font-semibold text-slate-800">
                    {file ? file.name : 'Click to choose a file or drag & drop'}
                  </span>
                  <span className="text-xs text-slate-500 mt-1">
                    Accepted: .pdf, .xlsx, .xls, .csv, .docx (Max 20 MB)
                  </span>
                  {file && (
                    <span className="mt-2 px-2.5 py-0.5 rounded-full bg-slate-100 text-xs text-slate-700">
                      {(file.size / 1024).toFixed(1)} KB
                    </span>
                  )}
                  <input
                    type="file"
                    accept=".pdf,.xlsx,.xls,.csv,.docx"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0] || null;
                      if (f && f.size > MAX_FILE_BYTES) {
                        setError('Selected file exceeds 20 MB limit.');
                        setFile(null);
                        return;
                      }
                      setFile(f);
                      setError(null);
                    }}
                  />
                </label>
              ) : (
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700">
                    Paste supplier lines (Tab-separated, Pipe-separated `|`, or one supplier per line)
                  </label>
                  <textarea
                    rows={8}
                    value={pastedText}
                    onChange={(e) => setPastedText(e.target.value)}
                    placeholder={`Marlbo Trading Company\tNo. 24, Abdul Gaffoor Mw, Colombo 03\t011 2576999\tmarlbo@sltnet.lk\t011 2577872\tM-01`}
                    className="w-full border border-slate-300 rounded-xl p-3 text-xs font-mono focus:ring-2 focus:ring-[#8B0A2B] focus:border-transparent"
                  />
                </div>
              )}

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8B0A2B] hover:underline"
                >
                  <Download className="w-4 h-4" />
                  Download 12-column Excel template
                </button>
                <button
                  type="button"
                  disabled={(inputMode === 'file' ? !file : !pastedText.trim()) || loading}
                  onClick={() => analyzeInput()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-semibold bg-[#8B0A2B] text-white hover:bg-[#700822] disabled:opacity-50"
                >
                  {loading ? 'Analyzing...' : 'Preview Suppliers'}
                </button>
              </div>
            </div>
          )}

          {step === 'map' && preview && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-slate-800">Map Columns</h4>
                {preview.sheets && preview.sheets.length > 1 && (
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-medium text-slate-600">Sheet:</span>
                    <select
                      value={selectedSheet}
                      onChange={(e) => {
                        setSelectedSheet(e.target.value);
                        analyzeInput(e.target.value);
                      }}
                      className="border border-slate-300 rounded-md px-2 py-1 text-xs"
                    >
                      {preview.sheets.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                {[
                  { key: 'name', label: 'Company Name *' },
                  { key: 'address', label: 'Address' },
                  { key: 'contactNumber', label: 'Primary Phone' },
                  { key: 'secondaryPhone', label: 'Secondary Phone' },
                  { key: 'email', label: 'Primary Email' },
                  { key: 'secondaryEmail', label: 'Secondary Email' },
                  { key: 'fax', label: 'Fax' },
                  { key: 'categoryCode', label: 'Category Code' },
                  { key: 'category', label: 'Category Name' },
                  { key: 'area', label: 'Areas' },
                  { key: 'registrationNo', label: 'Registration No' },
                  { key: 'notes', label: 'Notes' }
                ].map((f) => (
                  <div key={f.key}>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {f.label}
                    </label>
                    <select
                      value={colMap[f.key] ?? -1}
                      onChange={(e) =>
                        setColMap((prev) => ({ ...prev, [f.key]: Number(e.target.value) }))
                      }
                      className="w-full border border-slate-300 rounded-md px-2 py-1.5 text-xs bg-white"
                    >
                      <option value={-1}>-- Ignore --</option>
                      {(preview.detectedColumns || []).map((col, idx) => (
                        <option key={idx} value={idx}>
                          {col || `Column ${idx + 1}`}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setStep('upload')}
                  className="px-4 py-2 rounded-lg text-xs font-semibold border border-slate-300 text-slate-700"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => analyzeInput(selectedSheet, colMap)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#8B0A2B] text-white hover:bg-[#700822]"
                >
                  {loading ? 'Applying...' : 'Continue to Review'}
                </button>
              </div>
            </div>
          )}

          {step === 'review' && preview && (
            <div className="space-y-3">
              {/* Summary Chips + Duplicate Mode */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="px-2.5 py-1 rounded-full bg-slate-100 font-semibold text-slate-800">
                    {preview.totalParsed} entries &rarr; {preview.uniqueSuppliers} unique suppliers
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-50 font-semibold text-emerald-700">
                    {preview.newCount} new
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-blue-50 font-semibold text-blue-700">
                    {preview.existingCount} already in DB
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-amber-50 font-semibold text-amber-700">
                    {preview.attentionCount} warnings
                  </span>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <span className="font-semibold text-slate-600">When supplier exists:</span>
                  <select
                    value={duplicateMode}
                    onChange={(e) => setDuplicateMode(e.target.value as 'skip' | 'update' | 'replace')}
                    className="border border-slate-300 rounded-lg px-2.5 py-1 text-xs bg-white font-medium"
                  >
                    <option value="update">Update &amp; merge categories (Recommended)</option>
                    <option value="skip">Skip existing</option>
                    <option value="replace">Replace existing fields</option>
                  </select>
                </div>
              </div>

              {preview.detectedCategories && preview.detectedCategories.length > 0 && (
                <details className="text-xs bg-slate-50 border border-slate-200 rounded-lg p-2.5">
                  <summary className="cursor-pointer font-semibold text-slate-700">
                    Detected categories ({preview.detectedCategories.length})
                  </summary>
                  <div className="mt-2 flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                    {preview.detectedCategories.map((c, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[11px] text-slate-700"
                      >
                        {c.code ? <strong>{c.code}:</strong> : null} {c.name}
                      </span>
                    ))}
                  </div>
                </details>
              )}

              {/* Filters */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter preview by name, email, phone, address, category..."
                    className="w-full pl-8 pr-3 py-1.5 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as any)}
                    className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
                  >
                    <option value="all">All statuses ({rows.length})</option>
                    <option value="new">New only ({preview.newCount})</option>
                    <option value="exists">Already exist ({preview.existingCount})</option>
                    <option value="attention">Warnings ({preview.attentionCount})</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setRows((prev) => prev.map((r) => ({ ...r, selected: true })))}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50"
                  >
                    Select all
                  </button>
                  <button
                    type="button"
                    onClick={() => setRows((prev) => prev.map((r) => ({ ...r, selected: false })))}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50"
                  >
                    Select none
                  </button>
                </div>
              </div>

              {/* Review Table */}
              <div className="overflow-x-auto border border-slate-200 rounded-xl max-h-[44vh]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-100 sticky top-0 z-10">
                    <tr>
                      <th className="p-2 w-8"></th>
                      <th className="p-2 font-semibold min-w-[180px]">Company Name</th>
                      <th className="p-2 font-semibold min-w-[130px]">Email</th>
                      <th className="p-2 font-semibold min-w-[120px]">Contact No</th>
                      <th className="p-2 font-semibold min-w-[170px]">Address</th>
                      <th className="p-2 font-semibold min-w-[120px]">Categories</th>
                      <th className="p-2 font-semibold min-w-[110px]">Status / Issues</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredRows.map((row) => {
                      const hasIssues = row.issues && row.issues.length > 0;
                      const extraPhones = row.additionalPhones?.length || 0;
                      const extraEmails = row.additionalEmails?.length || 0;
                      return (
                        <tr
                          key={row.tempId}
                          className={hasIssues ? 'bg-amber-50/70' : 'bg-white'}
                        >
                          <td className="p-2 text-center align-top pt-2.5">
                            <input
                              type="checkbox"
                              checked={Boolean(row.selected)}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                setRows((prev) =>
                                  prev.map((r) =>
                                    r.tempId === row.tempId ? { ...r, selected: checked } : r
                                  )
                                );
                              }}
                            />
                          </td>
                          <td className="p-2 align-top">
                            <input
                              type="text"
                              value={row.name}
                              onChange={(e) => {
                                const val = e.target.value;
                                setRows((prev) =>
                                  prev.map((r) =>
                                    r.tempId === row.tempId ? { ...r, name: val } : r
                                  )
                                );
                              }}
                              className="w-full border border-slate-200 rounded px-1.5 py-1 text-xs font-medium"
                            />
                            {row.areas && row.areas.length > 0 && (
                              <div className="text-[10px] text-slate-500 mt-0.5 truncate">
                                Areas: {row.areas.join(', ')}
                              </div>
                            )}
                          </td>
                          <td className="p-2 align-top">
                            <div className="flex items-center gap-1">
                              <input
                                type="text"
                                value={row.email}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setRows((prev) =>
                                    prev.map((r) =>
                                      r.tempId === row.tempId ? { ...r, email: val } : r
                                    )
                                  );
                                }}
                                className="w-full border border-slate-200 rounded px-1.5 py-1 text-xs"
                              />
                              {extraEmails > 0 && (
                                <span
                                  className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 text-[10px] font-semibold shrink-0"
                                  title={(row.additionalEmails || []).join(', ')}
                                >
                                  +{extraEmails}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="p-2 align-top">
                            <div className="flex items-center gap-1">
                              <input
                                type="text"
                                value={row.contactNumber}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setRows((prev) =>
                                    prev.map((r) =>
                                      r.tempId === row.tempId ? { ...r, contactNumber: val } : r
                                    )
                                  );
                                }}
                                onBlur={(e) => {
                                  const norm = normalizeSriLankanPhone(e.target.value);
                                  if (norm.status === 'valid' || norm.status === 'foreign') {
                                    setRows((prev) =>
                                      prev.map((r) =>
                                        r.tempId === row.tempId
                                          ? { ...r, contactNumber: norm.value }
                                          : r
                                      )
                                    );
                                  }
                                }}
                                className="w-28 border border-slate-200 rounded px-1.5 py-1 text-xs"
                              />
                              {extraPhones > 0 && (
                                <span
                                  className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 text-[10px] font-semibold shrink-0"
                                  title={(row.additionalPhones || []).join(', ')}
                                >
                                  +{extraPhones}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="p-2 align-top">
                            <input
                              type="text"
                              value={row.address}
                              onChange={(e) => {
                                const val = e.target.value;
                                setRows((prev) =>
                                  prev.map((r) =>
                                    r.tempId === row.tempId ? { ...r, address: val } : r
                                  )
                                );
                              }}
                              className="w-full border border-slate-200 rounded px-1.5 py-1 text-xs"
                            />
                          </td>
                          <td className="p-2 align-top">
                            <div className="flex flex-wrap gap-1">
                              {(row.categories || []).slice(0, 2).map((c, idx) => (
                                <span
                                  key={idx}
                                  title={`${c.code ? c.code + ': ' : ''}${c.name}`}
                                  className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-[10px] font-medium text-slate-700"
                                >
                                  {c.code || c.name.slice(0, 14)}
                                </span>
                              ))}
                              {(row.categories || []).length > 2 && (
                                <span
                                  title={row.categories.map((c) => `${c.code || c.name}`).join(', ')}
                                  className="px-1.5 py-0.5 rounded bg-rose-50 text-[#8B0A2B] text-[10px] font-semibold"
                                >
                                  +{row.categories.length - 2}
                                </span>
                              )}
                              {(!row.categories || row.categories.length === 0) && '—'}
                            </div>
                          </td>
                          <td className="p-2 align-top space-y-1">
                            {row.status === 'exists' ? (
                              <select
                                value={row.action || 'auto'}
                                onChange={(e) => {
                                  const act = e.target.value as 'auto' | 'skip' | 'update' | 'replace';
                                  setRows((prev) =>
                                    prev.map((r) =>
                                      r.tempId === row.tempId ? { ...r, action: act } : r
                                    )
                                  );
                                }}
                                className="border border-blue-300 bg-blue-50 text-blue-800 rounded px-1.5 py-0.5 text-[11px] w-full"
                              >
                                <option value="auto">Exists ({duplicateMode})</option>
                                <option value="update">Update / Merge</option>
                                <option value="skip">Skip</option>
                                <option value="replace">Replace</option>
                              </select>
                            ) : (
                              <span className="inline-block px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-semibold">
                                New
                              </span>
                            )}
                            {hasIssues && (
                              <div
                                className="text-[10px] text-amber-800 leading-tight"
                                title={[...(row.issues || []), ...(row.emailSuggestions || [])].join(' | ')}
                              >
                                {row.issues[0]}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between pt-2">
                <span className="text-xs text-slate-500">
                  Selected: <strong>{selectedCount}</strong> supplier(s)
                  {selectedCount > 1000 && (
                    <span className="text-red-600 font-semibold ml-2">
                      (Max 1000 rows per batch — please deselect some)
                    </span>
                  )}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setStep('upload')}
                    className="px-4 py-2 rounded-lg text-xs font-semibold border border-slate-300 text-slate-700"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    disabled={selectedCount === 0 || selectedCount > 1000 || loading}
                    onClick={handleConfirm}
                    className="px-5 py-2 rounded-lg text-xs font-semibold bg-[#8B0A2B] text-white hover:bg-[#700822] disabled:opacity-50"
                  >
                    {loading ? 'Importing...' : `Confirm Import (${selectedCount})`}
                  </button>
                </div>
              </div>
            </div>
          )}

          {step === 'result' && result && (
            <div className="space-y-4 py-4 text-center">
              <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
              <h4 className="text-base font-bold text-slate-900">Import Complete</h4>
              <div className="flex justify-center flex-wrap gap-3 text-xs">
                <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 font-semibold">
                  Created: {result.created}
                </span>
                <span className="px-3 py-1 rounded-full bg-blue-50 text-blue-700 font-semibold">
                  Updated / Merged: {result.merged}
                </span>
                <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-700 font-semibold">
                  Skipped: {result.skipped}
                </span>
                {result.failed.length > 0 && (
                  <span className="px-3 py-1 rounded-full bg-red-50 text-red-700 font-semibold">
                    Failed: {result.failed.length}
                  </span>
                )}
              </div>
              {result.failed.length > 0 && (
                <div className="space-y-2 max-w-lg mx-auto">
                  <ul className="text-left text-xs text-red-600 bg-red-50 p-3 rounded-lg max-h-40 overflow-y-auto">
                    {result.failed.map((f, i) => (
                      <li key={i}>{f.name}: {f.reason}</li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    onClick={handleDownloadFailureCsv}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8B0A2B] hover:underline"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download failure report (.csv)
                  </button>
                </div>
              )}
              <div className="flex justify-center gap-3 pt-2">
                {result.importBatchId && result.created > 0 && (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={async () => {
                      setLoading(true);
                      try {
                        const token = getStoredToken();
                        await fetch(`${baseUrl}/api/bidders/import/undo`, {
                          method: 'POST',
                          headers: {
                            'Content-Type': 'application/json',
                            ...(token ? { Authorization: `Bearer ${token}` } : {})
                          },
                          body: JSON.stringify({ importBatchId: result.importBatchId })
                        });
                        onSuccess();
                        handleClose();
                      } finally {
                        setLoading(false);
                      }
                    }}
                    className="px-4 py-2 rounded-lg text-xs font-semibold border border-red-300 text-red-700 hover:bg-red-50"
                  >
                    Undo last import
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-5 py-2 rounded-lg text-xs font-semibold bg-[#8B0A2B] text-white"
                >
                  Done
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
