import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Search, ChevronDown, X, Check, Loader2 } from 'lucide-react';

export interface ComboboxOption {
  id: string;
  label: string;
  subtitle?: string;
  tag?: string;
  [key: string]: any;
}

export interface SearchableSelectProps {
  label?: string;
  value: string;
  onChange: (val: string) => void;
  options: ComboboxOption[];
  placeholder?: string;
  allLabel?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  isLoading?: boolean;
  className?: string;
  disabled?: boolean;
}

export function SearchableSelect({
  label = 'Tender',
  value,
  onChange,
  options,
  placeholder = 'All Tenders',
  allLabel = 'All Tenders',
  searchPlaceholder = 'Search tender number or description...',
  emptyText = 'No tenders found',
  isLoading = false,
  className = '',
  disabled = false
}: SearchableSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState<number>(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  // Debounce search query by 150ms
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedQuery(searchQuery);
    }, 150);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // Autofocus search input when dropdown opens
  useEffect(() => {
    if (isOpen) {
      setActiveIndex(-1);
      setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
    } else {
      setSearchQuery('');
      setDebouncedQuery('');
    }
  }, [isOpen]);

  // Filter options live
  const filteredOptions = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    if (!q) return options;

    return options.filter(opt => {
      const matchLabel = opt.label?.toLowerCase().includes(q);
      const matchSub = opt.subtitle?.toLowerCase().includes(q);
      const matchTag = opt.tag?.toLowerCase().includes(q);
      const matchPl = opt.plCode?.toLowerCase().includes(q);
      return matchLabel || matchSub || matchTag || matchPl;
    });
  }, [options, debouncedQuery]);

  // Selected item display
  const selectedOption = useMemo(() => {
    return options.find(opt => opt.id === value);
  }, [options, value]);

  // Highlight matched substrings
  const highlightMatch = (text?: string, query?: string) => {
    if (!text) return null;
    if (!query) return text;

    const regex = new RegExp(`(${query.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&')})`, 'gi');
    const parts = text.split(regex);

    return parts.map((part, i) =>
      regex.test(part) ? (
        <span key={i} className="bg-amber-100 text-amber-900 font-bold px-0.5 rounded">
          {part}
        </span>
      ) : (
        part
      )
    );
  };

  const handleSelect = (optionId: string) => {
    onChange(optionId);
    setIsOpen(false);
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange('');
    setIsOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        setIsOpen(true);
      }
      return;
    }

    // List navigation: index 0 is "All", index 1..N are filteredOptions
    const totalItems = filteredOptions.length + 1;

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setActiveIndex(prev => (prev + 1 < totalItems ? prev + 1 : 0));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setActiveIndex(prev => (prev - 1 >= 0 ? prev - 1 : totalItems - 1));
        break;
      case 'Enter':
        e.preventDefault();
        if (activeIndex === 0) {
          handleSelect('');
        } else if (activeIndex > 0 && activeIndex <= filteredOptions.length) {
          handleSelect(filteredOptions[activeIndex - 1].id);
        }
        break;
      case 'Escape':
      case 'Tab':
        setIsOpen(false);
        break;
      default:
        break;
    }
  };

  // Scroll active item into view
  useEffect(() => {
    if (activeIndex >= 0 && listRef.current) {
      const activeEl = listRef.current.children[activeIndex] as HTMLElement;
      if (activeEl) {
        activeEl.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [activeIndex]);

  return (
    <div className={`space-y-1.5 relative ${className}`} ref={containerRef}>
      {label && (
        <label className="block text-xs font-semibold text-slate-600">
          {label}
        </label>
      )}

      {/* Combobox Trigger Button */}
      <div
        role="combobox"
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        tabIndex={disabled ? -1 : 0}
        onClick={() => !disabled && setIsOpen(!isOpen)}
        onKeyDown={handleKeyDown}
        className={`w-full h-10 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg flex items-center justify-between gap-2 cursor-pointer transition-all select-none ${
          disabled
            ? 'opacity-60 cursor-not-allowed bg-slate-50'
            : isOpen
            ? 'border-[#8B0A2B] ring-2 ring-[#8B0A2B]/20'
            : 'hover:border-slate-400 focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] focus:border-transparent'
        }`}
      >
        <span className={`truncate ${selectedOption ? 'font-medium text-slate-800' : 'text-slate-700'}`}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>

        <div className="flex items-center gap-1.5 shrink-0">
          {value && !disabled && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Clear selection"
              className="p-1 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <ChevronDown
            className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
              isOpen ? 'rotate-180 text-[#8B0A2B]' : ''
            }`}
          />
        </div>
      </div>

      {/* Dropdown Menu Panel */}
      {isOpen && (
        <div className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-white rounded-xl shadow-xl border border-slate-200 overflow-hidden animate-in fade-in-50 zoom-in-95 duration-150">
          {/* Search Header Input */}
          <div className="p-2.5 border-b border-slate-100 bg-slate-50/50 flex items-center gap-2">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={searchPlaceholder}
              className="w-full bg-transparent text-xs text-slate-800 placeholder-slate-400 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="p-0.5 rounded text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Options List */}
          <ul
            ref={listRef}
            role="listbox"
            className="max-h-[260px] overflow-y-auto divide-y divide-slate-50 py-1"
          >
            {/* First default option: All */}
            <li
              role="option"
              aria-selected={!value}
              onClick={() => handleSelect('')}
              className={`px-3.5 py-2.5 cursor-pointer text-xs flex items-center justify-between gap-2 transition-colors ${
                !value
                  ? 'bg-[#FFF6E5] text-[#8B0A2B] font-bold'
                  : activeIndex === 0
                  ? 'bg-slate-100 text-slate-900'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span>{allLabel}</span>
              {!value && <Check className="w-4 h-4 text-[#8B0A2B] shrink-0" />}
            </li>

            {isLoading ? (
              <li className="px-4 py-8 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-[#8B0A2B]" />
                <span>Loading tenders...</span>
              </li>
            ) : filteredOptions.length === 0 ? (
              <li className="px-4 py-8 text-center text-xs text-slate-400">
                {emptyText}
              </li>
            ) : (
              filteredOptions.map((opt, idx) => {
                const itemIdx = idx + 1;
                const isSelected = value === opt.id;
                const isItemActive = activeIndex === itemIdx;

                return (
                  <li
                    key={opt.id}
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelect(opt.id)}
                    className={`px-3.5 py-2.5 cursor-pointer text-xs transition-colors flex items-center justify-between gap-3 ${
                      isSelected
                        ? 'bg-[#FFF6E5] text-[#8B0A2B]'
                        : isItemActive
                        ? 'bg-slate-100 text-slate-900'
                        : 'text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`font-semibold ${isSelected ? 'text-[#8B0A2B]' : 'text-slate-900'}`}>
                          {highlightMatch(opt.label, debouncedQuery)}
                        </span>
                        {opt.plCode && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-mono">
                            PL: {highlightMatch(opt.plCode, debouncedQuery)}
                          </span>
                        )}
                        {opt.tag && (
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-50 text-amber-800 border border-amber-200">
                            {highlightMatch(opt.tag, debouncedQuery)}
                          </span>
                        )}
                      </div>
                      {opt.subtitle && (
                        <p className="text-[11px] text-slate-500 truncate mt-0.5">
                          {highlightMatch(opt.subtitle, debouncedQuery)}
                        </p>
                      )}
                    </div>
                    {isSelected && (
                      <Check className="w-4 h-4 text-[#8B0A2B] shrink-0" />
                    )}
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}

export default SearchableSelect;
