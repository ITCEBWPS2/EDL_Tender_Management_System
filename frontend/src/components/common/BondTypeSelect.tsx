import React, { useRef, useEffect, useState } from 'react';
import {
  BID_SECURITY_BANKS,
  BOND_TYPE_OPTIONS,
  BondType,
  bondTypeRequiresBank,
  matchPredefinedBank,
  resolveBondTypeAndBank
} from '../../utils/bidSecurity';

export interface BondTypeSelectChange {
  bondType: BondType;
  bank: string;
  isOtherBank: boolean;
}

export interface BondTypeSelectProps {
  label?: string;
  namePrefix?: string;
  bondType?: string | null;
  bank?: string | null;
  onChange: (next: BondTypeSelectChange) => void;
  disabled?: boolean;
  error?: string;
  /** When true and type is Bank/Cheque with empty bank, show inline "Select the bank" after interaction or when error is set */
  requiredBank?: boolean;
  /** Compact styling for Opening Sheet bidder cards and Lot-wise sub-tables */
  compact?: boolean;
  /** Render type and bank side-by-side ('row') or stacked ('stack') */
  layout?: 'row' | 'stack';
  ariaLabel?: string;
  className?: string;
}

const OTHER_SENTINEL = '__OTHER__';

/**
 * Shared 3-option Bond Type selector (Select / Bank / PIV / Cheque) with a
 * conditional Bank dropdown (visible & required only for Bank and Cheque,
 * hidden and cleared for PIV and empty Select).
 *
 * Preserves the last entered bank (and optional branch) in component memory so
 * toggling to PIV and back to Bank/Cheque restores the previous selection.
 */
export const BondTypeSelect: React.FC<BondTypeSelectProps> = ({
  label,
  namePrefix = 'bond',
  bondType: rawBondType,
  bank: rawBank,
  onChange,
  disabled = false,
  error,
  requiredBank = true,
  compact = false,
  layout = 'row',
  ariaLabel = 'Bank/PIV',
  className = ''
}) => {
  const resolved = resolveBondTypeAndBank(rawBondType, rawBank);
  const effectiveType: BondType = resolved.bondType;
  const unknownRaw = resolved.unknownRaw;
  const effectiveBank = resolved.bank;

  const matchedBank = effectiveBank ? matchPredefinedBank(effectiveBank) : null;
  const [isOtherSelected, setIsOtherSelected] = useState<boolean>(
    Boolean(effectiveBank && !matchedBank)
  );
  const [touchedBank, setTouchedBank] = useState<boolean>(false);

  // In-session memory so switching to PIV and back to Bank/Cheque restores last choice
  const memoryRef = useRef<{ bank: string; isOtherBank: boolean }>({
    bank: bondTypeRequiresBank(effectiveType) ? effectiveBank : '',
    isOtherBank: Boolean(effectiveBank && !matchedBank)
  });

  useEffect(() => {
    if (bondTypeRequiresBank(effectiveType)) {
      if (effectiveBank) {
        const matched = matchPredefinedBank(effectiveBank);
        const other = !matched;
        memoryRef.current.bank = effectiveBank;
        memoryRef.current.isOtherBank = other;
        setIsOtherSelected(other);
      }
    }
  }, [effectiveType, effectiveBank]);

  const showBankSelect = bondTypeRequiresBank(effectiveType);

  const handleTypeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value as BondType;
    if (val === 'bank' || val === 'cheque') {
      const restoredBank = effectiveBank || memoryRef.current.bank || '';
      const restoredOther = restoredBank ? !matchPredefinedBank(restoredBank) : memoryRef.current.isOtherBank;
      setIsOtherSelected(restoredOther);
      setTouchedBank(false);
      onChange({
        bondType: val,
        bank: restoredBank,
        isOtherBank: restoredOther
      });
    } else if (val === 'piv') {
      // Save current bank in memory, then clear stored value
      if (effectiveBank) memoryRef.current.bank = effectiveBank;
      setIsOtherSelected(false);
      setTouchedBank(false);
      onChange({ bondType: 'piv', bank: '', isOtherBank: false });
    } else {
      if (effectiveBank) memoryRef.current.bank = effectiveBank;
      setIsOtherSelected(false);
      setTouchedBank(false);
      onChange({ bondType: '', bank: '', isOtherBank: false });
    }
  };

  const bankSelectValue = isOtherSelected
    ? OTHER_SENTINEL
    : (matchedBank || (effectiveBank ? OTHER_SENTINEL : ''));

  const handleBankSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    setTouchedBank(true);
    if (val === OTHER_SENTINEL) {
      setIsOtherSelected(true);
      const existingCustom = isOtherSelected ? effectiveBank : '';
      memoryRef.current.isOtherBank = true;
      memoryRef.current.bank = existingCustom;
      onChange({
        bondType: effectiveType,
        bank: existingCustom,
        isOtherBank: true
      });
    } else {
      setIsOtherSelected(false);
      memoryRef.current.isOtherBank = false;
      memoryRef.current.bank = val;
      onChange({
        bondType: effectiveType,
        bank: val,
        isOtherBank: false
      });
    }
  };

  const handleCustomBankChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setTouchedBank(true);
    memoryRef.current.bank = val;
    memoryRef.current.isOtherBank = true;
    onChange({
      bondType: effectiveType,
      bank: val,
      isOtherBank: true
    });
  };

  const inlineBankError =
    error ||
    (requiredBank && showBankSelect && touchedBank && !effectiveBank.trim()
      ? 'Select the bank'
      : undefined);

  const selectBaseClass = compact
    ? 'px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#8B0A2B] focus:border-[#8B0A2B] disabled:opacity-60 disabled:cursor-not-allowed'
    : 'h-[40px] px-3 py-1.5 bg-white border border-slate-300 rounded-md text-[14px] font-normal text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] focus:border-[#8B0A2B] disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60';

  const inputBaseClass = compact
    ? 'w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#8B0A2B] focus:border-[#8B0A2B] disabled:opacity-60 disabled:cursor-not-allowed'
    : 'w-full h-[40px] px-3 py-1.5 bg-white border border-slate-300 rounded-md text-[14px] font-normal text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] focus:border-[#8B0A2B] disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60';

  const errorRing = inlineBankError ? 'border-red-500 focus:ring-red-500 focus:border-red-500' : '';

  const typeSelectValue = unknownRaw ? `__UNKNOWN__:${unknownRaw}` : effectiveType;

  return (
    <div className={`w-full ${compact ? 'space-y-1.5' : 'space-y-2'} ${className}`}>
      {label && (
        <label
          htmlFor={`${namePrefix}_type`}
          className={
            compact
              ? 'block text-[11px] font-semibold text-slate-600'
              : 'block text-[13px] font-medium text-slate-700'
          }
        >
          {label}
        </label>
      )}

      <div className={layout === 'row' ? 'flex items-center gap-2' : 'space-y-2'}>
        <select
          id={`${namePrefix}_type`}
          name={`${namePrefix}_type`}
          value={typeSelectValue}
          onChange={handleTypeChange}
          disabled={disabled}
          aria-label={`${ariaLabel} type`}
          className={`${selectBaseClass} ${
            layout === 'row'
              ? (showBankSelect ? (compact ? 'w-24 shrink-0' : 'w-32 shrink-0') : 'w-full')
              : 'w-full'
          } ${!showBankSelect && error ? 'border-red-500 focus:ring-red-500 focus:border-red-500' : ''}`}
        >
          <option value="">Select</option>
          {unknownRaw && (
            <option value={`__UNKNOWN__:${unknownRaw}`} disabled>
              Unknown ({unknownRaw})
            </option>
          )}
          {BOND_TYPE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        {showBankSelect && (
          <select
            id={`${namePrefix}_bank`}
            name={`${namePrefix}_bank`}
            value={bankSelectValue}
            onChange={handleBankSelectChange}
            onBlur={() => setTouchedBank(true)}
            disabled={disabled}
            aria-label="Select Bank"
            className={`${selectBaseClass} ${layout === 'row' ? 'flex-1 min-w-0' : 'w-full'} ${
              !isOtherSelected ? errorRing : ''
            }`}
          >
            <option value="">Select Bank...</option>
            {BID_SECURITY_BANKS.map((bankName) => (
              <option key={bankName} value={bankName}>
                {bankName}
              </option>
            ))}
            <option value={OTHER_SENTINEL}>Other</option>
          </select>
        )}
      </div>

      {showBankSelect && isOtherSelected && (
        <input
          type="text"
          id={`${namePrefix}_custom_bank`}
          name={`${namePrefix}_custom_bank`}
          value={effectiveBank}
          onChange={handleCustomBankChange}
          onBlur={() => setTouchedBank(true)}
          disabled={disabled}
          placeholder="Enter bank name..."
          aria-label="Enter bank name"
          className={`${inputBaseClass} ${errorRing}`}
        />
      )}

      {inlineBankError && (
        <p className={compact ? 'text-[11px] text-red-600 font-medium' : 'text-xs text-red-600 mt-1'}>
          {inlineBankError}
        </p>
      )}
    </div>
  );
};
