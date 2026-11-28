import React from 'react';
import { FileSpreadsheet, Sparkles, Upload } from 'lucide-react';
import { Select } from '../ui/Select';
import { OPENING_SHEET_OPTIONS, getOpeningSheetLabel } from '../../config/categoryOpeningSheetMap';

export interface OpeningSheetSectionProps {
  tenderId?: string;
  openingSheetType: string;
  onOpeningSheetTypeChange: (val: string) => void;
  disabled?: boolean;
  canOpen?: boolean;
  openDisabledReason?: string;
  isOpening?: boolean;
  error?: string;
  isOverridden?: boolean;
  suggestedSheetType?: string | null;
  onApplySuggested?: () => void;
  isAutoSelected?: boolean;
  onOpenSheet?: () => void;
  onImportSheet?: () => void;
  // Kept for backward compatibility with existing callers
  bidders?: any[];
  onBiddersChange?: (bidders: any[]) => void;
  openingSheetData?: any;
  onOpeningSheetDataChange?: (data: any) => void;
  onExport?: (format: 'pdf' | 'docx') => void;
  isExporting?: boolean;
  savedDocuments?: any[];
  onDownloadSavedDoc?: (doc: any) => void;
  onDeleteSavedDoc?: (doc: any) => void;
  canDeleteDoc?: boolean;
}

export function OpeningSheetSection({
  openingSheetType,
  onOpeningSheetTypeChange,
  disabled = false,
  canOpen = true,
  openDisabledReason,
  isOpening = false,
  error,
  isOverridden = false,
  suggestedSheetType,
  onApplySuggested,
  isAutoSelected = false,
  onOpenSheet,
  onImportSheet
}: OpeningSheetSectionProps) {
  const suggestedLabel = getOpeningSheetLabel(suggestedSheetType);

  const isActionDisabled = disabled || !openingSheetType || isOpening;
  const actionTooltip = !openingSheetType
    ? 'Select a category / opening sheet type first'
    : isOpening
    ? 'Opening sheet editor...'
    : 'Open Opening Sheet Editor';
  const importTooltip = !openingSheetType
    ? 'Select a category / opening sheet type first'
    : isOpening
    ? 'Opening sheet editor...'
    : 'Import bidders from Excel / CSV';

  return (
    <div id="section-opening-sheet" className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 md:p-8 space-y-6">
      {/* Section Header */}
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
              Select opening sheet type and open the official sheet editor
            </p>
          </div>
        </div>
      </div>

      {/* Sketch Layout: Row with Opening Sheet Type dropdown and [ Open ] button */}
      <div>
        <div className="flex flex-col sm:flex-row sm:items-end gap-3 max-w-2xl">
          <div className="flex-1 min-w-0">
            <Select
              label="Opening Sheet Type"
              name="openingSheetType"
              value={openingSheetType}
              onChange={(e) => onOpeningSheetTypeChange(e.target.value)}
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
          </div>

          <div className="flex-shrink-0 flex items-center gap-2">
            <div title={actionTooltip || 'Open Opening Sheet Editor'} className="inline-block">
              <button
                type="button"
                onClick={onOpenSheet}
                disabled={isActionDisabled}
                className="w-full sm:w-auto h-[42px] px-6 py-2.5 rounded-lg text-sm font-semibold tracking-wide text-white bg-[#8B0A2B] hover:bg-[#6b0720] active:bg-[#520518] disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-[#8B0A2B] shadow-sm hover:shadow transition-all duration-150 flex items-center justify-center gap-2 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-[#8B0A2B]/40"
              >
                {isOpening ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Opening...
                  </>
                ) : (
                  'Open'
                )}
              </button>
            </div>

            {onImportSheet && (
              <div title={importTooltip} className="inline-block">
                <button
                  type="button"
                  onClick={onImportSheet}
                  disabled={isActionDisabled}
                  className="w-full sm:w-auto h-[42px] px-5 py-2.5 rounded-lg text-sm font-semibold tracking-wide text-[#8B0A2B] bg-white border border-[#8B0A2B] hover:bg-[#8B0A2B]/5 active:bg-[#8B0A2B]/10 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm transition-all duration-150 flex items-center justify-center gap-2 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-[#8B0A2B]/40"
                >
                  <Upload className="w-4 h-4" />
                  Import
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Auto-selected badge / text */}
        {isAutoSelected && !isOverridden && openingSheetType && (
          <p className="text-[11px] text-emerald-700 font-medium flex items-center gap-1 mt-2">
            <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
            Auto-selected based on category
          </p>
        )}

        {/* Suggested override hint */}
        {isOverridden && suggestedSheetType && suggestedSheetType !== openingSheetType && (
          <div className="p-2.5 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-900 flex items-center justify-between mt-3 max-w-2xl">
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
                className="font-bold text-[#8B0A2B] hover:underline ml-2 text-xs shrink-0 cursor-pointer"
              >
                Use suggestion
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
