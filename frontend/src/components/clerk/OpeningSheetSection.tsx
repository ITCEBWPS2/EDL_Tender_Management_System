import { FileSpreadsheet, Sparkles, Upload, AlertTriangle } from 'lucide-react';
import { Select } from '../ui/Select';
import {
  getRegistryEntry,
  getSection2DropdownEntries,
  hasOpeningSheetTemplate,
  normalizeRegistryKey,
  resolveCategoryNameToSheetKey,
} from '../../config/openingSheetRegistry';

export interface OpeningSheetCategoryOption {
  id?: string;
  _id?: string;
  name: string;
}

export interface OpeningSheetSectionProps {
  tenderId?: string;
  categories?: OpeningSheetCategoryOption[];
  openingSheetCategoryId?: string;
  onOpeningSheetCategoryChange?: (value: string) => void;
  openingSheetType: string;
  onOpeningSheetTypeChange?: (val: string) => void;
  openingSheetTypeSource?: 'auto' | 'manual' | '';
  selectedSection1CategoryName?: string;
  onResetToAuto?: () => void;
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
  categories = [],
  openingSheetCategoryId = '',
  onOpeningSheetCategoryChange,
  openingSheetType,
  onOpeningSheetTypeChange,
  openingSheetTypeSource = '',
  selectedSection1CategoryName = '',
  onResetToAuto,
  disabled = false,
  canOpen = true,
  openDisabledReason,
  isOpening = false,
  error,
  onOpenSheet,
  onImportSheet,
}: OpeningSheetSectionProps) {
  // Resolve the currently selected canonical key from openingSheetType first, or fallback to openingSheetCategoryId
  const normalizedTypeKey = normalizeRegistryKey(openingSheetType);
  let selectedKey = normalizedTypeKey;
  let unmappedCategoryName = '';

  if (!selectedKey && openingSheetCategoryId) {
    const matchedCat = categories.find(
      (c) => String(c.id || c._id || '') === openingSheetCategoryId
    );
    if (matchedCat) {
      const catKey = resolveCategoryNameToSheetKey(matchedCat.name);
      if (catKey) {
        selectedKey = catKey;
      } else {
        selectedKey = openingSheetCategoryId;
        unmappedCategoryName = matchedCat.name;
      }
    } else {
      selectedKey = normalizeRegistryKey(openingSheetCategoryId);
    }
  }

  const matchedEntry = getRegistryEntry(selectedKey);
  const hasValidTemplate = hasOpeningSheetTemplate(selectedKey);
  const isUnmappedChoice = Boolean(
    (matchedEntry && !matchedEntry.hasTemplate) || unmappedCategoryName
  );
  const isUnknownStored = Boolean(
    selectedKey && !matchedEntry && !unmappedCategoryName
  );

  const dropdownEntries = getSection2DropdownEntries(selectedKey);
  const selectOptions = [
    { value: '', label: 'Select Opening Sheet Type' },
    ...dropdownEntries.map((entry) => ({
      value: entry.key,
      label: entry.label,
    })),
    ...(unmappedCategoryName && selectedKey
      ? [{ value: selectedKey, label: unmappedCategoryName }]
      : []),
    ...(isUnknownStored
      ? [{ value: selectedKey, label: `Unknown (${selectedKey})` }]
      : []),
  ];

  const unmappedLabel =
    matchedEntry?.label || unmappedCategoryName || selectedKey;
  const displayName =
    matchedEntry?.label || unmappedCategoryName || selectedSection1CategoryName || '';

  const isActionDisabled = disabled || !canOpen || !hasValidTemplate || isOpening;
  const actionTooltip = isUnmappedChoice
    ? `No opening sheet template for '${unmappedLabel}'. Choose a type that has a sheet template.`
    : !hasValidTemplate
    ? openDisabledReason || 'Select a category / opening sheet type first'
    : !canOpen
    ? openDisabledReason || 'Enter tender number and description first'
    : isOpening
    ? 'Opening sheet editor...'
    : 'Open Opening Sheet Editor';
  const importTooltip = isUnmappedChoice
    ? `No opening sheet template for '${unmappedLabel}'. Choose a type that has a sheet template.`
    : !hasValidTemplate
    ? 'Select a category / opening sheet type first'
    : !canOpen
    ? openDisabledReason || 'Enter tender number and description first'
    : isOpening
    ? 'Opening sheet editor...'
    : 'Import bidders from Excel / CSV';

  const handleSelectChange = (val: string) => {
    if (onOpeningSheetTypeChange) {
      onOpeningSheetTypeChange(val);
    } else {
      onOpeningSheetCategoryChange?.(val);
    }
  };

  return (
    <div id="section-opening-sheet" className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 md:p-8 space-y-6">
      {/* Section Header */}
      <div className="border-b border-slate-100 pb-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-emerald-50 rounded-lg text-emerald-800">
            <FileSpreadsheet className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-[16px] font-bold text-slate-900 leading-snug">
              Section 2: Opening Sheet
            </h2>
            <p className="text-[11px] text-slate-500">
              Select opening sheet type and open the official sheet editor
            </p>
          </div>
        </div>
      </div>

      <div>
        <div className="flex flex-col sm:flex-row sm:items-end gap-3 max-w-2xl">
          <div className="flex-1 min-w-0">
            <Select
              label="Opening Sheet Type"
              name="openingSheetType"
              aria-label="Opening Sheet Type"
              value={selectedKey}
              onChange={(e) => handleSelectChange(e.target.value)}
              disabled={disabled}
              required
              error={error}
              options={selectOptions}
            />
          </div>

          <div className="flex-shrink-0 flex items-center gap-2">
            <div title={actionTooltip} className="inline-block">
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

        {/* Unknown stored value warning */}
        {isUnknownStored && (
          <p className="text-[11px] text-amber-700 font-medium flex items-center gap-1 mt-2">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            Unknown ({selectedKey}) — Choose a type that has a sheet template.
          </p>
        )}

        {/* Unmapped type (e.g. Other) */}
        {!isUnknownStored && isUnmappedChoice && (
          <p className="text-[11px] text-amber-700 font-medium flex items-center gap-1 mt-2">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            No opening sheet template for &apos;{unmappedLabel}&apos;. Choose a type that has a sheet template.
          </p>
        )}

        {/* Auto-selected hint */}
        {!isUnknownStored && !isUnmappedChoice && openingSheetTypeSource === 'auto' && displayName && hasValidTemplate && (
          <p className="text-[11px] text-emerald-700 font-medium flex items-center gap-1 mt-2">
            <Sparkles className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            Auto-selected from category: {displayName}
          </p>
        )}

        {/* Manual selection badge + Reset to auto link */}
        {!isUnknownStored && !isUnmappedChoice && openingSheetTypeSource === 'manual' && selectedKey && (
          <div className="text-[11px] text-slate-600 font-medium flex items-center gap-2 mt-2">
            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 font-semibold">
              Manual
            </span>
            {onResetToAuto && selectedSection1CategoryName && (
              <button
                type="button"
                onClick={onResetToAuto}
                className="text-[#8B0A2B] hover:underline font-semibold cursor-pointer"
              >
                Reset to auto
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
