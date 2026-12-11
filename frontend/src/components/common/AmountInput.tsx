import React, { useRef, useLayoutEffect } from 'react';
import { formatAmount, parseRawAmount, toStoredRawAmount, normalizeStoredNumericOnBlur } from '../../utils/amountFormat';

export interface AmountInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> {
  value: string;
  onValueChange: (rawValue: string) => void;
  /** Optional suffix preserved on stored value when non-empty (e.g. "/-") */
  defaultSuffix?: string;
  /** Optional prefix preserved on stored value when non-empty (e.g. "Rs.") */
  defaultPrefix?: string;
  /** Normalize stored number to 2 decimal places (".00") on blur */
  formatDecimalsOnBlur?: boolean;
}

function countSigChars(str: string, upToIndex: number): number {
  let count = 0;
  for (let i = 0; i < Math.min(upToIndex, str.length); i += 1) {
    const ch = str[i];
    if ((ch >= '0' && ch <= '9') || ch === '.') {
      count += 1;
    }
  }
  return count;
}

function findIndexForSigCount(str: string, targetCount: number, prefixLen: number, maxLen: number): number {
  if (targetCount <= 0) return prefixLen;
  let count = 0;
  for (let i = 0; i < str.length; i += 1) {
    const ch = str[i];
    if ((ch >= '0' && ch <= '9') || ch === '.') {
      count += 1;
      if (count === targetCount) {
        return Math.min(i + 1, maxLen);
      }
    }
  }
  return maxLen;
}

/**
 * Reusable western-grouped amount input with caret preservation,
 * backspace/delete over commas, and paste sanitization.
 */
export const AmountInput: React.FC<AmountInputProps> = ({
  value,
  onValueChange,
  defaultSuffix,
  defaultPrefix,
  formatDecimalsOnBlur = false,
  onKeyDown,
  onPaste,
  onBlur,
  inputMode = 'decimal',
  ...rest
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const pendingCaretSigRef = useRef<number | null>(null);

  const displayValue = formatAmount(value);

  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el || pendingCaretSigRef.current === null) return;
    if (document.activeElement !== el) {
      pendingCaretSigRef.current = null;
      return;
    }

    const sigCount = pendingCaretSigRef.current;
    pendingCaretSigRef.current = null;

    const prefixMatch = displayValue.match(/^\s*(?:Rs\.?\s*)?/i);
    const prefixLen = prefixMatch ? prefixMatch[0].length : 0;
    const suffixMatch = displayValue.match(/\s*\/-\s*$/);
    const maxLen = suffixMatch ? displayValue.length - suffixMatch[0].length : displayValue.length;

    const pos = findIndexForSigCount(displayValue, sigCount, prefixLen, maxLen);
    el.setSelectionRange(pos, pos);
  }, [displayValue]);

  const emitRaw = (rawDigits: string, activePrefix?: string, activeSuffix?: string) => {
    if (!rawDigits) {
      onValueChange('');
      return;
    }
    const prefix = activePrefix !== undefined ? activePrefix : (defaultPrefix || '');
    const suffix = activeSuffix !== undefined ? activeSuffix : (defaultSuffix || '');
    onValueChange(`${prefix}${rawDigits}${suffix}`);
  };

  const extractActiveAffixes = (str: string) => {
    const prefixMatch = str.match(/^(\s*(?:Rs\.?\s*)?)/i);
    const suffixMatch = str.match(/(\s*\/-\s*)$/);
    return {
      prefix: prefixMatch && prefixMatch[1] ? prefixMatch[1] : undefined,
      suffix: suffixMatch && suffixMatch[1] ? suffixMatch[1] : undefined
    };
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const el = e.target;
    const nextStr = el.value;
    const sel = el.selectionStart ?? nextStr.length;

    pendingCaretSigRef.current = countSigChars(nextStr, sel);

    const affixes = extractActiveAffixes(value || nextStr);
    const rawDigits = parseRawAmount(nextStr);
    emitRaw(rawDigits, affixes.prefix, affixes.suffix);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (onKeyDown) onKeyDown(e);
    if (e.defaultPrevented) return;

    const el = inputRef.current;
    if (!el) return;
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    if (start !== end) return;

    // Handle Backspace over a comma: delete the digit before the comma
    if (e.key === 'Backspace' && start > 0 && displayValue[start - 1] === ',') {
      e.preventDefault();
      const withoutCommaAndDigit = displayValue.slice(0, start - 2) + displayValue.slice(start);
      pendingCaretSigRef.current = Math.max(0, countSigChars(displayValue, start) - 1);
      const affixes = extractActiveAffixes(value || displayValue);
      emitRaw(parseRawAmount(withoutCommaAndDigit), affixes.prefix, affixes.suffix);
      return;
    }

    // Handle Delete over a comma: delete the digit after the comma
    if (e.key === 'Delete' && start < displayValue.length && displayValue[start] === ',') {
      e.preventDefault();
      const withoutCommaAndDigit = displayValue.slice(0, start) + displayValue.slice(start + 2);
      pendingCaretSigRef.current = countSigChars(displayValue, start);
      const affixes = extractActiveAffixes(value || displayValue);
      emitRaw(parseRawAmount(withoutCommaAndDigit), affixes.prefix, affixes.suffix);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    if (onPaste) onPaste(e);
    if (e.defaultPrevented) return;

    const pasted = e.clipboardData.getData('text');
    if (!pasted) return;

    e.preventDefault();
    const el = inputRef.current;
    const start = el?.selectionStart ?? displayValue.length;
    const end = el?.selectionEnd ?? displayValue.length;

    const pastedRaw = parseRawAmount(pasted);
    const before = displayValue.slice(0, start);
    const after = displayValue.slice(end);
    const combined = `${before}${pastedRaw}${after}`;
    const rawDigits = parseRawAmount(combined);

    pendingCaretSigRef.current = countSigChars(before, before.length) + pastedRaw.length;
    const affixes = extractActiveAffixes(value || pasted);
    if (!rawDigits && !pastedRaw) {
      onValueChange(toStoredRawAmount(pasted, { defaultPrefix, defaultSuffix }));
    } else {
      emitRaw(rawDigits, affixes.prefix, affixes.suffix);
    }
  };

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    if (formatDecimalsOnBlur) {
      const normalized = normalizeStoredNumericOnBlur(value);
      if (normalized !== value) {
        onValueChange(normalized);
      }
    }
    if (onBlur) onBlur(e);
  };

  return (
    <input
      ref={inputRef}
      type="text"
      inputMode={inputMode}
      value={displayValue}
      onChange={handleChange}
      onKeyDown={handleKeyDown}
      onPaste={handlePaste}
      onBlur={handleBlur}
      {...rest}
    />
  );
};
