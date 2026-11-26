import React from 'react';
import { FileText, Loader2, RefreshCw } from 'lucide-react';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { Textarea } from '../ui/Textarea';
import { Department, CategoryItem } from '../../utils/types';
import {
  PL_CODE_PLACEHOLDER,
  PL_CODE_HELP_TEXT,
  PL_CODE_HELP_TEXT_OPTIONAL
} from '../../config/plCodeRule';

export interface TenderInfoSectionProps {
  tenderType: 'T' | 'Q' | null;
  onTenderTypeChange: (type: 'T' | 'Q') => void;
  tenderYear: string;
  onTenderYearChange: (year: string) => void;
  tenderSeq: string;
  onTenderSeqChange: (seq: string) => void;
  composedTenderNumber: string;
  seqLoading?: boolean;
  seqError?: string | null;
  duplicateError?: string | null;
  isCheckingDuplicate?: boolean;
  typeSelected?: boolean;
  onRetryNextNumber?: () => void;
  plCode: string;
  onPlCodeChange: (val: string) => void;
  isPlRequired?: boolean;
  relevantTo: string;
  onRelevantToChange: (val: string) => void;
  category: string;
  onCategoryChange: (val: string) => void;
  description: string;
  onDescriptionChange: (val: string) => void;
  departments: Department[];
  categories: CategoryItem[];
  errors?: Record<string, string>;
  disabled?: boolean;
  isEdit?: boolean;
}

export function TenderInfoSection({
  tenderType,
  onTenderTypeChange,
  tenderYear,
  onTenderYearChange,
  tenderSeq,
  onTenderSeqChange,
  composedTenderNumber,
  seqLoading = false,
  seqError = null,
  duplicateError = null,
  isCheckingDuplicate = false,
  typeSelected = true,
  onRetryNextNumber,
  plCode,
  onPlCodeChange,
  isPlRequired = false,
  relevantTo,
  onRelevantToChange,
  category,
  onCategoryChange,
  description,
  onDescriptionChange,
  departments,
  categories,
  errors = {},
  disabled = false,
  isEdit = false
}: TenderInfoSectionProps) {
  const activeDepartments = departments.filter((d) => !d.status || d.status.toLowerCase() === 'active');
  const activeCategories = categories.filter((c) => !c.status || c.status.toLowerCase() === 'active');

  return (
    <div id="section-tender-info" className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-6">
      {/* Header */}
      <div className="border-b border-slate-100 pb-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-[#FFF6E5] rounded-lg text-[#8B0A2B]">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-[16px] font-semibold text-slate-900 leading-snug">
              Section 1: Tender Information
            </h2>
            <p className="text-[11px] text-slate-500">
              Basic identification, department, category, and scope of work
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        {/* Tender Number – Segmented display */}
        <div className="space-y-1.5">
          <label className="block text-[13px] font-medium text-slate-700">
            Tender Number <span className="text-red-500">*</span>
          </label>

          <div className="flex flex-wrap items-center gap-2 p-3 bg-slate-50 rounded-lg border border-slate-200">
            {/* Segment 1: WPSII / */}
            <span className="font-bold text-slate-700 text-sm tracking-wide">
              WPSII /
            </span>

            {/* Segment 2: T or Q Toggle */}
            <div className="inline-flex rounded-md shadow-sm">
              <button
                type="button"
                disabled={disabled || isEdit}
                onClick={() => onTenderTypeChange('T')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-l-md border transition-colors ${
                  tenderType === 'T'
                    ? 'bg-[#8B0A2B] text-white border-[#8B0A2B]'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                } ${isEdit ? 'cursor-not-allowed opacity-75' : ''}`}
              >
                T (Tender)
              </button>
              <button
                type="button"
                disabled={disabled || isEdit}
                onClick={() => onTenderTypeChange('Q')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-r-md border border-l-0 transition-colors ${
                  tenderType === 'Q'
                    ? 'bg-[#8B0A2B] text-white border-[#8B0A2B]'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                } ${isEdit ? 'cursor-not-allowed opacity-75' : ''}`}
              >
                Q (Quotation)
              </button>
            </div>

            <span className="text-slate-400 font-bold">/</span>

            {/* Segment 3: Year Input */}
            <input
              type="text"
              maxLength={4}
              value={tenderYear}
              onChange={(e) => {
                const val = e.target.value.replace(/\D/g, '').slice(0, 4);
                onTenderYearChange(val);
              }}
              disabled={disabled || isEdit}
              placeholder="YYYY"
              className={`w-20 px-2.5 py-1.5 text-sm border rounded focus:ring-2 focus:ring-[#8B0A2B] focus:outline-none text-center font-medium ${
                isEdit
                  ? 'bg-slate-100 text-slate-500 border-slate-200 cursor-not-allowed'
                  : 'bg-white border-slate-300'
              }`}
            />

            <span className="text-slate-400 font-bold">/</span>

            {/* Segment 4: Sequence Number – editable text input with leading zeros preserved */}
            <div className="relative">
              <input
                type="text"
                inputMode="numeric"
                disabled={disabled || isEdit}
                value={seqLoading ? '' : tenderSeq}
                onChange={(e) => {
                  let cleanVal = e.target.value.replace(/\D/g, '');
                  if (cleanVal.length > 6) {
                    cleanVal = cleanVal.slice(0, 6);
                  }
                  onTenderSeqChange(cleanVal);
                }}
                placeholder={!typeSelected && !isEdit ? 'xxxx' : seqLoading ? '' : 'No.'}
                className={`w-24 px-2.5 py-1.5 text-sm border rounded text-center font-medium focus:ring-2 focus:ring-[#8B0A2B] focus:outline-none ${
                  isEdit
                    ? 'bg-slate-100 text-slate-500 border-slate-200 cursor-not-allowed'
                    : duplicateError
                    ? 'bg-red-50 border-red-400 text-red-900 focus:ring-red-400'
                    : seqError
                    ? 'bg-red-50 border-red-400 text-slate-800'
                    : 'bg-white border-slate-300 text-slate-800'
                }`}
              />
              {seqLoading && (
                <span className="absolute inset-0 flex items-center justify-center bg-white/70 rounded">
                  <Loader2 className="w-4 h-4 animate-spin text-[#8B0A2B]" />
                </span>
              )}
              {isCheckingDuplicate && !seqLoading && (
                <span className="absolute right-1.5 top-1/2 -translate-y-1/2">
                  <Loader2 className="w-3 h-3 animate-spin text-slate-400" />
                </span>
              )}
              <span className="text-[11px] text-slate-400 block mt-1">
                Leading zeros are allowed (e.g. 056 or 0056)
              </span>
            </div>

            {!isEdit && seqError && onRetryNextNumber && (
              <button
                type="button"
                onClick={onRetryNextNumber}
                className="flex items-center gap-1 text-[11px] text-red-600 hover:text-red-800 font-medium"
                title={seqError}
              >
                <RefreshCw className="w-3 h-3" />
                Retry
              </button>
            )}

            <div className="ml-auto text-xs text-slate-500 font-mono bg-white px-2.5 py-1 rounded border border-slate-200">
              Formatted: <span className="font-bold text-slate-800">{composedTenderNumber}</span>
            </div>
          </div>

          {/* Validation & duplicate errors */}
          {duplicateError && (
            <p className="text-xs text-red-600 font-medium flex items-center gap-1">
              <span>✕</span> {duplicateError}
            </p>
          )}
          {seqError && !duplicateError && (
            <p className="text-xs text-amber-600 font-medium">{seqError}</p>
          )}
          {(errors.tenderType || errors.tenderSeq || errors.tenderYear) && !seqError && !duplicateError && (
            <p className="text-xs text-red-600 font-medium">
              {errors.tenderType || errors.tenderSeq || errors.tenderYear}
            </p>
          )}
        </div>

        {/* Form Fields Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* PL Code */}
          <div>
            <Input
              label={
                <span>
                  PL Code {isPlRequired && <span className="text-red-500">*</span>}
                </span>
              }
              name="plCode"
              value={plCode}
              onChange={(e) => onPlCodeChange(e.target.value.toUpperCase())}
              placeholder={PL_CODE_PLACEHOLDER}
              maxLength={5}
              disabled={disabled}
              error={errors.plCode}
            />
            <p className="text-[11px] text-slate-500 mt-1">
              {isPlRequired ? PL_CODE_HELP_TEXT : PL_CODE_HELP_TEXT_OPTIONAL}
            </p>
          </div>

          {/* Relevant to (Unit) */}
          <Select
            label="Relevant to (Unit)"
            name="relevantTo"
            value={relevantTo}
            onChange={(e) => onRelevantToChange(e.target.value)}
            disabled={disabled}
            required
            error={errors.relevantTo}
            options={[
              { value: '', label: 'Select Unit' },
              ...activeDepartments.map((dept) => ({
                value: dept.name,
                label: dept.name
              }))
            ]}
          />

          {/* Category */}
          <div className="md:col-span-2">
            <Select
              label="Category"
              name="category"
              value={category}
              onChange={(e) => onCategoryChange(e.target.value)}
              disabled={disabled}
              required
              error={errors.category}
              options={[
                { value: '', label: 'Select Category' },
                ...activeCategories.map((cat) => ({
                  value: cat.name,
                  label: cat.name
                }))
              ]}
            />
          </div>

          {/* Description */}
          <div className="md:col-span-2">
            <Textarea
              label="Description of Tender"
              name="description"
              value={description}
              onChange={(e) => onDescriptionChange(e.target.value)}
              disabled={disabled}
              required
              error={errors.description}
              placeholder="Detailed description of works, goods, or services required..."
              rows={3}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
