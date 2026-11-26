import React from 'react';
import { FileSpreadsheet, Sparkles, Lock, Download, Trash2, FileText, CheckCircle2 } from 'lucide-react';
import { Select } from '../ui/Select';
import { OPENING_SHEET_OPTIONS, getOpeningSheetLabel } from '../../config/categoryOpeningSheetMap';
import { SheetBidder } from '../../types/openingSheetEmbedded';
import { EmbeddedSheetForm } from './sheets/EmbeddedSheetForm';
import { RecordDocument } from '../../utils/types';
import { formatFileSize } from '../../config/upload';

export interface OpeningSheetPanelProps {
  tenderId?: string;
  type: string;
  onTypeChange: (val: string) => void;
  lockType?: boolean;
  bidders: SheetBidder[];
  onBiddersChange: (bidders: SheetBidder[]) => void;
  disabled?: boolean;
  error?: string;
  isOverridden?: boolean;
  suggestedSheetType?: string | null;
  onApplySuggested?: () => void;
  isAutoSelected?: boolean;
  showSectionTitle?: boolean;
  onExport?: (format: 'pdf' | 'docx' | 'xlsx') => void;
  isExporting?: boolean;
  savedDocuments?: RecordDocument[];
  onDownloadSavedDoc?: (doc: RecordDocument) => void;
  onDeleteSavedDoc?: (doc: RecordDocument) => void;
  canDeleteDoc?: boolean;
}

export function OpeningSheetPanel({
  tenderId,
  type,
  onTypeChange,
  lockType = false,
  bidders,
  onBiddersChange,
  disabled = false,
  error,
  isOverridden = false,
  suggestedSheetType,
  onApplySuggested,
  isAutoSelected = false,
  showSectionTitle = true,
  onExport,
  isExporting = false,
  savedDocuments = [],
  onDownloadSavedDoc,
  onDeleteSavedDoc,
  canDeleteDoc = true
}: OpeningSheetPanelProps) {
  const suggestedLabel = getOpeningSheetLabel(suggestedSheetType);
  const currentLabel = getOpeningSheetLabel(type) || 'Opening Sheet';

  const handleTypeSelect = (newType: string) => {
    if (lockType || newType === type) return;
    if (bidders.length > 0 && bidders.some(b => b.name?.trim() || b.address?.trim())) {
      const confirmSwitch = window.confirm(
        'Changing the opening sheet type will clear the data entered below. Continue?'
      );
      if (!confirmSwitch) return;
    }
    onTypeChange(newType);
  };

  return (
    <div id="section-opening-sheet" className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-6">
      {/* Header */}
      {showSectionTitle && (
        <div className="border-b border-slate-100 pb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-emerald-50 rounded-lg text-emerald-800">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-[16px] font-semibold text-slate-900 leading-snug">
                Section 2: Opening Sheet
              </h2>
              <p className="text-[11px] text-slate-500">
                Opening sheet type used for this tender
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Opening Sheet Type Select */}
        <div className="space-y-1">
          {lockType ? (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                <span>Opening Sheet Type</span>
                <Lock className="w-3.5 h-3.5 text-slate-400" />
              </label>
              <div className="px-3 py-2 bg-slate-100 border border-slate-200 rounded-lg text-sm font-semibold text-slate-800 flex items-center justify-between">
                <span>{currentLabel}</span>
                <span className="text-[11px] font-normal text-slate-500">Locked for this route</span>
              </div>
            </div>
          ) : (
            <>
              <Select
                label="Opening Sheet Type"
                name="openingSheetType"
                value={type}
                onChange={(e) => handleTypeSelect(e.target.value)}
                disabled={disabled}
                required
                error={error}
                options={[
                  { value: '', label: 'Select Opening Sheet Type' },
                  ...OPENING_SHEET_OPTIONS.map((opt) => ({
                    value: opt.key,
                    label: opt.label
                  }))
                ]}
              />

              {/* Auto-selected badge / text */}
              {isAutoSelected && !isOverridden && type && (
                <p className="text-[11px] text-emerald-700 font-medium flex items-center gap-1 mt-1">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                  Auto-selected based on category
                </p>
              )}

              {/* Suggested override hint */}
              {isOverridden && suggestedSheetType && suggestedSheetType !== type && (
                <div className="p-2.5 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-900 flex items-center justify-between mt-2">
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span>
                      Suggested for this category: <strong className="font-semibold">{suggestedLabel}</strong>
                    </span>
                  </span>
                  {onApplySuggested && (
                    <button
                      type="button"
                      onClick={onApplySuggested}
                      className="font-bold text-[#8B0A2B] hover:underline ml-2 text-xs shrink-0"
                    >
                      Use suggestion
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Embedded Sheet Bidder Editor */}
      {type ? (
        <div className="space-y-4">
          <EmbeddedSheetForm
            sheetType={type}
            bidders={bidders}
            onBiddersChange={onBiddersChange}
            disabled={disabled}
            onExport={onExport}
            isExporting={isExporting}
          />

          {/* Saved Documents Section */}
          {savedDocuments.length > 0 && (
            <div className="pt-4 border-t border-slate-100 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-slate-500" />
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Saved Documents ({savedDocuments.length})
                  </h4>
                </div>
                <span className="text-[11px] text-slate-400">
                  Versioned opening sheets attached to tender
                </span>
              </div>

              <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-slate-50/50 overflow-hidden text-xs">
                {savedDocuments.map((doc) => {
                  const docId = doc._id || doc.id || '';
                  const uploadedDate = doc.uploaded_at
                    ? new Date(doc.uploaded_at).toLocaleString('en-GB', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })
                    : 'Recent';

                  return (
                    <div
                      key={docId}
                      className="p-3 flex items-center justify-between gap-3 hover:bg-white transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-7 h-7 rounded bg-red-100 text-red-700 flex items-center justify-center font-bold text-[10px] shrink-0">
                          PDF
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-800 truncate" title={doc.file_name}>
                            {doc.file_name}
                          </p>
                          <p className="text-[11px] text-slate-400 flex items-center gap-2 mt-0.5">
                            <span>{formatFileSize(doc.file_size)}</span>
                            <span>•</span>
                            <span>Exported: {uploadedDate}</span>
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {onDownloadSavedDoc && (
                          <button
                            type="button"
                            onClick={() => onDownloadSavedDoc(doc)}
                            className="p-1.5 text-slate-600 hover:text-blue-700 hover:bg-blue-50 rounded transition"
                            title="Download document"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {onDeleteSavedDoc && canDeleteDoc && (
                          <button
                            type="button"
                            onClick={() => onDeleteSavedDoc(doc)}
                            className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded transition"
                            title="Delete document"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-500 italic text-center">
          Please select an Opening Sheet Type to enter bidders and schedule details.
        </div>
      )}
    </div>
  );
}
