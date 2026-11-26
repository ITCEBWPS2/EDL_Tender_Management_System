import React from 'react';
import { Shield, ShieldCheck, AlertTriangle } from 'lucide-react';
import { Input } from '../ui/Input';
import { DatePicker } from '../ui/DatePicker';
import { Textarea } from '../ui/Textarea';

export interface BidBondSectionProps {
  bidBondRequired: boolean;
  onBidBondRequiredChange: (required: boolean) => void;
  bidBondAmount: string; // raw numeric string e.g. "250000.00"
  onBidBondAmountChange: (val: string) => void;
  bidBondValidityDays: string; // e.g. "90"
  onBidBondValidityDaysChange: (val: string) => void;
  bidBondExpiryDate: string; // "YYYY-MM-DD"
  onBidBondExpiryDateChange: (val: string) => void;
  bidBondIssuer: string;
  onBidBondIssuerChange: (val: string) => void;
  bidBondRemarks: string;
  onBidBondRemarksChange: (val: string) => void;
  disabled?: boolean;
  errors?: Record<string, string>;
  isEdit?: boolean;
  // Verification info if existing tender
  verificationStatus?: 'pending' | 'verified' | 'rejected';
  verifiedBy?: string;
  verifiedAt?: string;
  verificationNote?: string;
}

/**
 * Format raw number string with commas and optional decimals for display
 */
export function formatLkrAmount(raw: string): string {
  if (!raw) return '';
  const clean = raw.replace(/[^\d.]/g, '');
  const parts = clean.split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  if (parts.length > 2) {
    parts.length = 2;
  }
  return parts.join('.');
}

export function BidBondSection({
  bidBondRequired,
  onBidBondRequiredChange,
  bidBondAmount,
  onBidBondAmountChange,
  bidBondValidityDays,
  onBidBondValidityDaysChange,
  bidBondExpiryDate,
  onBidBondExpiryDateChange,
  bidBondIssuer,
  onBidBondIssuerChange,
  bidBondRemarks,
  onBidBondRemarksChange,
  disabled = false,
  errors = {},
  isEdit = false,
  verificationStatus = 'pending',
  verifiedBy,
  verifiedAt,
  verificationNote
}: BidBondSectionProps) {
  // Local display state for formatted LKR amount
  const displayAmount = formatLkrAmount(bidBondAmount);

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    // Strip commas, allow only numbers and a single decimal point
    const clean = e.target.value.replace(/,/g, '').replace(/[^\d.]/g, '');
    const parts = clean.split('.');
    if (parts.length > 2) return; // ignore extra dots
    if (parts[1] && parts[1].length > 2) {
      parts[1] = parts[1].slice(0, 2);
    }
    const finalVal = parts.join('.');
    onBidBondAmountChange(finalVal);
  };

  const handleDaysChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const clean = e.target.value.replace(/\D/g, '').slice(0, 4);
    onBidBondValidityDaysChange(clean);
  };

  return (
    <div id="section-bid-bond" className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-6">
      {/* Header */}
      <div className="border-b border-slate-100 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-amber-50 rounded-lg text-amber-800">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-[16px] font-semibold text-slate-900 leading-snug">
              Section 5: Bid Bond
            </h2>
            <p className="text-[11px] text-slate-500">
              Bid security requirements for this tender
            </p>
          </div>
        </div>

        {/* Existing verification badge if editing */}
        {isEdit && bidBondRequired && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500">Verification:</span>
            {verificationStatus === 'verified' ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-800 border border-green-300">
                <ShieldCheck className="w-3.5 h-3.5" /> Verified
              </span>
            ) : verificationStatus === 'rejected' ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-800 border border-red-300">
                <AlertTriangle className="w-3.5 h-3.5" /> Rejected
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-300">
                Pending Verification
              </span>
            )}
          </div>
        )}
      </div>

      {isEdit && verificationStatus === 'rejected' && verificationNote && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold">Rejection Note by Clerk 3:</span> {verificationNote}
          </div>
        </div>
      )}

      {isEdit && verificationStatus === 'verified' && verifiedBy && (
        <div className="text-xs text-slate-500 italic">
          Verified by {verifiedBy} {verifiedAt ? `on ${verifiedAt}` : ''}
        </div>
      )}

      {/* 1. Bid Bond Required? Yes / No Toggle */}
      <div className="space-y-2">
        <label className="block text-[13px] font-medium text-slate-700">
          Bid Bond Required? <span className="text-red-500">*</span>
        </label>
        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={disabled}
            onClick={() => onBidBondRequiredChange(true)}
            className={`px-5 py-2 text-xs font-bold rounded-lg border transition-all ${
              bidBondRequired
                ? 'bg-[#8B0A2B] text-white border-[#8B0A2B] shadow-sm'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            } ${disabled ? 'cursor-not-allowed opacity-60' : ''}`}
          >
            Yes
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onBidBondRequiredChange(false)}
            className={`px-5 py-2 text-xs font-bold rounded-lg border transition-all ${
              !bidBondRequired
                ? 'bg-slate-800 text-white border-slate-800 shadow-sm'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            } ${disabled ? 'cursor-not-allowed opacity-60' : ''}`}
          >
            No
          </button>
        </div>
      </div>

      {/* Conditional extra fields when Bid Bond Required = Yes */}
      {bidBondRequired && (
        <div className="pt-2 border-t border-slate-100 space-y-4 animate-in fade-in duration-150">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Bid Bond Amount (LKR) */}
            <Input
              label="Bid Bond Amount (LKR)"
              name="bidBondAmount"
              value={displayAmount}
              onChange={handleAmountChange}
              placeholder="e.g. 250,000.00"
              disabled={disabled}
              required
              error={errors.bidBondAmount}
            />

            {/* Bid Bond Validity Period (days) */}
            <Input
              label="Bid Bond Validity Period (days)"
              name="bidBondValidityDays"
              type="text"
              inputMode="numeric"
              value={bidBondValidityDays}
              onChange={handleDaysChange}
              placeholder="e.g. 90"
              disabled={disabled}
              required
              error={errors.bidBondValidityDays}
            />

            {/* Bid Bond Expiry Date */}
            <DatePicker
              label="Bid Bond Expiry Date"
              name="bidBondExpiryDate"
              value={bidBondExpiryDate}
              onChange={(e) => onBidBondExpiryDateChange(e.target.value)}
              disabled={disabled}
              error={errors.bidBondExpiryDate}
            />

            {/* Bank / Issuer */}
            <Input
              label="Bank / Issuer"
              name="bidBondIssuer"
              value={bidBondIssuer}
              onChange={(e) => onBidBondIssuerChange(e.target.value)}
              placeholder="e.g. Bank of Ceylon / Commercial Bank"
              disabled={disabled}
              error={errors.bidBondIssuer}
            />
          </div>

          {/* Bid Bond Remarks */}
          <Textarea
            label="Bid Bond Remarks (Optional)"
            name="bidBondRemarks"
            value={bidBondRemarks}
            onChange={(e) => onBidBondRemarksChange(e.target.value)}
            disabled={disabled}
            placeholder="Additional requirements or remarks regarding the bid bond..."
            rows={2}
          />
        </div>
      )}
    </div>
  );
}
