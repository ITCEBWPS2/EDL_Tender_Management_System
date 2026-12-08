import React from 'react';
import { Calendar } from 'lucide-react';
import { getSectionTitle } from '../../../config/partSections';
import { DatePicker } from '../../ui/DatePicker';
import { Supplier } from '../../../utils/types';
import { BidderFormType } from '../../../config/bidderFormType';
import { BidderDetailsSection } from './BidderDetailsSection';

export interface Clerk2SectionsProps {
  readOnly?: boolean;

  // Tender category (or explicit bidderFormType) to decide Format A vs Format B
  category?: string | null;
  formType?: BidderFormType;

  // Tender type
  bidderTenderType?: 'service_civil' | 'material' | '';
  onBidderTenderTypeChange?: (val: 'service_civil' | 'material' | '') => void;

  // Important dates
  approvedDate: string;
  onApprovedDateChange?: (val: string) => void;
  fileSentToTecSecondTime: string;
  onFileSentToTecSecondTimeChange?: (val: string) => void;

  // Bidder details - shared
  selectedSupplierId: string;
  onSelectedSupplierIdChange?: (id: string) => void;

  // Format A: Service and Civil (Agreement type)
  agreementStartDate: string;
  onAgreementStartDateChange?: (val: string) => void;
  agreementEndDate: string;
  onAgreementEndDateChange?: (val: string) => void;

  // Format B: Materials & Supplies
  dateOfAward?: string;
  onDateOfAwardChange?: (val: string) => void;
  deliveryPeriod?: string;
  onDeliveryPeriodChange?: (val: string) => void;

  suppliers?: Supplier[];
  onSupplierAdded?: (newSupplier: Supplier) => void;

  dateRangeError?: string | null;
  onSuccessMessage?: (msg: string) => void;
  onErrorMessage?: (msg: string) => void;

  // Optional custom section titles/numbers
  sectionTitles?: {
    importantDates?: string;
    bidderDetails?: string;
  };
}

export function Clerk2Sections({
  readOnly = false,
  category,
  sectionTitles,
  bidderTenderType,
  onBidderTenderTypeChange,
  approvedDate,
  onApprovedDateChange,
  fileSentToTecSecondTime,
  onFileSentToTecSecondTimeChange,
  selectedSupplierId,
  onSelectedSupplierIdChange,
  agreementStartDate,
  onAgreementStartDateChange,
  agreementEndDate,
  onAgreementEndDateChange,
  dateOfAward = '',
  onDateOfAwardChange,
  deliveryPeriod = '',
  onDeliveryPeriodChange,
  dateRangeError = null
}: Clerk2SectionsProps) {
  return (
    <div className="space-y-6">
      {/* Section: Important Dates (Clerk 2) */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 md:p-8 space-y-6">
        <div className="border-b border-slate-100 pb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-[#FFF6E5] rounded-lg text-[#8B0A2B]">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                {sectionTitles?.importantDates || getSectionTitle('part2', 0)}
              </h2>
              <p className="text-xs text-slate-500">Approval and second-round BEC milestones</p>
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
            label="Approved Date"
            name="approvedDate"
            value={approvedDate}
            onChange={(e) => onApprovedDateChange && onApprovedDateChange(e.target.value)}
            disabled={readOnly}
          />
          <DatePicker
            label="File Sent to BEC on Second Time"
            name="fileSentToTecSecondTime"
            value={fileSentToTecSecondTime}
            onChange={(e) =>
              onFileSentToTecSecondTimeChange && onFileSentToTecSecondTimeChange(e.target.value)
            }
            disabled={readOnly}
          />
        </div>
      </div>

      {/* Shared Bidder Details Section */}
      <BidderDetailsSection
        category={category}
        title={sectionTitles?.bidderDetails || getSectionTitle('part2', 1)}
        readOnly={readOnly}
        bidderTenderType={bidderTenderType}
        onBidderTenderTypeChange={onBidderTenderTypeChange}
        selectedSupplierId={selectedSupplierId}
        onSelectedSupplierIdChange={onSelectedSupplierIdChange}
        agreementStartDate={agreementStartDate}
        onAgreementStartDateChange={onAgreementStartDateChange}
        agreementEndDate={agreementEndDate}
        onAgreementEndDateChange={onAgreementEndDateChange}
        dateOfAward={dateOfAward}
        onDateOfAwardChange={onDateOfAwardChange}
        deliveryPeriod={deliveryPeriod}
        onDeliveryPeriodChange={onDeliveryPeriodChange}
        dateRangeError={dateRangeError}
        accentColor="maroon"
      />
    </div>
  );
}
