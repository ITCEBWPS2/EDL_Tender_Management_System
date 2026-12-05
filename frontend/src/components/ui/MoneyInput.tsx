import React, { useState, useEffect } from 'react';

interface MoneyInputProps {
  value: string;
  onChange: (formattedValue: string) => void;
  onFocus?: () => void;
  onBlur?: () => void;
  placeholder?: string;
  className?: string;
}

export function sanitizeMoneyTyping(raw: string): string {
  const cleaned = String(raw || '').replace(/[^\d.]/g, '');
  const parts = cleaned.split('.');
  const intPart = parts[0] || '';
  const formattedInt = intPart ? Number(intPart).toLocaleString('en-US') : '';
  if (parts.length > 1) {
    const decPart = parts.slice(1).join('').slice(0, 2);
    return `${formattedInt || '0'}.${decPart}`;
  }
  return formattedInt;
}

export function formatMoneyBlur(raw: string): string {
  const cleaned = String(raw || '').replace(/,/g, '').trim();
  if (!cleaned || cleaned === '.') return '';
  const num = Number(cleaned);
  if (Number.isNaN(num)) return '';
  return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export const MoneyInput: React.FC<MoneyInputProps> = ({
  value,
  onChange,
  onFocus,
  onBlur,
  placeholder = '60,000.00',
  className = ''
}) => {
  const [display, setDisplay] = useState<string>(value || '');

  useEffect(() => {
    setDisplay(value || '');
  }, [value]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = sanitizeMoneyTyping(e.target.value);
    setDisplay(next);
    onChange(next);
  };

  const commitBlur = () => {
    const formatted = formatMoneyBlur(display);
    setDisplay(formatted);
    onChange(formatted);
    if (onBlur) onBlur();
  };

  return (
    <input
      type="text"
      inputMode="decimal"
      value={display}
      onFocus={onFocus}
      onBlur={commitBlur}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          commitBlur();
        }
      }}
      onChange={handleChange}
      placeholder={placeholder}
      className={className}
    />
  );
};
