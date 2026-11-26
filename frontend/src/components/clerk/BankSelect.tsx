import React, { useState, useEffect } from 'react';
import { Select } from '../ui/Select';
import { Input } from '../ui/Input';

export const SRI_LANKAN_BANKS = [
  { value: 'EDL', label: 'EDL' },
  { value: 'Peoples Bank', label: "People's Bank" },
  { value: 'Bank of Ceylon (BOC)', label: 'Bank of Ceylon (BOC)' },
  { value: 'Commercial Bank', label: 'Commercial Bank' },
  { value: 'Sampath Bank', label: 'Sampath Bank' },
  { value: 'Hatton National Bank (HNB)', label: 'Hatton National Bank (HNB)' },
  { value: 'Seylan Bank', label: 'Seylan Bank' },
  { value: 'National Development Bank (NDB)', label: 'National Development Bank (NDB)' },
  { value: 'DFCC Bank', label: 'DFCC Bank' },
  { value: 'Nations Trust Bank', label: 'Nations Trust Bank' },
  { value: 'Pan Asia Bank', label: 'Pan Asia Bank' },
  { value: 'Other', label: 'Other' }
];

interface BankSelectProps {
  label: string;
  name?: string;
  value: string;
  onChange: (finalBankName: string) => void;
  disabled?: boolean;
  error?: string;
  className?: string;
}

export function BankSelect({
  label,
  name,
  value,
  onChange,
  disabled = false,
  error,
  className = ''
}: BankSelectProps) {
  // Check if current value matches any predefined bank
  const isPredefined = SRI_LANKAN_BANKS.some(
    (b) => b.value !== 'Other' && b.value.toLowerCase() === (value || '').toLowerCase()
  );

  const matchedBank = isPredefined
    ? SRI_LANKAN_BANKS.find(
        (b) => b.value.toLowerCase() === (value || '').toLowerCase()
      )?.value || ''
    : value
    ? 'Other'
    : '';

  const [selectedOption, setSelectedOption] = useState<string>(matchedBank);
  const [customBankName, setCustomBankName] = useState<string>(!isPredefined && value ? value : '');

  // Keep state in sync with external value prop
  useEffect(() => {
    if (!value) {
      setSelectedOption('');
      setCustomBankName('');
      return;
    }
    const matched = SRI_LANKAN_BANKS.find(
      (b) => b.value !== 'Other' && b.value.toLowerCase() === value.toLowerCase()
    );
    if (matched) {
      setSelectedOption(matched.value);
      setCustomBankName('');
    } else {
      setSelectedOption('Other');
      setCustomBankName(value);
    }
  }, [value]);

  const handleSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    setSelectedOption(val);

    if (val === 'Other') {
      onChange(customBankName.trim());
    } else if (val) {
      setCustomBankName('');
      onChange(val);
    } else {
      setCustomBankName('');
      onChange('');
    }
  };

  const handleCustomInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setCustomBankName(val);
    onChange(val);
  };

  return (
    <div className={`space-y-3 ${className}`}>
      <Select
        label={label}
        name={name}
        value={selectedOption}
        onChange={handleSelectChange}
        disabled={disabled}
        error={error && selectedOption !== 'Other' ? error : undefined}
        options={[
          { value: '', label: 'Select Bank...' },
          ...SRI_LANKAN_BANKS
        ]}
      />

      {selectedOption === 'Other' && (
        <div className="pt-0.5">
          <Input
            label="Type bank name"
            placeholder="Type bank name..."
            value={customBankName}
            onChange={handleCustomInputChange}
            disabled={disabled}
            error={error}
          />
        </div>
      )}
    </div>
  );
}
