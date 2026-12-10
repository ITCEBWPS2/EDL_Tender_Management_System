import React, { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react';
import {
  isoToDisplayDate,
  displayToIsoDate,
  isValidDate,
  parseIsoToLocalDate,
  formatLocalDateToIso
} from '../../utils/date';

export interface DatePickerProps {
  label?: string;
  error?: string;
  value?: string; // Standard format: YYYY-MM-DD (ISO)
  onChange?: (e: { target: { name?: string; value: string } }) => void;
  onFocus?: () => void;
  onBlur?: () => void;
  onValidityChange?: (isValid: boolean) => void;
  openOnClick?: boolean;
  name?: string;
  id?: string;
  disabled?: boolean;
  required?: boolean;
  placeholder?: string;
  className?: string;
  minDate?: string; // YYYY-MM-DD
  maxDate?: string; // YYYY-MM-DD
}

export function DatePicker({
  label,
  error,
  value,
  onChange,
  onFocus,
  onBlur,
  onValidityChange,
  openOnClick = true,
  name,
  id,
  disabled = false,
  required = false,
  placeholder = 'dd/mm/yyyy',
  className = '',
  minDate,
  maxDate
}: DatePickerProps) {
  const inputId = id || name;

  // Local display string: "DD/MM/YYYY"
  const [displayText, setDisplayText] = useState<string>(() => isoToDisplayDate(value));
  const [isOpen, setIsOpen] = useState(false);
  const [localInputError, setLocalInputError] = useState<string | null>(null);

  // Calendar view navigation (month: 0-11, year: 4-digit)
  const initialDate = parseIsoToLocalDate(value) || new Date();
  const [viewMonth, setViewMonth] = useState<number>(initialDate.getMonth());
  const [viewYear, setViewYear] = useState<number>(initialDate.getFullYear());

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const onValidityChangeRef = useRef(onValidityChange);
  onValidityChangeRef.current = onValidityChange;
  const [popupStyle, setPopupStyle] = useState<{ top: number; left: number }>({ top: 0, left: 0 });

  const updatePosition = useCallback(() => {
    const anchor = inputRef.current || containerRef.current;
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    const popupW = 288; // w-72
    const popupH = popupRef.current?.offsetHeight || 320;

    let top = rect.bottom + 4;
    if (rect.bottom + popupH + 8 > window.innerHeight && rect.top > popupH + 8) {
      top = Math.max(8, rect.top - popupH - 4);
    } else if (top + popupH + 8 > window.innerHeight) {
      top = Math.max(8, window.innerHeight - popupH - 8);
    }

    const left = Math.max(8, Math.min(rect.left, window.innerWidth - popupW - 8));
    setPopupStyle({ top, left });
  }, []);

  // Synchronize when value prop updates from outside
  useEffect(() => {
    const formatted = isoToDisplayDate(value);
    setDisplayText(formatted);
    if (value) {
      const parsed = parseIsoToLocalDate(value);
      if (parsed) {
        setViewMonth(parsed.getMonth());
        setViewYear(parsed.getFullYear());
      }
    }
    setLocalInputError(null);
    onValidityChangeRef.current?.(true);
  }, [value]);

  // Click outside & Escape to close calendar popup, plus scroll/resize repositioning
  useLayoutEffect(() => {
    if (!isOpen) return;
    updatePosition();
  }, [isOpen, updatePosition, viewMonth, viewYear]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      const inContainer = containerRef.current && containerRef.current.contains(target);
      const inPopup = popupRef.current && popupRef.current.contains(target);
      if (!inContainer && !inPopup) {
        setIsOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
      window.addEventListener('scroll', updatePosition, true);
      window.addEventListener('resize', updatePosition);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('resize', updatePosition);
    };
  }, [isOpen, updatePosition]);

  // Notify parent of ISO string change
  const triggerChange = (newIso: string) => {
    if (onChange) {
      onChange({
        target: {
          name,
          value: newIso
        }
      });
    }
  };

  // Handle typing in input: user enters dd/mm/yyyy with auto-slashing
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    // Allow digits and slashes only
    let clean = raw.replace(/[^\d/]/g, '');

    // Auto-insert slash after day and month if user types digits sequentially
    if (clean.length === 2 && !clean.includes('/') && !displayText.endsWith('/')) {
      clean = clean + '/';
    } else if (clean.length === 5 && clean.indexOf('/') === 2 && clean.split('/').length === 2 && !displayText.endsWith('/')) {
      clean = clean + '/';
    }

    if (clean.length > 10) {
      clean = clean.slice(0, 10);
    }

    setDisplayText(clean);

    if (!clean.trim()) {
      setLocalInputError(null);
      onValidityChangeRef.current?.(true);
      triggerChange('');
      return;
    }

    // Check if complete dd/mm/yyyy entered
    const match = clean.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (match) {
      const d = parseInt(match[1], 10);
      const m = parseInt(match[2], 10);
      const y = parseInt(match[3], 10);

      if (!isValidDate(d, m, y)) {
        setLocalInputError('Invalid date (dd/mm/yyyy)');
        onValidityChangeRef.current?.(false);
        return;
      }

      setLocalInputError(null);
      onValidityChangeRef.current?.(true);
      const iso = displayToIsoDate(clean);
      if (iso) {
        triggerChange(iso);
        setViewMonth(m - 1);
        setViewYear(y);
      }
    } else {
      setLocalInputError(null);
      onValidityChangeRef.current?.(false);
    }
  };

  const handleBlur = () => {
    if (!displayText) {
      setLocalInputError(null);
      onValidityChangeRef.current?.(true);
      onBlur?.();
      return;
    }
    const match = displayText.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (!match) {
      setLocalInputError('Please enter a complete date (dd/mm/yyyy)');
      onValidityChangeRef.current?.(false);
      onBlur?.();
      return;
    }
    const d = parseInt(match[1], 10);
    const m = parseInt(match[2], 10);
    const y = parseInt(match[3], 10);
    if (!isValidDate(d, m, y)) {
      setLocalInputError('Invalid date (e.g. 31/02/2026)');
      onValidityChangeRef.current?.(false);
    } else {
      setLocalInputError(null);
      onValidityChangeRef.current?.(true);
      // Format with leading zeroes
      const normalizedDisplay = `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
      setDisplayText(normalizedDisplay);
      const iso = displayToIsoDate(normalizedDisplay);
      if (iso) triggerChange(iso);
    }
    onBlur?.();
  };

  // Calendar click handlers
  const handleSelectDay = (day: number) => {
    const selectedDate = new Date(viewYear, viewMonth, day);
    const iso = formatLocalDateToIso(selectedDate);
    const display = isoToDisplayDate(iso);
    setDisplayText(display);
    setLocalInputError(null);
    onValidityChangeRef.current?.(true);
    triggerChange(iso);
    setIsOpen(false);
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    setDisplayText('');
    setLocalInputError(null);
    onValidityChangeRef.current?.(true);
    triggerChange('');
  };

  const handlePrevMonth = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear(prev => prev - 1);
    } else {
      setViewMonth(prev => prev - 1);
    }
  };

  const handleNextMonth = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear(prev => prev + 1);
    } else {
      setViewMonth(prev => prev + 1);
    }
  };

  const handleToday = (e: React.MouseEvent) => {
    e.stopPropagation();
    const today = new Date();
    const iso = formatLocalDateToIso(today);
    setDisplayText(isoToDisplayDate(iso));
    setViewMonth(today.getMonth());
    setViewYear(today.getFullYear());
    setLocalInputError(null);
    onValidityChangeRef.current?.(true);
    triggerChange(iso);
    setIsOpen(false);
  };

  // Build calendar matrix
  const daysInCurrentMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay(); // 0 is Sunday

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const parsedCurrentValue = parseIsoToLocalDate(value);
  const isSelectedDay = (day: number) => {
    if (!parsedCurrentValue) return false;
    return (
      parsedCurrentValue.getFullYear() === viewYear &&
      parsedCurrentValue.getMonth() === viewMonth &&
      parsedCurrentValue.getDate() === day
    );
  };

  const today = new Date();
  const isTodayDay = (day: number) => {
    return (
      today.getFullYear() === viewYear &&
      today.getMonth() === viewMonth &&
      today.getDate() === day
    );
  };

  const activeError = error || localInputError;

  return (
    <div className="w-full" ref={containerRef}>
      {label && (
        <label htmlFor={inputId} className="block text-[13px] font-medium text-slate-700 mb-1">
          {label} {required && <span className="text-red-500">*</span>}
        </label>
      )}
      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          id={inputId}
          name={name}
          disabled={disabled}
          placeholder={placeholder}
          value={displayText}
          onChange={handleInputChange}
          onFocus={onFocus}
          onClick={() => {
            if (!disabled && openOnClick) setIsOpen(true);
          }}
          onBlur={handleBlur}
          maxLength={10}
          autoComplete="off"
          className={`
            flex h-[40px] w-full rounded-md border border-slate-300 bg-white pl-3 pr-16 py-1.5 text-[14px] font-normal text-slate-900 placeholder:text-slate-400
            focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] focus:border-[#8B0A2B] disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60
            ${activeError ? 'border-red-500 focus:ring-red-500 focus:border-red-500' : ''}
            ${className}
          `}
        />

        <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
          {displayText && !disabled && (
            <button
              type="button"
              onClick={handleClear}
              title="Clear date"
              className="p-1 text-slate-400 hover:text-slate-600 rounded transition"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              if (!disabled) setIsOpen(prev => !prev);
            }}
            title="Open calendar (dd/mm/yyyy)"
            className="p-1 text-slate-500 hover:text-[#8B0A2B] transition disabled:opacity-40"
          >
            <CalendarIcon className="h-4 w-4" />
          </button>
        </div>

        {/* Calendar Popup Dropdown (portaled to document.body to avoid overflow clipping) */}
        {isOpen && !disabled && typeof document !== 'undefined' && createPortal(
          <div
            ref={popupRef}
            style={{ position: 'fixed', top: popupStyle.top, left: popupStyle.left, zIndex: 9999 }}
            className="w-72 bg-white rounded-xl shadow-2xl border border-slate-200 p-3.5 animate-in fade-in duration-100"
          >
            {/* Calendar Header */}
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100">
              <button
                type="button"
                onClick={handlePrevMonth}
                className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-600 transition"
                title="Previous month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-1.5 font-bold text-sm text-slate-800">
                <span>{monthNames[viewMonth]}</span>
                <span>{viewYear}</span>
              </div>

              <button
                type="button"
                onClick={handleNextMonth}
                className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-600 transition"
                title="Next month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Weekdays Header (Sun-Sat) */}
            <div className="grid grid-cols-7 gap-1 text-center mb-1.5">
              {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((wd, i) => (
                <div key={i} className="text-[11px] font-semibold text-slate-400 py-0.5">
                  {wd}
                </div>
              ))}
            </div>

            {/* Days Grid */}
            <div className="grid grid-cols-7 gap-1 text-center">
              {Array.from({ length: firstDayOfWeek }).map((_, i) => (
                <div key={`empty-${i}`} className="h-7 w-7" />
              ))}

              {Array.from({ length: daysInCurrentMonth }).map((_, i) => {
                const dayNumber = i + 1;
                const selected = isSelectedDay(dayNumber);
                const isCurrent = isTodayDay(dayNumber);

                return (
                  <button
                    key={`day-${dayNumber}`}
                    type="button"
                    onClick={() => handleSelectDay(dayNumber)}
                    className={`
                      h-7 w-7 rounded-md text-xs font-medium flex items-center justify-center transition mx-auto
                      ${selected
                        ? 'bg-[#8B0A2B] text-white font-bold shadow-sm'
                        : isCurrent
                        ? 'border border-[#8B0A2B] text-[#8B0A2B] font-semibold hover:bg-[#FFF6E5]'
                        : 'text-slate-700 hover:bg-slate-100'
                      }
                    `}
                  >
                    {dayNumber}
                  </button>
                );
              })}
            </div>

            {/* Calendar Footer: Today & Close */}
            <div className="flex items-center justify-between pt-2.5 mt-2.5 border-t border-slate-100 text-xs">
              <button
                type="button"
                onClick={handleToday}
                className="font-semibold text-[#8B0A2B] hover:underline"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="text-slate-500 hover:text-slate-700 font-medium"
              >
                Close
              </button>
            </div>
          </div>,
          document.body
        )}
      </div>

      {activeError && <p className="mt-1 text-xs text-red-500">{activeError}</p>}
    </div>
  );
}

// Export DateInput as an alias so components importing either work seamlessly
export const DateInput = DatePicker;
