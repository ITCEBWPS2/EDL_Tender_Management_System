import React from 'react';
import { Calendar } from 'lucide-react';
import { DatePicker } from '../ui/DatePicker';

export interface ImportantDatesSectionProps {
  bidStartDate: string;
  onBidStartDateChange: (val: string) => void;
  bidOpenDate: string;
  onBidOpenDateChange: (val: string) => void;
  fileSentToTecDate: string;
  onFileSentToTecDateChange: (val: string) => void;
  disabled?: boolean;
  errors?: Record<string, string>;
}

export function ImportantDatesSection({
  bidStartDate,
  onBidStartDateChange,
  bidOpenDate,
  onBidOpenDateChange,
  fileSentToTecDate,
  onFileSentToTecDateChange,
  disabled = false,
  errors = {}
}: ImportantDatesSectionProps) {
  return (
    <div id="section-important-dates" className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-6">
      {/* Header */}
      <div className="border-b border-slate-100 pb-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-[#FFF6E5] rounded-lg text-[#8B0A2B]">
            <Calendar className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-[16px] font-semibold text-slate-900 leading-snug">
              Section 3: Important Dates
            </h2>
            <p className="text-[11px] text-slate-500">
              Procurement milestones, bid opening, and committee submission dates (dd/mm/yyyy)
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Bid Start Date */}
        <DatePicker
          label="Bid Start Date"
          name="bidStartDate"
          value={bidStartDate}
          onChange={(e) => onBidStartDateChange(e.target.value)}
          disabled={disabled}
          error={errors.bidStartDate}
        />

        {/* Tender Open Date */}
        <DatePicker
          label="Tender Open Date"
          name="bidOpenDate"
          value={bidOpenDate}
          onChange={(e) => onBidOpenDateChange(e.target.value)}
          disabled={disabled}
          error={errors.bidOpenDate}
        />

        {/* File Sent to BEC on */}
        <DatePicker
          label="File Sent to BEC on"
          name="fileSentToTecDate"
          value={fileSentToTecDate}
          onChange={(e) => onFileSentToTecDateChange(e.target.value)}
          disabled={disabled}
          error={errors.fileSentToTecDate}
        />
      </div>
    </div>
  );
}
