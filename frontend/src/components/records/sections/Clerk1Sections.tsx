import { useState } from 'react';
import { FileText, Calendar, Gavel, Loader2, RefreshCw, AlertCircle, Plus, Shield } from 'lucide-react';
import { Input } from '../../ui/Input';
import { Select } from '../../ui/Select';
import { Textarea } from '../../ui/Textarea';
import { DatePicker } from '../../ui/DatePicker';
import { BankSelect } from '../../clerk/BankSelect';
import { AddCommitteeModal } from '../../ui/AddCommitteeModal';
import { Department, CategoryItem, BidOpeningCommittee } from '../../../utils/types';
import { BecEmailLogCard } from '../BecEmailLogCard';
import { BidTimeSchedule } from '../../clerk/BidTimeSchedule';
import { TimeScheduleRow, createDefaultTimeSchedule } from '../../../config/timeScheduleConfig';
import {
  isPlCodeRequired,
  PL_CODE_PLACEHOLDER,
  PL_CODE_HELP_TEXT,
  PL_CODE_HELP_TEXT_OPTIONAL
} from '../../../config/plCodeRule';

export interface Clerk1SectionsProps {
  readOnly?: boolean;
  isEdit?: boolean;
  // Field values
  tenderType: 'T' | 'Q' | null;
  onTenderTypeChange?: (type: 'T' | 'Q') => void;
  tenderYear: string;
  onTenderYearChange?: (year: string) => void;
  tenderSeq: string;
  onTenderSeqChange?: (seq: string) => void;
  composedTenderNumber: string;
  seqLoading?: boolean;
  seqError?: string | null;
  duplicateError?: string | null;
  isCheckingDuplicate?: boolean;
  typeSelected?: boolean;
  onRetryNextNumber?: () => void;

  plCode: string;
  onPlCodeChange?: (val: string) => void;
  relevantTo: string;
  onRelevantToChange?: (val: string) => void;
  category: string;
  onCategoryChange?: (val: string) => void;
  description: string;
  onDescriptionChange?: (val: string) => void;

  // Dates
  bidStartDate: string;
  onBidStartDateChange?: (val: string) => void;
  bidClosingDate?: string;
  onBidClosingDateChange?: (val: string) => void;
  bidOpenDate: string;
  onBidOpenDateChange?: (val: string) => void;
  fileSentToTecDate: string;
  onFileSentToTecDateChange?: (val: string) => void;

  // Bid Time Schedule
  timeSchedule?: TimeScheduleRow[];
  onTimeScheduleChange?: (rows: TimeScheduleRow[]) => void;
  bidValidityFrom?: string;
  onBidValidityFromChange?: (val: string) => void;
  bidValidityTo?: string;
  onBidValidityToChange?: (val: string) => void;
  bidSecurityValidityFrom?: string;
  onBidSecurityValidityFromChange?: (val: string) => void;
  bidSecurityValidityTo?: string;
  onBidSecurityValidityToChange?: (val: string) => void;

  // Role or hidden field customization
  userRole?: string;
  hiddenFields?: string[];

  // BEC Committee
  committeeNumber: string;
  onCommitteeNumberChange?: (committeeNum: string) => void;
  tecChairman: string;
  tecMember1: string;
  tecMember2: string;
  tecMember3: string;

  // Options
  departments: Department[];
  categories: CategoryItem[];
  committees: BidOpeningCommittee[];
  onCommitteeAdded?: (newCommittee: BidOpeningCommittee) => void;

  // Optional tender ID for BEC Emails card
  recordId?: string;

  // Validation errors
  errors?: Record<string, string>;

  // Optional custom section titles/numbers
  sectionTitles?: {
    tenderInfo?: string;
    importantDates?: string;
    becCommittee?: string;
    bidBond?: string;
  };

  // Bid Bond (Section 4)
  bidBondNumber?: string;
  onBidBondNumberChange?: (val: string) => void;
  bidBondBank?: string;
  onBidBondBankChange?: (val: string) => void;
  bidBondBranch?: string;
  onBidBondBranchChange?: (val: string) => void;
  bidValidityDate?: string;
  onBidValidityDateChange?: (val: string) => void;
}

export function Clerk1Sections({
  readOnly = false,
  isEdit = false,
  sectionTitles,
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
  relevantTo,
  onRelevantToChange,
  category,
  onCategoryChange,
  description,
  onDescriptionChange,
  bidStartDate,
  onBidStartDateChange,
  bidClosingDate,
  onBidClosingDateChange,
  bidOpenDate,
  onBidOpenDateChange,
  fileSentToTecDate,
  onFileSentToTecDateChange,
  timeSchedule,
  onTimeScheduleChange,
  bidValidityFrom = '',
  onBidValidityFromChange,
  bidValidityTo = '',
  onBidValidityToChange,
  bidSecurityValidityFrom = '',
  onBidSecurityValidityFromChange,
  bidSecurityValidityTo = '',
  onBidSecurityValidityToChange,
  committeeNumber,
  onCommitteeNumberChange,
  tecChairman,
  tecMember1,
  tecMember2,
  tecMember3,
  departments,
  categories: categoryList,
  committees,
  onCommitteeAdded,
  recordId,
  errors = {},
  userRole = '',
  hiddenFields = [],
  bidBondNumber = '',
  onBidBondNumberChange,
  bidBondBank = '',
  onBidBondBankChange,
  bidBondBranch = '',
  onBidBondBranchChange,
  bidValidityDate = '',
  onBidValidityDateChange
}: Clerk1SectionsProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const activeDepartments = departments.filter((d) => !d.status || d.status.toLowerCase() === 'active');
  const activeCategories = categoryList.filter((c) => !c.status || c.status.toLowerCase() === 'active');
  const activeCommittees = committees.filter((c) => !c.status || c.status.toLowerCase() === 'active');

  const normalizedRole = userRole.toLowerCase().replace(/[\s_-]+/g, '');
  const isClerk1 = normalizedRole === 'clerk1';
  const shouldHideBidClosingDate = hiddenFields.includes('bidClosingDate') || isClerk1;

  const disableTenderIdInputs = readOnly || isEdit;

  return (
    <div className="space-y-6">
      {/* Section 1: Tender Information */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 md:p-8 space-y-6">
        <div className="border-b border-slate-100 pb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-[#FFF6E5] rounded-lg text-[#8B0A2B]">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                {sectionTitles?.tenderInfo || 'Section 1: Tender Information'}
              </h2>
              <p className="text-xs text-slate-500">Core tender classification and identifying metadata</p>
            </div>
          </div>
          {readOnly && (
            <span className="px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider rounded bg-slate-100 text-slate-600 border border-slate-200">
              Read-Only
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Tender Number Structured Input */}
          <div className="space-y-1.5 md:col-span-2">
            <label className="block text-sm font-medium text-slate-700">
              Tender Number {!readOnly && <span className="text-red-500">*</span>}
            </label>

            <div className="flex flex-wrap items-center gap-2 p-2 bg-slate-50 border border-slate-300 rounded-lg">
              {/* Prefix */}
              <span className="font-semibold text-slate-700 px-2 py-1 text-sm bg-white rounded border border-slate-200">
                WPSII /
              </span>

              {/* Type Toggle: T (Tender) vs Q (Quotation) */}
              <div className="inline-flex rounded-md shadow-sm" role="group">
                <button
                  type="button"
                  disabled={disableTenderIdInputs}
                  onClick={() => onTenderTypeChange && onTenderTypeChange('T')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-l-md border transition-colors ${tenderType === 'T'
                    ? 'bg-[#8B0A2B] text-white border-[#8B0A2B]'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    } ${disableTenderIdInputs ? 'cursor-not-allowed opacity-75' : ''}`}
                >
                  T (Tender)
                </button>
                <button
                  type="button"
                  disabled={disableTenderIdInputs}
                  onClick={() => onTenderTypeChange && onTenderTypeChange('Q')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-r-md border border-l-0 transition-colors ${tenderType === 'Q'
                    ? 'bg-[#8B0A2B] text-white border-[#8B0A2B]'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    } ${disableTenderIdInputs ? 'cursor-not-allowed opacity-75' : ''}`}
                >
                  Q (Quotation)
                </button>
              </div>

              <span className="text-slate-400 font-bold">/</span>

              {/* Year Input */}
              <input
                type="text"
                maxLength={4}
                value={tenderYear}
                onChange={(e) => {
                  const val = e.target.value.replace(/\D/g, '').slice(0, 4);
                  if (onTenderYearChange) onTenderYearChange(val);
                }}
                disabled={disableTenderIdInputs}
                placeholder="YYYY"
                className={`w-20 px-2.5 py-1.5 text-sm border rounded focus:ring-2 focus:ring-[#8B0A2B] focus:outline-none text-center font-medium ${disableTenderIdInputs
                  ? 'bg-slate-100 text-slate-500 border-slate-200 cursor-not-allowed'
                  : 'bg-white border-slate-300'
                  }`}
              />

              <span className="text-slate-400 font-bold">/</span>

              {/* Sequence Number */}
              <div className="relative">
                <input
                  type="text"
                  inputMode="numeric"
                  disabled={disableTenderIdInputs}
                  value={seqLoading ? '' : tenderSeq}
                  onChange={(e) => {
                    let cleanVal = e.target.value.replace(/\D/g, '');
                    if (cleanVal.length > 6) {
                      cleanVal = cleanVal.slice(0, 6);
                    }
                    if (onTenderSeqChange) onTenderSeqChange(cleanVal);
                  }}
                  placeholder={!typeSelected && !isEdit ? 'xxxx' : seqLoading ? '' : 'No.'}
                  className={`w-24 px-2.5 py-1.5 text-sm border rounded text-center font-medium focus:ring-2 focus:ring-[#8B0A2B] focus:outline-none ${disableTenderIdInputs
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
              </div>

              {!disableTenderIdInputs && seqError && onRetryNextNumber && (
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

            {duplicateError && !disableTenderIdInputs && (
              <p className="text-xs text-red-600 mt-1 flex items-center gap-1 font-medium">
                <AlertCircle className="w-3.5 h-3.5 text-red-600" />
                {duplicateError}
              </p>
            )}

            {seqError && !disableTenderIdInputs && !duplicateError && (
              <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
                <AlertCircle className="w-3 h-3" />
                {seqError}
              </p>
            )}

            {(errors.tenderType || errors.tenderSeq || errors.tenderYear) && !seqError && !duplicateError && (
              <p className="text-xs text-red-500 mt-1">
                {errors.tenderType || errors.tenderSeq || errors.tenderYear}
              </p>
            )}
          </div>

          {/* PL Code */}
          <div>
            <Input
              label={readOnly ? 'PL Code' : isPlCodeRequired(category) ? 'PL Code *' : 'PL Code (optional)'}
              name="plCode"
              value={plCode}
              onChange={(e) => {
                let raw = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
                if (raw.length > 0) {
                  const firstChar = raw.charAt(0);
                  if (/[A-Z]/.test(firstChar)) {
                    const rest = raw.slice(1).replace(/\D/g, '').slice(0, 4);
                    raw = firstChar + rest;
                  } else {
                    raw = raw.replace(/\D/g, '').slice(0, 4);
                  }
                }
                const upper = raw.slice(0, 5);
                if (onPlCodeChange) onPlCodeChange(upper);
              }}
              disabled={readOnly}
              error={errors.plCode}
              placeholder={PL_CODE_PLACEHOLDER}
              maxLength={5}
            />
            {!readOnly && (
              <p className="text-xs text-slate-400 mt-1">
                {isPlCodeRequired(category) ? PL_CODE_HELP_TEXT : PL_CODE_HELP_TEXT_OPTIONAL}
              </p>
            )}
          </div>

          {/* Relevant to (Unit) */}
          <div>
            <Select
              label={`Relevant to (Unit) ${!readOnly ? '*' : ''}`}
              name="relevantTo"
              value={relevantTo}
              onChange={(e) => onRelevantToChange && onRelevantToChange(e.target.value)}
              disabled={readOnly}
              error={errors.relevantTo}
              options={[
                { value: '', label: 'Select Unit...' },
                ...activeDepartments.map((d) => ({
                  value: d.name,
                  label: `${d.code ? `[${d.code}] ` : ''}${d.name}`
                }))
              ]}
            />
          </div>

          {/* Category */}
          <div>
            <Select
              label={`Category ${!readOnly ? '*' : ''}`}
              name="category"
              value={category}
              onChange={(e) => onCategoryChange && onCategoryChange(e.target.value)}
              disabled={readOnly}
              error={errors.category}
              options={[
                { value: '', label: 'Select Category...' },
                ...activeCategories.map((c) => ({ value: c.name, label: c.name }))
              ]}
            />
          </div>

          {/* Description */}
          <div className="md:col-span-2">
            <Textarea
              label={`Description ${!readOnly ? '*' : ''}`}
              name="description"
              rows={3}
              value={description}
              onChange={(e) => onDescriptionChange && onDescriptionChange(e.target.value)}
              disabled={readOnly}
              error={errors.description}
              placeholder="Enter a detailed description of the tender procurement..."
            />
          </div>
        </div>
      </div>

      {/* Section 2: Important Dates */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 md:p-8 space-y-6">
        <div className="border-b border-slate-100 pb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-blue-50 rounded-lg text-blue-600">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                {sectionTitles?.importantDates || 'Section 2: Important Dates'}
              </h2>
              <p className="text-xs text-slate-500">Track key milestones and scheduled bidding stages</p>
            </div>
          </div>
          {readOnly && (
            <span className="px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider rounded bg-slate-100 text-slate-600 border border-slate-200">
              Read-Only
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <DatePicker
            label="Bid Start Date"
            name="bidStartDate"
            value={bidStartDate}
            onChange={(e) => onBidStartDateChange && onBidStartDateChange(e.target.value)}
            disabled={readOnly}
            error={errors.bidStartDate}
          />

          {!shouldHideBidClosingDate && (
            <DatePicker
              label="Bid Closing Date"
              name="bidClosingDate"
              value={bidClosingDate || ''}
              onChange={(e) => onBidClosingDateChange && onBidClosingDateChange(e.target.value)}
              disabled={readOnly}
              error={errors.bidClosingDate}
            />
          )}

          <DatePicker
            label="Tender Open Date"
            name="bidOpenDate"
            value={bidOpenDate}
            onChange={(e) => onBidOpenDateChange && onBidOpenDateChange(e.target.value)}
            disabled={readOnly}
            error={errors.bidOpenDate}
          />

          <DatePicker
            label="File Sent to BEC on"
            name="fileSentToTecDate"
            value={fileSentToTecDate}
            onChange={(e) => onFileSentToTecDateChange && onFileSentToTecDateChange(e.target.value)}
            disabled={readOnly}
            error={errors.fileSentToTecDate}
          />
        </div>

        <BidTimeSchedule
          tenderId={recordId}
          tenderNumber={composedTenderNumber}
          description={description}
          rows={timeSchedule && timeSchedule.length > 0 ? timeSchedule : createDefaultTimeSchedule()}
          onChange={(nextRows) => onTimeScheduleChange && onTimeScheduleChange(nextRows)}
          bidValidityFrom={bidValidityFrom}
          onBidValidityFromChange={(v) => onBidValidityFromChange && onBidValidityFromChange(v)}
          bidValidityTo={bidValidityTo}
          onBidValidityToChange={(v) => onBidValidityToChange && onBidValidityToChange(v)}
          bidSecurityValidityFrom={bidSecurityValidityFrom}
          onBidSecurityValidityFromChange={(v) => onBidSecurityValidityFromChange && onBidSecurityValidityFromChange(v)}
          bidSecurityValidityTo={bidSecurityValidityTo}
          onBidSecurityValidityToChange={(v) => onBidSecurityValidityToChange && onBidSecurityValidityToChange(v)}
          bidStartDate={bidStartDate}
          bidOpenDate={bidOpenDate}
          fileSentToTecDate={fileSentToTecDate}
          readOnly={readOnly}
          defaultExpanded={false}
        />
      </div>

      {/* Section 3: BEC Committee */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 md:p-8 space-y-6">
        <div className="border-b border-slate-100 pb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-emerald-50 rounded-lg text-emerald-600">
              <Gavel className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                {sectionTitles?.becCommittee || 'Section 3: BEC Committee'}
              </h2>
              <p className="text-xs text-slate-500">Bid Evaluation Committee assignment</p>
            </div>
          </div>
          {readOnly && (
            <span className="px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider rounded bg-slate-100 text-slate-600 border border-slate-200">
              Read-Only
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            {!readOnly && onCommitteeAdded && (
              <div className="flex items-center justify-between mb-1">
                <label className="block text-sm font-medium text-slate-700">Committee Number</label>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(true)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#8B0A2B] hover:text-[#A50D32] hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" /> Add New Committee
                </button>
              </div>
            )}
            <Select
              label={readOnly || !onCommitteeAdded ? 'Committee Number' : undefined}
              name="committeeNumber"
              value={committeeNumber}
              onChange={(e) => onCommitteeNumberChange && onCommitteeNumberChange(e.target.value)}
              disabled={readOnly}
              error={errors.committeeNumber}
              options={[
                { value: '', label: 'Select Committee...' },
                ...activeCommittees
                  .map((c) => {
                    const num = c.committeeNumber || (c as any).committee_number || '';
                    return { value: num, label: num };
                  })
                  .filter((opt) => opt.value !== '')
              ]}
            />
            {!readOnly && (
              <p className="text-xs text-slate-400 mt-1">
                Select an active committee or click "+ Add New Committee" to create one
              </p>
            )}
          </div>

          {/* Committee Members Box */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <span className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
                Committee Members (Read-Only)
              </span>
              <span className="text-[11px] text-slate-400">
                {committeeNumber ? `Assigned: ${committeeNumber}` : 'No committee selected'}
              </span>
            </div>

            <div className="space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-medium">Chairman:</span>
                <span className="text-slate-800 font-semibold">{tecChairman || '—'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-medium">Member 1:</span>
                <span className="text-slate-800 font-semibold">{tecMember1 || '—'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-medium">Member 2:</span>
                <span className="text-slate-800 font-semibold">{tecMember2 || '—'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-medium">Member 3 (Optional):</span>
                <span className="text-slate-800 font-semibold">{tecMember3 || '—'}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Section 4: Bid Bond */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 md:p-8 space-y-6">
        <div className="border-b border-slate-100 pb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-amber-50 rounded-lg text-amber-800">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                {sectionTitles?.bidBond || 'Section 4: Bid Bond'}
              </h2>
              <p className="text-xs text-slate-500">Bid bond number, bank, branch and validity period</p>
            </div>
          </div>
          {readOnly && (
            <span className="px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider rounded bg-slate-100 text-slate-600 border border-slate-200">
              Read-Only
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Input
            label="Bid Bond Number"
            name="bidBondNumber"
            value={bidBondNumber}
            onChange={(e) => onBidBondNumberChange && onBidBondNumberChange(e.target.value)}
            placeholder="e.g. BB-2026-001"
            disabled={readOnly}
          />

          <BankSelect
            label="Bank"
            name="bidBondBank"
            value={bidBondBank}
            onChange={(val) => onBidBondBankChange && onBidBondBankChange(val)}
            disabled={readOnly}
          />

          <Input
            label="Branch"
            name="bidBondBranch"
            value={bidBondBranch}
            onChange={(e) => onBidBondBranchChange && onBidBondBranchChange(e.target.value)}
            placeholder="e.g. Colombo Fort Branch"
            disabled={readOnly}
          />

          <DatePicker
            label="Bid Validity Period (Expiry Date)"
            name="bidValidityDate"
            value={bidValidityDate}
            onChange={(e) => onBidValidityDateChange && onBidValidityDateChange(e.target.value)}
            disabled={readOnly}
          />
        </div>
      </div>

      {/* BEC Emails card if recordId is available */}
      {recordId && (
        <BecEmailLogCard
          tenderId={recordId}
          committeeNumber={committeeNumber}
        />
      )}

      {/* Add Committee Modal */}
      <AddCommitteeModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onCommitteeAdded={(newCom) => {
          if (onCommitteeAdded) onCommitteeAdded(newCom);
        }}
      />
    </div>
  );
}
