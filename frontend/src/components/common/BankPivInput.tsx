import React from 'react';
import {
  BidSecurityType,
  BidSecurityValue,
  formatBidSecurityText,
  resolveBidSecurityValue
} from '../../utils/bidSecurity';
import { BondTypeSelect } from './BondTypeSelect';

export interface BankPivInputProps {
  legacyText?: string;
  bidSecurity?: Partial<BidSecurityValue> | null;
  bondType?: string | null;
  onChange: (nextBidSecurity: BidSecurityValue, printedText: string) => void;
  disabled?: boolean;
  ariaLabel?: string;
  error?: string;
}

/**
 * Opening Sheet adapter around the shared <BondTypeSelect /> component.
 * Emits both structured BidSecurityValue (without branch) and formatted display text
 * ("Bank - <bank>", "Cheque - <bank>", "PIV", or "").
 */
export const BankPivInput: React.FC<BankPivInputProps> = ({
  legacyText,
  bidSecurity,
  bondType,
  onChange,
  disabled = false,
  ariaLabel = 'Bank/PIV',
  error
}) => {
  const resolved = resolveBidSecurityValue(legacyText, bidSecurity, bondType);

  const emit = (next: BidSecurityValue) => {
    onChange(next, formatBidSecurityText(next));
  };

  return (
    <BondTypeSelect
      compact
      layout="row"
      bondType={resolved.unknownType || resolved.type || ''}
      bank={resolved.bank}
      disabled={disabled}
      ariaLabel={ariaLabel}
      error={error}
      onChange={({ bondType: nextType, bank: nextBank, isOtherBank }) => {
        const mappedType: BidSecurityType = nextType ? nextType : null;
        const isBankOrCheque = mappedType === 'bank' || mappedType === 'cheque';
        emit({
          type: mappedType,
          bank: isBankOrCheque ? nextBank : '',
          pivNo: '',
          isOtherBank: isBankOrCheque ? isOtherBank : false
        });
      }}
    />
  );
};
