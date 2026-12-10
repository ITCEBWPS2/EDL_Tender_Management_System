import React from 'react';
import { OPENING_HEADER_CONFIG, OpeningDateTimeOrder } from '../../config/sheetLayout';
import { useFieldHighlight } from '../../context/FieldHighlightContext';

export interface OpeningDateTimeValueProps {
  /** Opening date string (dd.mm.yyyy or ISO YYYY-MM-DD, unless preserveRawDate is true) */
  date?: string | null;
  /** Opening time text exactly as entered (e.g. "10.00 A.M.", "10.00am") */
  time?: string | null;
  /** Optional inline separator such as " - " or " at ". When omitted, a fixed gap (7mm) is used. */
  separator?: string;
  /** Placeholder shown for date ONLY when both date and time are empty */
  datePlaceholder?: string;
  /** Placeholder shown for time ONLY when both date and time are empty */
  timePlaceholder?: string;
  /** Keep date string verbatim (e.g. YYYY.MM.DD for Canteen / Civil) instead of normalizing ISO to dd.mm.yyyy */
  preserveRawDate?: boolean;
  /** Order override; defaults to shared OPENING_HEADER_CONFIG.dateTimeOrder ('date-time') */
  dateTimeOrder?: OpeningDateTimeOrder;
  /** Gap in mm when no separator is provided (defaults to OPENING_HEADER_CONFIG.dateTimeGapMm = 7mm) */
  gapMm?: number;
  className?: string;
}

function normalizeDisplayDate(raw: string | null | undefined, preserveRawDate: boolean): string {
  if (!raw) return '';
  const trimmed = String(raw).trim();
  if (!trimmed) return '';
  if (preserveRawDate) return trimmed;
  // Convert ISO YYYY-MM-DD (or ISO timestamp) to dd.mm.yyyy
  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    return `${isoMatch[3]}.${isoMatch[2]}.${isoMatch[1]}`;
  }
  return trimmed;
}

/**
 * Shared header value renderer for the "Date & Time of the Opening" row across all
 * Opening Sheet templates. Reads ordering & spacing from OPENING_HEADER_CONFIG and
 * wraps date and time in dedicated data-field spans for live focus highlighting.
 */
export const OpeningDateTimeValue: React.FC<OpeningDateTimeValueProps> = ({
  date,
  time,
  separator,
  datePlaceholder = '',
  timePlaceholder = '',
  preserveRawDate = false,
  dateTimeOrder = OPENING_HEADER_CONFIG.dateTimeOrder,
  gapMm = OPENING_HEADER_CONFIG.dateTimeGapMm,
  className = ''
}) => {
  const { activeField, flashField } = useFieldHighlight();

  const dateVal = normalizeDisplayDate(date, preserveRawDate);
  const timeVal = time !== undefined && time !== null ? String(time).trim() : '';

  const bothEmpty = !dateVal && !timeVal;
  const effectiveDate = bothEmpty ? datePlaceholder.trim() : dateVal;
  const effectiveTime = bothEmpty ? timePlaceholder.trim() : timeVal;

  const spanHighlight = (fieldKey: 'openingDate' | 'openingTime') =>
    activeField === fieldKey
      ? 'sheet-field-highlight outline outline-2 outline-amber-500 bg-amber-50/80 rounded-sm px-0.5 transition-all'
      : flashField === fieldKey
      ? 'sheet-field-highlight bg-amber-100/80 rounded-sm px-0.5 transition-colors'
      : '';

  const items: Array<{ key: 'openingDate' | 'openingTime'; text: string }> = [];
  if (dateTimeOrder === 'time-date') {
    if (effectiveTime) items.push({ key: 'openingTime', text: effectiveTime });
    if (effectiveDate) items.push({ key: 'openingDate', text: effectiveDate });
  } else {
    if (effectiveDate) items.push({ key: 'openingDate', text: effectiveDate });
    if (effectiveTime) items.push({ key: 'openingTime', text: effectiveTime });
  }

  if (items.length === 0) {
    return <span className={`inline-flex items-baseline whitespace-nowrap ${className}`} />;
  }

  if (items.length === 1) {
    const only = items[0];
    return (
      <span className={`inline-flex items-baseline whitespace-nowrap ${className}`}>
        <span data-field={only.key} className={spanHighlight(only.key)}>
          {only.text}
        </span>
      </span>
    );
  }

  const [first, second] = items;

  return (
    <span className={`inline-flex items-baseline whitespace-nowrap ${className}`}>
      <span data-field={first.key} className={spanHighlight(first.key)}>
        {first.text}
      </span>
      {separator !== undefined ? (
        <>
          <span>{separator}</span>
          <span data-field={second.key} className={spanHighlight(second.key)}>
            {second.text}
          </span>
        </>
      ) : (
        <span
          data-field={second.key}
          className={spanHighlight(second.key)}
          style={{ marginLeft: `${gapMm}mm` }}
        >
          {second.text}
        </span>
      )}
    </span>
  );
};
