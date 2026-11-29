import React from 'react';
import { isStandardDuplicateValue, normalizeDuplicateValue } from '../../utils/duplicateValue';

export interface YesNoSelectProps extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'value' | 'onChange'> {
  value: unknown;
  onValueChange: (value: string) => void;
}

/**
 * Shared Yes / No selector for Opening Sheet Duplicate / Duplicate Received fields.
 * Shows "Select" (empty), "Yes", "No", and preserves any unrecognized legacy text as "Other: <text>".
 */
export const YesNoSelect: React.FC<YesNoSelectProps> = ({
  value,
  onValueChange,
  className = 'w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#8B0A2B]',
  ...rest
}) => {
  const normalized = normalizeDuplicateValue(value);
  const hasLegacyOther = normalized !== '' && !isStandardDuplicateValue(normalized);

  return (
    <select
      value={normalized}
      onChange={(e) => onValueChange(e.target.value)}
      className={className}
      {...rest}
    >
      <option value="">Select</option>
      <option value="Yes">Yes</option>
      <option value="No">No</option>
      {hasLegacyOther && (
        <option value={normalized}>Other: {normalized}</option>
      )}
    </select>
  );
};
