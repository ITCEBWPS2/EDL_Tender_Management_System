import React, { useState, useRef } from 'react';
import {
  X,
  Upload,
  Download,
  FileSpreadsheet,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  ExternalLink
} from 'lucide-react';
import { apiFetch } from '../../utils/api';
import { validateFileSize, validateFileType, formatFileSize } from '../../config/upload';
import { getOpeningSheetLabel } from '../../config/categoryOpeningSheetMap';

interface TargetField {
  key: string;
  label: string;
  type: string;
  required: boolean;
}

interface PreviewRow {
  rowNumber: number;
  values: Record<string, string>;
  valid: boolean;
  errors: string[];
}

export interface OpeningSheetImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  tenderId: string;
  sheetType: string;
  onImportSuccess: (importedCount: number) => void;
  onOpenOpeningSheet: () => void;
}

const IMPORT_ALLOWED_EXTS = ['.xlsx', '.xls', '.csv'];

export function OpeningSheetImportModal({
  isOpen,
  onClose,
  tenderId,
  sheetType,
  onImportSuccess,
  onOpenOpeningSheet
}: OpeningSheetImportModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [mode, setMode] = useState<'replace' | 'append'>('replace');

  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const [detectedHeaders, setDetectedHeaders] = useState<string[]>([]);
  const [targetFields, setTargetFields] = useState<TargetField[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [rawRows, setRawRows] = useState<Record<string, any>[]>([]);
  const [previewRows, setPreviewRows] = useState<PreviewRow[]>([]);
  const [totalRows, setTotalRows] = useState(0);
  const [validCount, setValidCount] = useState(0);
  const [errorCount, setErrorCount] = useState(0);

  const [isImporting, setIsImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccessMsg, setImportSuccessMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const sheetLabel = getOpeningSheetLabel(sheetType) || sheetType;

  const resetState = () => {
    setSelectedFile(null);
    setPreviewError(null);
    setDetectedHeaders([]);
    setTargetFields([]);
    setMapping({});
    setRawRows([]);
    setPreviewRows([]);
    setTotalRows(0);
    setValidCount(0);
    setErrorCount(0);
    setImportError(null);
    setImportSuccessMsg(null);
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const handleDownloadTemplate = async () => {
    try {
      const res = await apiFetch(
        `/api/opening-sheet/template?sheetType=${encodeURIComponent(sheetType)}${tenderId ? `&tenderId=${encodeURIComponent(tenderId)}` : ''}`
      );
      if (!res.ok) throw new Error('Failed to download template.');
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Opening_Sheet_Template_${sheetType}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      setPreviewError(err.message || 'Failed to download template.');
    }
  };

  const uploadForPreview = async (file: File) => {
    setPreviewError(null);
    setImportError(null);
    setImportSuccessMsg(null);

    const sizeCheck = validateFileSize(file, 10);
    if (!sizeCheck.valid) {
      setPreviewError(sizeCheck.error || 'File exceeds 10 MB limit.');
      return;
    }

    const typeCheck = validateFileType(file, IMPORT_ALLOWED_EXTS);
    if (!typeCheck.valid) {
      setPreviewError('Invalid file type. Please upload an .xlsx, .xls, or .csv file.');
      return;
    }

    setSelectedFile(file);
    setIsLoadingPreview(true);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('sheetType', sheetType);

      const res = await apiFetch(`/api/tenders/${tenderId}/opening-sheet/import-preview`, {
        method: 'POST',
        body: formData
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || `Preview failed (HTTP ${res.status})`);
      }

      setDetectedHeaders(data.detectedHeaders || []);
      setTargetFields(data.targetFields || []);
      setMapping(data.mapping || {});
      setRawRows(data.rawRows || []);
      setPreviewRows(data.previewRows || []);
      setTotalRows(data.totalRows || 0);
      setValidCount(data.validCount || 0);
      setErrorCount(data.errorCount || 0);
    } catch (err: any) {
      setPreviewError(err.message || 'Failed to parse file.');
    } finally {
      setIsLoadingPreview(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) uploadForPreview(file);
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) uploadForPreview(file);
  };

  const handleMappingChange = (header: string, newFieldKey: string) => {
    const updatedMapping = { ...mapping, [header]: newFieldKey };
    setMapping(updatedMapping);

    // Recompute preview rows locally for immediate feedback
    const fieldByKey: Record<string, TargetField> = {};
    targetFields.forEach((f) => { fieldByKey[f.key] = f; });

    let vCount = 0;
    let eCount = 0;
    const updatedPreview: PreviewRow[] = rawRows.slice(0, 20).map((raw, idx) => {
      const values: Record<string, string> = {};
      const errors: string[] = [];

      Object.entries(updatedMapping).forEach(([h, fKey]) => {
        if (!fKey || !fieldByKey[fKey]) return;
        const val = raw[h] !== undefined && raw[h] !== null ? String(raw[h]).trim() : '';
        values[fKey] = val;
      });

      if (!values.nameAndAddress || !values.nameAndAddress.trim()) {
        errors.push('Missing Bidder Name & Address');
      }

      const valid = errors.length === 0;
      if (valid) vCount++;
      else eCount++;

      return { rowNumber: idx + 1, values, valid, errors };
    });

    setPreviewRows(updatedPreview);
    setValidCount(vCount);
    setErrorCount(eCount);
  };

  const handleConfirmImport = async () => {
    if (validCount === 0 || rawRows.length === 0) return;
    setIsImporting(true);
    setImportError(null);

    try {
      const res = await apiFetch(`/api/tenders/${tenderId}/opening-sheet/import`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sheetType,
          mode,
          rows: rawRows,
          mapping
        })
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || `Import failed (HTTP ${res.status})`);
      }

      setImportSuccessMsg(data.message || `Successfully imported ${data.importedCount || validCount} row(s).`);
      onImportSuccess(data.importedCount || validCount);
    } catch (err: any) {
      setImportError(err.message || 'Failed to import opening sheet data.');
    } finally {
      setIsImporting(false);
    }
  };

  const mappedFields = targetFields.filter((f) => Object.values(mapping).includes(f.key));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-[#8B0A2B]/10 rounded-lg text-[#8B0A2B]">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Import Opening Sheet Data</h3>
              <p className="text-xs text-slate-500">
                Selected Sheet Type: <span className="font-semibold text-[#8B0A2B]">{sheetLabel}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {/* Success Banner */}
          {importSuccessMsg && (
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-emerald-800">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <span className="text-sm font-semibold">{importSuccessMsg}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    handleClose();
                    onOpenOpeningSheet();
                  }}
                  className="px-4 py-2 bg-[#8B0A2B] hover:bg-[#6b0720] text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open Opening Sheet
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-3 py-2 bg-white border border-slate-300 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-50"
                >
                  Close
                </button>
              </div>
            </div>
          )}

          {/* Top Controls: Template Download & Mode */}
          {!importSuccessMsg && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-slate-700">Import Mode</p>
                <div className="flex items-center gap-4">
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="radio"
                      name="importMode"
                      value="replace"
                      checked={mode === 'replace'}
                      onChange={() => setMode('replace')}
                      className="accent-[#8B0A2B]"
                    />
                    Replace existing bidders
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="radio"
                      name="importMode"
                      value="append"
                      checked={mode === 'append'}
                      onChange={() => setMode('append')}
                      className="accent-[#8B0A2B]"
                    />
                    Append to existing bidders
                  </label>
                </div>
              </div>

              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-[#8B0A2B]/30 text-[#8B0A2B] hover:bg-[#8B0A2B]/5 rounded-lg text-xs font-semibold transition-colors shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                Download template (.xlsx)
              </button>
            </div>
          )}

          {/* Drag & Drop / Browse Area */}
          {!importSuccessMsg && (
            <div
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all ${
                isDragging
                  ? 'border-[#8B0A2B] bg-[#8B0A2B]/5'
                  : 'border-slate-300 hover:border-[#8B0A2B]/60 hover:bg-slate-50'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleFileChange}
                className="hidden"
              />
              <Upload className="w-8 h-8 text-[#8B0A2B]/70 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-800">
                {selectedFile ? `${selectedFile.name} (${formatFileSize(selectedFile.size)})` : 'Drag & drop your Excel or CSV file here, or click to browse'}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Accepted formats: .xlsx, .xls, .csv (Max 10 MB, up to 200 rows)
              </p>
            </div>
          )}

          {/* Loading State */}
          {isLoadingPreview && (
            <div className="p-6 text-center text-sm text-slate-600 flex items-center justify-center gap-2">
              <RefreshCw className="w-4 h-4 animate-spin text-[#8B0A2B]" />
              Parsing and validating file...
            </div>
          )}

          {/* Error State */}
          {(previewError || importError) && (
            <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl flex items-center justify-between gap-3 text-red-800 text-xs">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                <span>{previewError || importError}</span>
              </div>
              {selectedFile && (
                <button
                  type="button"
                  onClick={() => uploadForPreview(selectedFile)}
                  className="px-3 py-1 bg-white border border-red-300 text-red-700 rounded-md font-semibold hover:bg-red-100 shrink-0"
                >
                  Retry
                </button>
              )}
            </div>
          )}

          {/* Preview & Column Mapping */}
          {!isLoadingPreview && previewRows.length > 0 && !importSuccessMsg && (
            <div className="space-y-4">
              {/* Counts */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3 text-xs">
                  <span className="px-2.5 py-1 bg-slate-100 text-slate-700 rounded-full font-semibold">
                    Total rows: {totalRows}
                  </span>
                  <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 rounded-full font-semibold">
                    Valid: {validCount}
                  </span>
                  {errorCount > 0 && (
                    <span className="px-2.5 py-1 bg-red-100 text-red-800 rounded-full font-semibold">
                      With errors: {errorCount}
                    </span>
                  )}
                </div>
                <span className="text-[11px] text-slate-500">
                  Showing first {previewRows.length} of {totalRows} rows
                </span>
              </div>

              {/* Column Mapping */}
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2">
                <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">Column Mapping</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                  {detectedHeaders.map((header) => (
                    <div key={header} className="flex items-center gap-2 bg-white p-2 rounded-lg border border-slate-200 text-xs">
                      <span className="font-medium text-slate-700 truncate flex-1" title={header}>
                        {header}
                      </span>
                      <select
                        value={mapping[header] || ''}
                        onChange={(e) => handleMappingChange(header, e.target.value)}
                        className="px-2 py-1 border border-slate-300 rounded text-xs text-slate-800 max-w-[160px]"
                      >
                        <option value="">-- Ignore --</option>
                        {targetFields.map((tf) => (
                          <option key={tf.key} value={tf.key}>
                            {tf.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>

              {/* Preview Table */}
              <div className="border border-slate-200 rounded-xl overflow-x-auto max-h-64">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="bg-slate-100 text-slate-700 sticky top-0">
                    <tr>
                      <th className="p-2 border-b border-slate-200 font-semibold w-12">#</th>
                      <th className="p-2 border-b border-slate-200 font-semibold w-28">Status</th>
                      {mappedFields.map((f) => (
                        <th key={f.key} className="p-2 border-b border-slate-200 font-semibold whitespace-nowrap">
                          {f.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {previewRows.map((row) => (
                      <tr
                        key={row.rowNumber}
                        className={row.valid ? 'bg-white hover:bg-slate-50' : 'bg-red-50/70'}
                      >
                        <td className="p-2 border-b border-slate-100 font-medium text-slate-500">
                          {row.rowNumber}
                        </td>
                        <td className="p-2 border-b border-slate-100">
                          {row.valid ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Valid
                            </span>
                          ) : (
                            <span className="text-red-700 font-medium" title={row.errors.join('; ')}>
                              {row.errors[0]}
                            </span>
                          )}
                        </td>
                        {mappedFields.map((f) => (
                          <td key={f.key} className="p-2 border-b border-slate-100 text-slate-800 max-w-[180px] truncate">
                            {row.values[f.key] || ''}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        {!importSuccessMsg && (
          <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 bg-white border border-slate-300 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmImport}
              disabled={validCount === 0 || isImporting || isLoadingPreview}
              className="px-5 py-2 bg-[#8B0A2B] hover:bg-[#6b0720] text-white rounded-lg text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2 transition-colors"
            >
              {isImporting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
              {isImporting ? 'Importing...' : `Import ${validCount} row${validCount === 1 ? '' : 's'}`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
