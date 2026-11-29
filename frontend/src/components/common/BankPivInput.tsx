import React, { useRef, useEffect } from 'react';
import {
  BID_SECURITY_BANKS,
  BidSecurityType,
  BidSecurityValue,
  formatBidSecurityText,
  resolveBidSecurityValue
} from '../../utils/bidSecurity';

export interface BankPivInputProps {
  legacyText?: string;
  bidSecurity?: Partial<BidSecurityValue> | null;
  includeBranchInText?: boolean;
  onChange: (nextBidSecurity: BidSecurityValue, printedText: string) => void;
  disabled?: boolean;
  ariaLabel?: string;
}

/**
 * Compact two-part Bank / PIV control for Opening Sheet bidder cards.
 * - Part 1: Type selector ("", "Bank", "PIV")
 * - Part 2: Bank select (BID_SECURITY_BANKS + "Other" custom input + optional Branch) or free-text PIV No.
 */
export const BankPivInput: React.FC<BankPivInputProps> = ({
  legacyText,
  bidSecurity,
  includeBranchInText = false,
  onChange,
  disabled = false,
  ariaLabel = 'Bank or PIV'
}) => {
  const resolved = resolveBidSecurityValue(legacyText, bidSecurity);

  // Keep inactive draft values in memory so an accidental type switch can be undone before save
  const draftMemoryRef = useRef<{ bank: string; branch: string; pivNo: string; isOtherBank: boolean }>({
    bank: resolved.type === 'bank' ? resolved.bank : '',
    branch: resolved.type === 'bank' ? resolved.branch : '',
    pivNo: resolved.type === 'piv' ? resolved.pivNo : '',
    isOtherBank: Boolean(resolved.isOtherBank)
  });

  useEffect(() => {
    if (resolved.type === 'bank') {
      draftMemoryRef.current.bank = resolved.bank;
      draftMemoryRef.current.branch = resolved.branch;
      draftMemoryRef.current.isOtherBank = Boolean(resolved.isOtherBank);
    } else if (resolved.type === 'piv') {
      draftMemoryRef.current.pivNo = resolved.pivNo;
    }
  }, [resolved.type, resolved.bank, resolved.branch, resolved.pivNo, resolved.isOtherBank]);

  const emit = (next: BidSecurityValue) => {
    onChange(next, formatBidSecurityText(next, includeBranchInText));
  };

  const handleTypeChange = (nextType: BidSecurityType) => {
    if (nextType === resolved.type) return;

    if (nextType === 'bank') {
      emit({
        type: 'bank',
        bank: draftMemoryRef.current.bank,
        branch: draftMemoryRef.current.branch,
        pivNo: '',
        isOtherBank: draftMemoryRef.current.isOtherBank
      });
    } else if (nextType === 'piv') {
      emit({
        type: 'piv',
        bank: '',
        branch: '',
        pivNo: draftMemoryRef.current.pivNo,
        isOtherBank: false
      });
    } else {
      emit({ type: null, bank: '', branch: '', pivNo: '', isOtherBank: false });
    }
  };

  const selectValue = resolved.type === 'bank'
    ? (resolved.isOtherBank ? '__OTHER__' : resolved.bank)
    : '';

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1.5">
        <select
          value={resolved.type || ''}
          onChange={(e) => handleTypeChange((e.target.value || null) as BidSecurityType)}
          disabled={disabled}
          aria-label={`${ariaLabel} type`}
          className="w-24 shrink-0 px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#8B0A2B]"
        >
          <option value="">Select</option>
          <option value="bank">Bank</option>
          <option value="piv">PIV</option>
        </select>

        {resolved.type === 'piv' && (
          <input
            type="text"
            value={resolved.pivNo}
            onChange={(e) => {
              const pivNo = e.target.value;
              draftMemoryRef.current.pivNo = pivNo;
              emit({ type: 'piv', bank: '', branch: '', pivNo, isOtherBank: false });
            }}
            disabled={disabled}
            placeholder="PIV No. (e.g. 00123/26)"
            aria-label="PIV Number"
            className="flex-1 min-w-0 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#8B0A2B]"
          />
        )}

        {resolved.type === 'bank' && (
          <select
            value={selectValue}
            onChange={(e) => {
              const val = e.target.value;
              if (val === '__OTHER__') {
                draftMemoryRef.current.isOtherBank = true;
                draftMemoryRef.current.bank = resolved.isOtherBank ? resolved.bank : '';
                emit({
                  type: 'bank',
                  bank: resolved.isOtherBank ? resolved.bank : '',
                  branch: resolved.branch,
                  pivNo: '',
                  isOtherBank: true
                });
              } else {
                draftMemoryRef.current.isOtherBank = false;
                draftMemoryRef.current.bank = val;
                emit({
                  type: 'bank',
                  bank: val,
                  branch: resolved.branch,
                  pivNo: '',
                  isOtherBank: false
                });
              }
            }}
            disabled={disabled}
            aria-label="Select Bank"
            className="flex-1 min-w-0 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#8B0A2B]"
          >
            <option value="">Select bank...</option>
            {BID_SECURITY_BANKS.map((bankName) => (
              <option key={bankName} value={bankName}>
                {bankName}
              </option>
            ))}
            <option value="__OTHER__">Other</option>
          </select>
        )}
      </div>

      {resolved.type === 'bank' && resolved.isOtherBank && (
        <input
          type="text"
          value={resolved.bank}
          onChange={(e) => {
            const bank = e.target.value;
            draftMemoryRef.current.bank = bank;
            emit({
              type: 'bank',
              bank,
              branch: resolved.branch,
              pivNo: '',
              isOtherBank: true
            });
          }}
          disabled={disabled}
          placeholder="Enter bank name"
          aria-label="Enter bank name"
          className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#8B0A2B]"
        />
      )}

      {resolved.type === 'bank' && (
        <input
          type="text"
          value={resolved.branch}
          onChange={(e) => {
            const branch = e.target.value;
            draftMemoryRef.current.branch = branch;
            emit({
              type: 'bank',
              bank: resolved.bank,
              branch,
              pivNo: '',
              isOtherBank: Boolean(resolved.isOtherBank)
            });
          }}
          disabled={disabled}
          placeholder="Branch (optional, e.g. Horana)"
          aria-label="Bank branch"
          className="w-full px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-md text-[11.5px] text-slate-700 focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#8B0A2B]"
        />
      )}
    </div>
  );
};
