import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Upload,
  FileText,
  Search,
  Plus,
  CheckCircle2,
  AlertTriangle,
  Trash2,
  Edit2,
  X,
  History,
  Tag,
} from 'lucide-react';
import { apiFetch } from '../../utils/api';

interface PlCodeItem {
  _id?: string;
  plCode: string;
  plCodeDisplay: string;
  category: string;
  description: string;
  unit: string;
  price: number | null;
  priceListYear?: number | null;
  active?: boolean;
  updated_at?: string;
}

interface PreviewRow extends PlCodeItem {
  warning?: string;
  status: 'New' | 'Updated' | 'Unchanged' | 'Warning';
}

interface PreviewData {
  fileName: string;
  year: number;
  summary: {
    totalRows: number;
    created: number;
    updated: number;
    unchanged: number;
    warnings: number;
    skipped: number;
  };
  rows: PreviewRow[];
}

interface PlImportLog {
  _id: string;
  fileName: string;
  year: number;
  uploadedBy: string;
  totalRows: number;
  created: number;
  updated: number;
  unchanged: number;
  skipped: number;
  createdAt: string;
}

const CATEGORIES = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const PAGE_SIZE = 25;

export function PlCodeCataloguePage() {
  // Catalogue state
  const [items, setItems] = useState<PlCodeItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [latestImport, setLatestImport] = useState<PlImportLog | null>(null);
  const [loading, setLoading] = useState(false);

  // Import PDF state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [priceListYear, setPriceListYear] = useState<number>(new Date().getFullYear());
  const [uploading, setUploading] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [importError, setImportError] = useState('');
  const [importSuccess, setImportSuccess] = useState('');
  const [preview, setPreview] = useState<PreviewData | null>(null);
  const [previewSearch, setPreviewSearch] = useState('');
  const [previewCategory, setPreviewCategory] = useState('');
  const [previewPage, setPreviewPage] = useState(1);

  // Import history
  const [imports, setImports] = useState<PlImportLog[]>([]);

  // Manual add/edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [formPlCode, setFormPlCode] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formUnit, setFormUnit] = useState('');
  const [formPrice, setFormPrice] = useState('');
  const [formError, setFormError] = useState('');
  const [savingManual, setSavingManual] = useState(false);

  const fetchCatalogue = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        paginated: 'true',
        page: String(page),
        limit: String(PAGE_SIZE),
      });
      if (search.trim()) qs.set('search', search.trim());
      if (category) qs.set('category', category);
      const res = await apiFetch(`/api/pl-codes?${qs.toString()}`);
      const data = await res.json();
      setItems(data.items || []);
      setTotal(data.total || 0);
      setTotalPages(data.totalPages || 1);
      setLatestImport(data.latestImport || null);
    } catch (err) {
      console.error('Failed to load PL codes:', err);
    } finally {
      setLoading(false);
    }
  }, [search, category, page]);

  const fetchImports = useCallback(async () => {
    try {
      const res = await apiFetch('/api/pl-codes/imports');
      const data = await res.json();
      setImports(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to load import history:', err);
    }
  }, []);

  useEffect(() => {
    fetchCatalogue();
  }, [fetchCatalogue]);

  useEffect(() => {
    fetchImports();
  }, [fetchImports]);

  const handleFileSelect = (file: File | null) => {
    setImportError('');
    setImportSuccess('');
    if (!file) {
      setSelectedFile(null);
      return;
    }
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!['pdf', 'xlsx', 'xls', 'csv', 'docx'].includes(ext)) {
      setImportError('Unsupported file type. Allowed: PDF, Excel (.xlsx, .xls), CSV, Word (.docx).');
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setImportError('File size must be 20 MB or less.');
      return;
    }
    setSelectedFile(file);
  };

  const handleUploadPreview = async () => {
    if (!selectedFile) {
      setImportError('Please select a file first.');
      return;
    }
    setUploading(true);
    setImportError('');
    setImportSuccess('');
    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('year', String(priceListYear));
      const res = await apiFetch('/api/pl-codes/import/preview', {
        method: 'POST',
        body: formData,
      });
      let data: any = {};
      try {
        data = await res.json();
      } catch {
        data = {};
      }
      if (!res.ok) {
        const msg = data?.message || res.statusText || 'Unknown server error';
        console.error('Upload & Preview failed:', { status: res.status, data });
        throw new Error(`Server returned ${res.status}: ${msg}`);
      }
      setPreview(data);
      setPreviewPage(1);
      setPreviewSearch('');
      setPreviewCategory('');
    } catch (err: any) {
      console.error('Upload & Preview error:', err);
      setImportError(err?.message || 'Failed to upload and parse file.');
    } finally {
      setUploading(false);
    }
  };

  const handleDownloadTemplate = async () => {
    try {
      const res = await apiFetch('/api/pl-codes/import/template');
      if (!res.ok) throw new Error(`Server returned ${res.status}`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'pl_code_import_template.xlsx';
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      console.error('Template download failed:', err);
      setImportError(err?.message || 'Failed to download template.');
    }
  };

  const handlePreviewRowChange = (
    plCode: string,
    field: 'description' | 'unit' | 'price',
    value: string
  ) => {
    if (!preview) return;
    setPreview({
      ...preview,
      rows: preview.rows.map((r) => {
        if (r.plCode !== plCode) return r;
        if (field === 'price') {
          const num = value === '' ? null : Number(value);
          return { ...r, price: Number.isFinite(num) ? num : null };
        }
        return { ...r, [field]: value };
      }),
    });
  };

  const handleConfirmImport = async () => {
    if (!preview) return;
    setConfirming(true);
    setImportError('');
    try {
      const res = await apiFetch('/api/pl-codes/import/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: preview.fileName,
          year: preview.year,
          rows: preview.rows,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to confirm import.');
      setImportSuccess(
        `Imported ${data.created} new, ${data.updated} updated, ${data.unchanged} unchanged.`
      );
      setPreview(null);
      setSelectedFile(null);
      await Promise.all([fetchCatalogue(), fetchImports()]);
    } catch (err: any) {
      setImportError(err?.message || 'Failed to confirm import.');
    } finally {
      setConfirming(false);
    }
  };

  const filteredPreviewRows = useMemo(() => {
    if (!preview) return [];
    const q = previewSearch.trim().toLowerCase();
    return preview.rows.filter((r) => {
      if (previewCategory && r.category !== previewCategory) return false;
      if (!q) return true;
      return (
        r.plCode.toLowerCase().includes(q) ||
        r.plCodeDisplay.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q)
      );
    });
  }, [preview, previewSearch, previewCategory]);

  const previewTotalPages = Math.max(1, Math.ceil(filteredPreviewRows.length / PAGE_SIZE));
  const pagedPreviewRows = filteredPreviewRows.slice(
    (previewPage - 1) * PAGE_SIZE,
    previewPage * PAGE_SIZE
  );

  const openAddModal = () => {
    setEditingCode(null);
    setFormPlCode('');
    setFormDesc('');
    setFormUnit('');
    setFormPrice('');
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (item: PlCodeItem) => {
    setEditingCode(item.plCode);
    setFormPlCode(item.plCode);
    setFormDesc(item.description);
    setFormUnit(item.unit);
    setFormPrice(item.price !== null && item.price !== undefined ? String(item.price) : '');
    setFormError('');
    setModalOpen(true);
  };

  const handleSaveManual = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSavingManual(true);
    try {
      const res = await apiFetch('/api/pl-codes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          plCode: formPlCode,
          description: formDesc,
          unit: formUnit,
          price: formPrice === '' ? null : Number(formPrice),
          priceListYear,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to save PL code.');
      setModalOpen(false);
      fetchCatalogue();
    } catch (err: any) {
      setFormError(err?.message || 'Failed to save PL code.');
    } finally {
      setSavingManual(false);
    }
  };

  const handleDeactivate = async (plCode: string) => {
    if (!window.confirm(`Deactivate PL code ${plCode}?`)) return;
    try {
      await apiFetch(`/api/pl-codes/${plCode}`, { method: 'DELETE' });
      fetchCatalogue();
    } catch (err) {
      console.error('Failed to deactivate PL code:', err);
    }
  };

  return (
    <div className="space-y-6 p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Tag className="w-6 h-6 text-[#8B0A2B]" />
            PL Code Catalogue
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage the master Price List of Materials catalogue and import annual PDFs.
          </p>
        </div>
        <div className="px-3 py-1.5 rounded-full bg-[#FFF6E5] border border-[#FFE08A] text-[#7A5600] text-xs font-medium">
          {total} codes
          {latestImport
            ? `, price list ${latestImport.year}, imported ${new Date(
                latestImport.createdAt
              ).toLocaleDateString()} by ${latestImport.uploadedBy}`
            : ''}
        </div>
      </div>

      {/* Import Price List Card */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <Upload className="w-4 h-4 text-[#8B0A2B]" />
            Import Price List (PDF, Excel, Word, CSV)
          </h2>
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="text-xs font-medium text-[#8B0A2B] hover:underline"
          >
            Download pl_code_import_template.xlsx
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div className="md:col-span-2">
            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFileSelect(e.dataTransfer.files?.[0] || null);
              }}
              className="flex items-center justify-between gap-3 px-4 py-5 border-2 border-dashed border-slate-300 rounded-lg cursor-pointer hover:border-[#8B0A2B] hover:bg-slate-50 transition-colors"
            >
              <div className="flex items-center gap-3">
                <FileText className="w-6 h-6 text-[#8B0A2B] shrink-0" />
                <div className="text-sm text-slate-600">
                  {selectedFile ? (
                    <div>
                      <span className="font-medium text-slate-900">{selectedFile.name}</span>
                      <span className="ml-2 text-xs text-slate-500">
                        ({(selectedFile.size / 1024).toFixed(1)} KB)
                      </span>
                    </div>
                  ) : (
                    <span>
                      Drag & drop file here, or{' '}
                      <span className="text-[#8B0A2B] font-semibold">browse</span> (PDF, Excel, Word or CSV, max 20 MB)
                    </span>
                  )}
                </div>
              </div>
              {selectedFile && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setSelectedFile(null);
                  }}
                  className="p-1 text-slate-400 hover:text-red-600 rounded"
                  title="Remove file"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <input
                type="file"
                accept=".pdf,.xlsx,.xls,.csv,.docx,application/pdf,text/csv"
                className="hidden"
                onChange={(e) => handleFileSelect(e.target.files?.[0] || null)}
              />
            </label>
          </div>

          <div className="flex items-end gap-3">
            <div className="flex-1">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Price list year
              </label>
              <input
                type="number"
                value={priceListYear}
                onChange={(e) => setPriceListYear(Number(e.target.value) || new Date().getFullYear())}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#8B0A2B]"
              />
            </div>
            <button
              type="button"
              onClick={handleUploadPreview}
              disabled={uploading || !selectedFile}
              className="px-4 py-2 rounded-lg text-sm font-semibold text-white bg-[#8B0A2B] hover:bg-[#720823] disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              {uploading ? 'Parsing...' : 'Upload & Preview'}
            </button>
          </div>
        </div>

        {importError && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            {importError}
          </div>
        )}
        {importSuccess && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {importSuccess}
          </div>
        )}
      </div>

      {/* Preview Section */}
      {preview && (
        <div className="bg-white rounded-xl border-2 border-[#FFE08A] shadow-sm p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Import Preview: {preview.fileName} ({preview.year})
              </h3>
              <p className="text-xs text-slate-500">
                Nothing is saved yet. Review or edit rows inline, then click Confirm import.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPreview(null)}
                className="px-3 py-1.5 rounded-lg text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmImport}
                disabled={confirming}
                className="px-4 py-1.5 rounded-lg text-sm font-semibold text-white bg-[#8B0A2B] hover:bg-[#720823] disabled:opacity-50"
              >
                {confirming ? 'Importing...' : 'Confirm import'}
              </button>
            </div>
          </div>

          {/* Summary counts */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-slate-500">Total Found</div>
              <div className="text-lg font-bold text-slate-900">{preview.summary.totalRows}</div>
            </div>
            <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200">
              <div className="text-emerald-700">New</div>
              <div className="text-lg font-bold text-emerald-800">{preview.summary.created}</div>
            </div>
            <div className="p-2.5 rounded-lg bg-blue-50 border border-blue-200">
              <div className="text-blue-700">Updated</div>
              <div className="text-lg font-bold text-blue-800">{preview.summary.updated}</div>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-slate-600">Unchanged</div>
              <div className="text-lg font-bold text-slate-700">{preview.summary.unchanged}</div>
            </div>
            <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200">
              <div className="text-amber-700">Warnings / Skipped</div>
              <div className="text-lg font-bold text-amber-800">
                {preview.summary.warnings + preview.summary.skipped}
              </div>
            </div>
          </div>

          {/* Preview filters */}
          <div className="flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={previewSearch}
                onChange={(e) => {
                  setPreviewSearch(e.target.value);
                  setPreviewPage(1);
                }}
                placeholder="Filter preview by code or description..."
                className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <select
              value={previewCategory}
              onChange={(e) => {
                setPreviewCategory(e.target.value);
                setPreviewPage(1);
              }}
              className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
            >
              <option value="">All Categories</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  Category {c}
                </option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#FFF6E5] text-[#7A5600] border-b border-[#FFE08A]">
                <tr>
                  <th className="px-3 py-2 font-semibold">PL Code</th>
                  <th className="px-3 py-2 font-semibold">Description</th>
                  <th className="px-3 py-2 font-semibold w-28">Unit</th>
                  <th className="px-3 py-2 font-semibold w-32">Price</th>
                  <th className="px-3 py-2 font-semibold w-28">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pagedPreviewRows.map((row) => (
                  <tr key={row.plCode} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-mono font-semibold text-slate-900">
                      {row.plCodeDisplay}
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="text"
                        value={row.description}
                        onChange={(e) =>
                          handlePreviewRowChange(row.plCode, 'description', e.target.value)
                        }
                        className="w-full px-2 py-1 border border-slate-300 rounded text-xs"
                      />
                      {row.warning && (
                        <p className="text-[11px] text-amber-700 mt-0.5">{row.warning}</p>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="text"
                        value={row.unit}
                        onChange={(e) => handlePreviewRowChange(row.plCode, 'unit', e.target.value)}
                        className="w-full px-2 py-1 border border-slate-300 rounded text-xs"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        step="any"
                        value={row.price ?? ''}
                        onChange={(e) =>
                          handlePreviewRowChange(row.plCode, 'price', e.target.value)
                        }
                        className="w-full px-2 py-1 border border-slate-300 rounded text-xs"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-medium ${
                          row.status === 'New'
                            ? 'bg-emerald-100 text-emerald-800'
                            : row.status === 'Updated'
                            ? 'bg-blue-100 text-blue-800'
                            : row.status === 'Warning'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>
              Page {previewPage} of {previewTotalPages} ({filteredPreviewRows.length} rows)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={previewPage <= 1}
                onClick={() => setPreviewPage((p) => p - 1)}
                className="px-2.5 py-1 border border-slate-300 rounded disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={previewPage >= previewTotalPages}
                onClick={() => setPreviewPage((p) => p + 1)}
                className="px-2.5 py-1 border border-slate-300 rounded disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Saved Catalogue Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900">Saved PL Codes</h2>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#8B0A2B] hover:bg-[#720823]"
          >
            <Plus className="w-3.5 h-3.5" />
            Add code manually
          </button>
        </div>

        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by PL code (e.g. A02122 or A 02 12 2) or description..."
              className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
            className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
          >
            <option value="">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                Category {c}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#FFF6E5] text-[#7A5600] border-b border-[#FFE08A]">
              <tr>
                <th className="px-3 py-2 font-semibold">PL Code</th>
                <th className="px-3 py-2 font-semibold">Description</th>
                <th className="px-3 py-2 font-semibold">Unit</th>
                <th className="px-3 py-2 font-semibold text-right">Price</th>
                <th className="px-3 py-2 font-semibold text-center w-24">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-3 py-6 text-center text-slate-500">
                    Loading...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-3 py-6 text-center text-slate-500">
                    No PL codes found.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item.plCode} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-mono font-semibold text-slate-900">
                      {item.plCodeDisplay || item.plCode}
                    </td>
                    <td className="px-3 py-2 text-slate-700">{item.description}</td>
                    <td className="px-3 py-2 text-slate-600">{item.unit || '-'}</td>
                    <td className="px-3 py-2 text-right font-mono text-slate-700">
                      {item.price !== null && item.price !== undefined
                        ? item.price.toLocaleString(undefined, { minimumFractionDigits: 2 })
                        : '-'}
                    </td>
                    <td className="px-3 py-2 text-center">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          className="p-1 text-slate-600 hover:text-[#8B0A2B] rounded hover:bg-slate-100"
                          title="Edit"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeactivate(item.plCode)}
                          className="p-1 text-red-500 hover:text-red-700 rounded hover:bg-red-50"
                          title="Deactivate"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-600">
          <span>
            Page {page} of {totalPages} ({total} total)
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="px-2.5 py-1 border border-slate-300 rounded disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="px-2.5 py-1 border border-slate-300 rounded disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Import History */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3">
        <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
          <History className="w-4 h-4 text-[#8B0A2B]" />
          Import History
        </h2>
        {imports.length === 0 ? (
          <p className="text-xs text-slate-500">No imports recorded yet.</p>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-3 py-2 font-semibold">File Name</th>
                  <th className="px-3 py-2 font-semibold">Year</th>
                  <th className="px-3 py-2 font-semibold">Imported By</th>
                  <th className="px-3 py-2 font-semibold">Date</th>
                  <th className="px-3 py-2 font-semibold text-right">
                    Total / New / Updated / Unchanged
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {imports.map((imp) => (
                  <tr key={imp._id}>
                    <td className="px-3 py-2 font-medium text-slate-800">{imp.fileName}</td>
                    <td className="px-3 py-2">{imp.year}</td>
                    <td className="px-3 py-2">{imp.uploadedBy}</td>
                    <td className="px-3 py-2">
                      {new Date(imp.createdAt).toLocaleString()}
                    </td>
                    <td className="px-3 py-2 text-right font-mono">
                      {imp.totalRows} / {imp.created} / {imp.updated} / {imp.unchanged}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Manual Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                {editingCode ? `Edit PL Code ${editingCode}` : 'Add PL Code Manually'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveManual} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  PL Code *
                </label>
                <input
                  type="text"
                  value={formPlCode}
                  disabled={Boolean(editingCode)}
                  onChange={(e) => setFormPlCode(e.target.value)}
                  placeholder="e.g. A02122"
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg disabled:bg-slate-100"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Description *
                </label>
                <input
                  type="text"
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Unit</label>
                  <input
                    type="text"
                    value={formUnit}
                    onChange={(e) => setFormUnit(e.target.value)}
                    placeholder="e.g. No."
                    className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Price</label>
                  <input
                    type="number"
                    step="any"
                    value={formPrice}
                    onChange={(e) => setFormPrice(e.target.value)}
                    className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              {formError && <p className="text-xs text-red-600">{formError}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingManual}
                  className="px-4 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#8B0A2B] hover:bg-[#720823]"
                >
                  {savingManual ? 'Saving...' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
