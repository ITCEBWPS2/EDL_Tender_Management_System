import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  FileSpreadsheet,
  Upload,
  Download,
  Plus,
  Trash2,
  RefreshCw,
  Search,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  X,
  Edit2,
  Save
} from 'lucide-react';
import { Button } from '../ui/Button';
import { apiFetch } from '../../utils/api';

export interface ColumnDef {
  key: string;
  header: string;
  align?: 'left' | 'center' | 'right';
  minWidthPx?: number;
}

export interface ExcelImportReportSheetProps {
  reportType: 'poles' | 'materials' | 'services';
  title: string;
  columns: ColumnDef[];
}

export function ExcelImportReportSheet({
  reportType,
  title,
  columns
}: ExcelImportReportSheetProps) {
  const [rows, setRows] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Import Dialog States
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [previewData, setPreviewData] = useState<{
    totalRows: number;
    sampleRows: any[];
    allRows: any[];
    errors: { rowNumber: number; reason: string }[];
  } | null>(null);
  const [importMode, setImportMode] = useState<'replace' | 'append'>('replace');
  const [isCommitting, setIsCommitting] = useState(false);

  // Inline editing state
  const [editingRowId, setEditingRowId] = useState<string | null>(null);
  const [editFormData, setEditFormData] = useState<any>({});
  const [isSavingRow, setIsSavingRow] = useState(false);

  // Add Row Modal
  const [isAddRowModalOpen, setIsAddRowModalOpen] = useState(false);
  const [newRowData, setNewRowData] = useState<any>({});
  const [isAddingRow, setIsAddingRow] = useState(false);

  // Clear confirmation modal
  const [isClearModalOpen, setIsClearModalOpen] = useState(false);
  const [isClearing, setIsClearing] = useState(false);

  // Export states
  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4500);
  };

  // Fetch saved rows on mount
  const fetchRows = async () => {
    setIsLoading(true);
    try {
      const res = await apiFetch(`/api/report-sheets/${reportType}`);
      if (!res.ok) throw new Error('Failed to load table data.');
      const json = await res.json();
      setRows(json.data || []);
    } catch (err: any) {
      showToast(err.message || 'Failed to load report data.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchRows();
  }, [reportType]);

  // Client-side search filtering
  const filteredRows = useMemo(() => {
    if (!searchQuery.trim()) return rows;
    const q = searchQuery.toLowerCase();
    return rows.filter((r) =>
      columns.some((col) => {
        const val = r[col.key];
        return val !== undefined && val !== null && String(val).toLowerCase().includes(q);
      })
    );
  }, [rows, searchQuery, columns]);

  // Download template
  const handleDownloadTemplate = async () => {
    try {
      const res = await apiFetch(`/api/report-sheets/${reportType}/template`);
      if (!res.ok) throw new Error('Failed to download template');
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${title}_Template.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      showToast('Template downloaded successfully.');
    } catch (err: any) {
      showToast(err.message || 'Error downloading template', 'error');
    }
  };

  // Select file and parse preview
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      showToast('File size exceeds 10 MB limit.', 'error');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setImportFile(file);
    setIsParsing(true);
    setPreviewData(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await apiFetch(`/api/report-sheets/${reportType}/parse-preview`, {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to parse file.');

      setPreviewData(data);
      setIsImportModalOpen(true);
    } catch (err: any) {
      showToast(err.message || 'Invalid spreadsheet file.', 'error');
    } finally {
      setIsParsing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Commit import
  const handleConfirmImport = async () => {
    if (!previewData || !previewData.allRows) return;
    setIsCommitting(true);
    try {
      const res = await apiFetch(`/api/report-sheets/${reportType}/import`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: importMode,
          rows: previewData.allRows
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to import data.');

      showToast(data.message || `Successfully imported ${previewData.totalRows} rows.`);
      setIsImportModalOpen(false);
      setPreviewData(null);
      setImportFile(null);
      fetchRows();
    } catch (err: any) {
      showToast(err.message || 'Import failed.', 'error');
    } finally {
      setIsCommitting(false);
    }
  };

  // Start inline editing
  const startEditRow = (row: any) => {
    setEditingRowId(row.id || row._id);
    const initial: any = {};
    columns.forEach((col) => {
      initial[col.key] = row[col.key] !== undefined && row[col.key] !== null ? row[col.key] : '';
    });
    setEditFormData(initial);
  };

  // Save inline edit
  const handleSaveInlineEdit = async (rowId: string) => {
    setIsSavingRow(true);
    try {
      const res = await apiFetch(`/api/report-sheets/${reportType}/rows/${rowId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rowData: editFormData })
      });
      if (!res.ok) throw new Error('Failed to update row.');
      const updated = await res.json();
      setRows((prev) =>
        prev.map((r) => ((r.id || r._id) === rowId ? { ...r, ...updated.data } : r))
      );
      setEditingRowId(null);
      showToast('Row updated successfully.');
    } catch (err: any) {
      showToast(err.message || 'Failed to save changes.', 'error');
    } finally {
      setIsSavingRow(false);
    }
  };

  // Delete row
  const handleDeleteRow = async (rowId: string) => {
    if (!window.confirm('Are you sure you want to delete this row?')) return;
    try {
      const res = await apiFetch(`/api/report-sheets/${reportType}/rows/${rowId}`, {
        method: 'DELETE'
      });
      if (!res.ok) throw new Error('Failed to delete row.');
      setRows((prev) => prev.filter((r) => (r.id || r._id) !== rowId));
      showToast('Row deleted.');
    } catch (err: any) {
      showToast(err.message || 'Failed to delete row.', 'error');
    }
  };

  // Clear all rows
  const handleClearAll = async () => {
    setIsClearing(true);
    try {
      const res = await apiFetch(`/api/report-sheets/${reportType}`, {
        method: 'DELETE'
      });
      if (!res.ok) throw new Error('Failed to clear table.');
      setRows([]);
      setIsClearModalOpen(false);
      showToast('Table cleared successfully.');
    } catch (err: any) {
      showToast(err.message || 'Failed to clear table.', 'error');
    } finally {
      setIsClearing(false);
    }
  };

  // Add single row
  const handleAddRow = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsAddingRow(true);
    try {
      const res = await apiFetch(`/api/report-sheets/${reportType}/rows`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rowData: newRowData })
      });
      if (!res.ok) throw new Error('Failed to add row.');
      const created = await res.json();
      setRows((prev) => [...prev, created.data]);
      setIsAddRowModalOpen(false);
      setNewRowData({});
      showToast('New row added successfully.');
    } catch (err: any) {
      showToast(err.message || 'Failed to add row.', 'error');
    } finally {
      setIsAddingRow(false);
    }
  };

  // Download Excel / PDF of current table data
  const handleExport = async (format: 'xlsx' | 'pdf') => {
    if (format === 'xlsx') setIsExportingExcel(true);
    if (format === 'pdf') setIsExportingPdf(true);

    try {
      const res = await apiFetch(`/api/report-sheets/${reportType}/export`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          format,
          rows: filteredRows
        })
      });

      if (!res.ok) throw new Error(`Export failed (HTTP ${res.status})`);
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const today = new Date().toISOString().slice(0, 10);
      a.download = `${title}_Report_${today}.${format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      showToast(`${title} Report downloaded as ${format.toUpperCase()}`);
    } catch (err: any) {
      showToast(err.message || `Download failed`, 'error');
    } finally {
      if (format === 'xlsx') setIsExportingExcel(false);
      if (format === 'pdf') setIsExportingPdf(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed top-6 right-6 z-50 flex items-center gap-3 px-5 py-3 rounded-xl shadow-xl text-white text-sm font-medium animate-in slide-in-from-top-2 duration-300 ${
            toast.type === 'success' ? 'bg-green-600' : 'bg-red-600'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Hidden File Input for Excel Import */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept=".xlsx,.xls,.csv"
        className="hidden"
      />

      {/* Header Card with Actions */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <span className="px-2.5 py-1 rounded-md text-xs font-bold uppercase tracking-wider bg-[#FFF1C2] text-[#7A5600] border border-[#FFE08A]">
              Report Table
            </span>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">{title} Report</h1>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Import Excel sheet to populate data, edit rows, and export exact sheet reports
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Download Template */}
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-300 transition-colors shadow-xs"
            title="Download blank Excel template matching table structure"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>Download Template</span>
          </button>

          {/* Import Excel Button */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isParsing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-gradient-to-r from-[#8B0A2B] to-[#A50D32] hover:from-[#A50D32] hover:to-[#B8143C] text-white transition-all shadow-sm disabled:opacity-50"
          >
            <Upload className="w-4 h-4" />
            <span>{isParsing ? 'Reading Excel...' : 'Import Excel'}</span>
          </button>

          {/* Download PDF */}
          <Button
            type="button"
            onClick={() => handleExport('pdf')}
            isLoading={isExportingPdf}
            disabled={rows.length === 0}
            variant="secondary"
            className="bg-white hover:bg-[#FFF6E5] text-slate-800 shadow-sm border border-slate-200 text-xs px-3 py-2"
          >
            Download PDF
          </Button>

          {/* Download Excel */}
          <Button
            type="button"
            onClick={() => handleExport('xlsx')}
            isLoading={isExportingExcel}
            disabled={rows.length === 0}
            variant="primary"
            className="text-xs px-3.5 py-2"
            leftIcon={<FileSpreadsheet className="w-4 h-4" />}
          >
            Download Excel
          </Button>
        </div>
      </div>

      {/* Table Card */}
      <div className="bg-white rounded-xl shadow-lg border border-slate-300 overflow-hidden relative">
        {/* Table Toolbar */}
        <div className="p-4 bg-slate-50/90 border-b border-slate-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="text-sm font-bold text-slate-800">
              Report Preview ({filteredRows.length} {filteredRows.length === 1 ? 'row' : 'rows'})
            </span>
            {isLoading && (
              <span className="flex items-center gap-1.5 text-xs text-slate-500 ml-2">
                <RefreshCw className="w-3 h-3 animate-spin text-[#8B0A2B]" />
                Loading rows...
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {/* Search Input */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search table rows..."
                className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] focus:border-transparent text-slate-800 w-48 sm:w-60"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            {/* Add Row Button */}
            <button
              type="button"
              onClick={() => {
                setNewRowData({});
                setIsAddRowModalOpen(true);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 transition-colors"
            >
              <Plus className="w-3.5 h-3.5 text-green-600" />
              <span>Add Row</span>
            </button>

            {/* Clear Table Button */}
            {rows.length > 0 && (
              <button
                type="button"
                onClick={() => setIsClearModalOpen(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-white hover:bg-red-50 text-red-600 border border-red-200 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear Table</span>
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Grid Table */}
        <div className="report-table-container max-h-[720px] m-4">
          <table className="report-table">
            <thead className="sticky top-0 z-10 text-[11px]">
              <tr>
                <th style={{ width: '45px', textAlign: 'center' }}>#</th>
                {columns.map((col) => (
                  <th
                    key={col.key}
                    className="whitespace-normal leading-tight"
                    style={{ minWidth: `${col.minWidthPx || 100}px` }}
                  >
                    {col.header}
                  </th>
                ))}
                <th style={{ width: '80px', textAlign: 'center' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && rows.length === 0 ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td style={{ textAlign: 'center' }}>{i + 1}</td>
                    {columns.map((col) => (
                      <td key={col.key}>
                        <div className="h-4 bg-slate-200 rounded w-full"></div>
                      </td>
                    ))}
                    <td></td>
                  </tr>
                ))
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={columns.length + 2} className="p-12 text-center bg-white">
                    <div className="max-w-md mx-auto space-y-3">
                      <div className="w-12 h-12 bg-amber-50 text-[#8B0A2B] rounded-full flex items-center justify-center mx-auto">
                        <FileSpreadsheet className="w-6 h-6" />
                      </div>
                      <h3 className="text-base font-bold text-slate-800">
                        {rows.length === 0 ? 'No data yet' : 'No matching rows found'}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {rows.length === 0
                          ? 'Import an Excel sheet or click "Add Row" to add rows to this table.'
                          : `No rows matched your search "${searchQuery}".`}
                      </p>
                      {rows.length === 0 && (
                        <div className="pt-2 flex justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#8B0A2B] text-white hover:bg-[#6B0720]"
                          >
                            <Upload className="w-3.5 h-3.5" />
                            <span>Import Excel Sheet</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                filteredRows.map((r, rowIdx) => {
                  const rowId = r.id || r._id;
                  const isEditing = editingRowId === rowId;

                  return (
                    <tr key={rowId || rowIdx}>
                      <td style={{ textAlign: 'center', fontWeight: 'bold', color: '#64748B' }}>
                        {rowIdx + 1}
                      </td>

                      {columns.map((col) => (
                        <td
                          key={col.key}
                          style={{ textAlign: col.align || 'left' }}
                          className="p-1.5"
                        >
                          {isEditing ? (
                            <input
                              type="text"
                              value={editFormData[col.key] || ''}
                              onChange={(e) =>
                                setEditFormData((prev: any) => ({
                                  ...prev,
                                  [col.key]: e.target.value
                                }))
                              }
                              className="w-full px-2 py-1 text-xs border border-[#8B0A2B] rounded focus:outline-none"
                            />
                          ) : (
                            <span className="text-slate-800">
                              {r[col.key] !== undefined && r[col.key] !== null && String(r[col.key]).trim() !== ''
                                ? String(r[col.key])
                                : '—'}
                            </span>
                          )}
                        </td>
                      ))}

                      <td style={{ textAlign: 'center' }}>
                        <div className="flex items-center justify-center gap-1.5">
                          {isEditing ? (
                            <>
                              <button
                                type="button"
                                onClick={() => handleSaveInlineEdit(rowId)}
                                disabled={isSavingRow}
                                className="p-1 text-green-600 hover:text-green-800 hover:bg-green-50 rounded"
                                title="Save"
                              >
                                <Save className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingRowId(null)}
                                className="p-1 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded"
                                title="Cancel"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => startEditRow(r)}
                                className="p-1 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded"
                                title="Edit Row"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteRow(rowId)}
                                className="p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded"
                                title="Delete Row"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* IMPORT PREVIEW DIALOG */}
      {isImportModalOpen && previewData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/70">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-[#FFF6E5] rounded-lg text-[#8B0A2B]">
                  <Upload className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Import Excel Preview - {title}
                  </h3>
                  <p className="text-xs text-slate-500">
                    File: <span className="font-semibold text-slate-700">{importFile?.name}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsImportModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl">
                  <span className="text-xs font-semibold text-blue-700 block">Total Rows Detected</span>
                  <span className="text-2xl font-bold text-blue-900">{previewData.totalRows}</span>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                  <span className="text-xs font-semibold text-slate-600 block">Current Table Rows</span>
                  <span className="text-2xl font-bold text-slate-800">{rows.length}</span>
                </div>
              </div>

              {/* Import Mode selection */}
              <div className="space-y-2 pt-2">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Import Action:
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label
                    className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                      importMode === 'replace'
                        ? 'border-[#8B0A2B] bg-[#FFF6E5]/40 text-[#8B0A2B]'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="importMode"
                      value="replace"
                      checked={importMode === 'replace'}
                      onChange={() => setImportMode('replace')}
                      className="mt-1 text-[#8B0A2B] focus:ring-[#8B0A2B]"
                    />
                    <div>
                      <span className="text-sm font-bold block">Replace existing data</span>
                      <span className="text-xs text-slate-500">
                        Clears current {rows.length} rows and loads the new rows
                      </span>
                    </div>
                  </label>

                  <label
                    className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                      importMode === 'append'
                        ? 'border-[#8B0A2B] bg-[#FFF6E5]/40 text-[#8B0A2B]'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="importMode"
                      value="append"
                      checked={importMode === 'append'}
                      onChange={() => setImportMode('append')}
                      className="mt-1 text-[#8B0A2B] focus:ring-[#8B0A2B]"
                    />
                    <div>
                      <span className="text-sm font-bold block">Append to existing data</span>
                      <span className="text-xs text-slate-500">
                        Keeps existing rows and adds {previewData.totalRows} rows at the bottom
                      </span>
                    </div>
                  </label>
                </div>
              </div>

              {/* Sample preview table */}
              <div className="space-y-1.5 pt-2">
                <span className="text-xs font-semibold text-slate-600 block">
                  Sample Data (First {Math.min(previewData.sampleRows.length, 5)} rows):
                </span>
                <div className="border border-slate-200 rounded-lg overflow-x-auto max-h-48 text-xs">
                  <table className="w-full divide-y divide-slate-200">
                    <thead className="bg-slate-50">
                      <tr>
                        {columns.slice(0, 5).map((c) => (
                          <th key={c.key} className="px-3 py-2 text-left font-semibold text-slate-700">
                            {c.header}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {previewData.sampleRows.slice(0, 5).map((row, idx) => (
                        <tr key={idx}>
                          {columns.slice(0, 5).map((c) => (
                            <td key={c.key} className="px-3 py-1.5 text-slate-700 truncate max-w-xs">
                              {row[c.key] || '—'}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-100 bg-slate-50/50">
              <button
                type="button"
                onClick={() => setIsImportModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 rounded-lg"
              >
                Cancel
              </button>
              <Button
                type="button"
                onClick={handleConfirmImport}
                isLoading={isCommitting}
                leftIcon={<Upload className="w-4 h-4" />}
              >
                Confirm & Import {previewData.totalRows} Rows
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ADD ROW MODAL */}
      {isAddRowModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/70">
              <h3 className="text-base font-bold text-slate-900">Add Row to {title} Table</h3>
              <button
                type="button"
                onClick={() => setIsAddRowModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddRow} className="p-6 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {columns.map((col) => (
                  <div key={col.key} className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-700">{col.header}</label>
                    <input
                      type="text"
                      value={newRowData[col.key] || ''}
                      onChange={(e) =>
                        setNewRowData((prev: any) => ({
                          ...prev,
                          [col.key]: e.target.value
                        }))
                      }
                      placeholder={`Enter ${col.header}...`}
                      className="w-full h-9 px-3 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#8B0A2B]"
                    />
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddRowModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 rounded-lg"
                >
                  Cancel
                </button>
                <Button type="submit" isLoading={isAddingRow}>
                  Add Row
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CLEAR CONFIRMATION MODAL */}
      {isClearModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md p-6 space-y-4">
            <div className="flex items-center gap-3 text-red-600">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h3 className="text-base font-bold text-slate-900">Clear {title} Table?</h3>
            </div>
            <p className="text-xs text-slate-600">
              This will remove all {rows.length} rows currently saved in the {title} table. This
              action cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setIsClearModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleClearAll}
                disabled={isClearing}
                className="px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg shadow-sm disabled:opacity-50"
              >
                {isClearing ? 'Clearing...' : 'Yes, Clear All'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
