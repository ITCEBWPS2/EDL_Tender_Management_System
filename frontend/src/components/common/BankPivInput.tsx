import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown } from 'lucide-react';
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
  onChange: (nextBidSecurity: BidSecurityValue, printedText: string) => void;
  disabled?: boolean;
  ariaLabel?: string;
}

/**
 * Compact two-part Bank / PIV control for Opening Sheet bidder cards.
 * - Part 1: Type selector ("", "Bank", "PIV")
 * - Part 2: Searchable Bank combobox (with "Other: type bank name" + optional Branch) or free-text PIV No.
 */
export const BankPivInput: React.FC<BankPivInputProps> = ({
  legacyText,
  bidSecurity,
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

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (resolved.type === 'bank') {
      draftMemoryRef.current.bank = resolved.bank;
      draftMemoryRef.current.branch = resolved.branch;
      draftMemoryRef.current.isOtherBank = Boolean(resolved.isOtherBank);
    } else if (resolved.type === 'piv') {
      draftMemoryRef.current.pivNo = resolved.pivNo;
    }
  }, [resolved.type, resolved.bank, resolved.branch, resolved.pivNo, resolved.isOtherBank]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const emit = (next: BidSecurityValue) => {
    onChange(next, formatBidSecurityText(next));
  };

  const handleTypeChange = (nextType: BidSecurityType) => {
    if (nextType === resolved.type) return;
    setDropdownOpen(false);
    setSearchQuery('');

    if (nextType === 'bank') {
      const next: BidSecurityValue = {
        type: 'bank',
        bank: draftMemoryRef.current.bank,
        branch: draftMemoryRef.current.branch,
        pivNo: '',
        isOtherBank: draftMemoryRef.current.isOtherBank
      };
      emit(next);
    } else if (nextType === 'piv') {
      const next: BidSecurityValue = {
        type: 'piv',
        bank: '',
        branch: '',
        pivNo: draftMemoryRef.current.pivNo,
        isOtherBank: false
      };
      emit(next);
    } else {
      emit({ type: null, bank: '', branch: '', pivNo: '', isOtherBank: false });
    }
  };

  const filteredBanks = BID_SECURITY_BANKS.filter((b) =>
    !searchQuery.trim() || b.toLowerCase().includes(searchQuery.trim().toLowerCase())
  );

  return (
    <div ref={containerRef} className="space-y-1.5">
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

        {resolved.type === 'bank' && !resolved.isOtherBank && (
          <div className="relative flex-1 min-w-0">
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                setDropdownOpen((prev) => !prev);
                setSearchQuery('');
              }}
              aria-label="Select Bank"
              aria-expanded={dropdownOpen}
              className="w-full flex items-center justify-between gap-1 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-xs text-left text-slate-800 hover:bg-white focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#8B0A2B]"
            >
              <span className={`truncate ${resolved.bank ? 'text-slate-800' : 'text-slate-400'}`}>
                {resolved.bank || 'Select bank...'}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </button>

            {dropdownOpen && (
              <div className="absolute z-30 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-md shadow-lg overflow-hidden">
                <div className="p-1.5 border-b border-slate-100">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search bank..."
                    autoFocus
                    className="w-full px-2 py-1 text-xs border border-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-[#8B0A2B]"
                  />
                </div>
                <div className="max-h-44 overflow-y-auto py-1">
                  {filteredBanks.map((bankName) => (
                    <button
                      key={bankName}
                      type="button"
                      onClick={() => {
                        draftMemoryRef.current.bank = bankName;
                        draftMemoryRef.current.isOtherBank = false;
                        setDropdownOpen(false);
                        setSearchQuery('');
                        emit({
                          type: 'bank',
                          bank: bankName,
                          branch: resolved.branch,
                          pivNo: '',
                          isOtherBank: false
                        });
                      }}
                      className={`w-full text-left px-2.5 py-1.5 text-xs hover:bg-slate-100 ${
                        resolved.bank === bankName ? 'bg-amber-50 font-semibold text-[#8B0A2B]' : 'text-slate-700'
                      }`}
                    >
                      {bankName}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      const customSeed = searchQuery.trim();
                      draftMemoryRef.current.bank = customSeed;
                      draftMemoryRef.current.isOtherBank = true;
                      setDropdownOpen(false);
                      setSearchQuery('');
                      emit({
                        type: 'bank',
                        bank: customSeed,
                        branch: resolved.branch,
                        pivNo: '',
                        isOtherBank: true
                      });
                    }}
                    className="w-full text-left px-2.5 py-1.5 text-xs font-medium text-[#8B0A2B] border-t border-slate-100 hover:bg-amber-50"
                  >
                    Other: type bank name
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {resolved.type === 'bank' && resolved.isOtherBank && (
          <div className="flex-1 min-w-0 flex items-center gap-1">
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
              placeholder="Other: type bank name..."
              aria-label="Custom bank name"
              className="flex-1 min-w-0 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#8B0A2B]"
            />
            <button
              type="button"
              onClick={() => {
                draftMemoryRef.current.isOtherBank = false;
                draftMemoryRef.current.bank = '';
                emit({
                  type: 'bank',
                  bank: '',
                  branch: resolved.branch,
                  pivNo: '',
                  isOtherBank: false
                });
                setDropdownOpen(true);
              }}
              className="px-2 py-1.5 text-[11px] font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-md shrink-0"
              title="Back to bank list"
            >
              List
            </button>
          </div>
        )}
      </div>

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
