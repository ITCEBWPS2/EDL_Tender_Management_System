import { useState, useEffect, useMemo, useRef } from 'react';
import { Search, AlertTriangle, UserPlus, X, Edit2 } from 'lucide-react';
import { Staff } from '../../utils/types';
import { validateEdlEmail } from '../../utils/edlEmailHelper';
import { extractStaffUnit, formatBecMember } from '../../utils/becMember';

export interface MemberSlot {
  staffId: string;
  name: string;
  designation: string;
  unit?: string;
  email: string;
}

interface BecMemberPickerProps {
  label: string;
  slot: MemberSlot;
  isRequired?: boolean;
  staffList: Staff[];
  selectedIdentifiers: Set<string>;
  error?: string;
  onSelect: (staff: Staff) => void;
  onClear: () => void;
  onAddNew: () => void;
  onFixEmail: () => void;
  disabled?: boolean;
}

export function BecMemberPicker({
  label,
  slot,
  isRequired = false,
  staffList,
  selectedIdentifiers,
  error,
  onSelect,
  onClear,
  onAddNew,
  onFixEmail,
  disabled = false
}: BecMemberPickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const wrapperRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredStaff = useMemo(() => {
    const q = search.trim().toLowerCase();
    return staffList.filter(s => {
      const unit = extractStaffUnit(s).toLowerCase();
      const matchSearch =
        !q ||
        s.name.toLowerCase().includes(q) ||
        (s.email && s.email.toLowerCase().includes(q)) ||
        (s.designation && s.designation.toLowerCase().includes(q)) ||
        (unit && unit.includes(q));
      return matchSearch;
    });
  }, [staffList, search]);

  const hasSelected = Boolean(slot.name);
  const hasNoEmail = hasSelected && (!slot.email || !slot.email.trim());
  const formattedSelected = formatBecMember(slot);

  return (
    <div className="space-y-1 relative" ref={wrapperRef}>
      <label className="block text-[13px] font-medium text-slate-700">
        {label} {isRequired && <span className="text-red-500">*</span>}
      </label>

      {hasSelected ? (
        <div
          className={`p-2.5 rounded-lg border flex items-center justify-between gap-2 bg-slate-50 ${
            hasNoEmail ? 'border-amber-300 bg-amber-50/40' : 'border-slate-200'
          }`}
        >
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-semibold text-xs text-slate-800">{formattedSelected}</span>
            </div>
            <div className="flex items-center gap-2 mt-0.5">
              {slot.email ? (
                <span className="text-[11px] text-slate-500 font-mono truncate">{slot.email}</span>
              ) : (
                <div className="flex items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700">
                    <AlertTriangle className="w-3 h-3 text-amber-500" />
                    No email
                  </span>
                  {!disabled && (
                    <button
                      type="button"
                      onClick={onFixEmail}
                      className="inline-flex items-center gap-0.5 text-[10px] text-blue-600 hover:text-blue-800 underline font-medium"
                    >
                      <Edit2 className="w-2.5 h-2.5" /> Add email
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
          {!disabled && (
            <button
              type="button"
              onClick={onClear}
              className="text-slate-400 hover:text-slate-600 p-1 rounded hover:bg-slate-200/60 transition"
              title="Clear member"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      ) : (
        <div className="relative">
          <button
            type="button"
            disabled={disabled}
            onClick={() => !disabled && setIsOpen(!isOpen)}
            className={`w-full px-3 py-2 text-left text-xs bg-white border rounded-lg shadow-sm flex items-center justify-between text-slate-500 hover:border-slate-400 transition ${
              disabled ? 'opacity-60 cursor-not-allowed bg-slate-100' : ''
            } ${error ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-300'}`}
          >
            <span>Select a staff member...</span>
            <Search className="w-3.5 h-3.5 text-slate-400" />
          </button>

          {isOpen && !disabled && (
            <div className="absolute left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-xl z-30 max-h-56 overflow-y-auto divide-y divide-slate-100">
              <div className="p-2 sticky top-0 bg-white border-b border-slate-100 flex items-center gap-2">
                <Search className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search staff by name, designation, unit, or email..."
                  className="w-full text-xs outline-none bg-transparent"
                  autoFocus
                />
              </div>

              {/* + New member option */}
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onAddNew();
                }}
                className="w-full p-2.5 text-left text-xs text-[#8B0A2B] hover:bg-[#FFF6E5] flex items-center gap-2 font-semibold transition"
              >
                <UserPlus className="w-3.5 h-3.5" />
                + New member (Add to Staff list)
              </button>

              {filteredStaff.length === 0 ? (
                <div className="p-3 text-center text-xs text-slate-400">
                  No staff members match search
                </div>
              ) : (
                filteredStaff.map((staff) => {
                  const staffId = staff.id || (staff as any)._id;
                  const isAlreadySelected =
                    selectedIdentifiers.has(staffId) ||
                    selectedIdentifiers.has(staff.name.trim().toLowerCase());
                  const staffEmail = staff.email ? staff.email.trim() : '';
                  const hasEmail = Boolean(staffEmail);
                  const emailCheck = hasEmail ? validateEdlEmail(staffEmail, { requireEdlDomain: true }) : null;
                  const isNonEdl = hasEmail && !emailCheck?.isEdlDomain;

                  return (
                    <button
                      key={staffId}
                      type="button"
                      disabled={isAlreadySelected}
                      onClick={() => {
                        onSelect(staff);
                        setIsOpen(false);
                        setSearch('');
                      }}
                      className={`w-full p-2.5 text-left text-xs transition flex items-start justify-between gap-2 ${
                        isAlreadySelected
                          ? 'opacity-40 bg-slate-50 cursor-not-allowed'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-semibold text-slate-800">
                            {formatBecMember({
                              name: staff.name,
                              designation: staff.designation,
                              unit: extractStaffUnit(staff)
                            })}
                          </span>
                          {!hasEmail && (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                              Missing Email
                            </span>
                          )}
                          {isNonEdl && (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
                              Non-EDL Domain
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-mono mt-0.5 truncate">
                          {staffEmail ? (
                            <span className={isNonEdl ? 'text-rose-600 font-semibold' : 'text-slate-500'}>{staffEmail}</span>
                          ) : (
                            <span className="text-amber-600 font-sans italic text-[10px]">No email registered on staff record</span>
                          )}
                        </div>
                      </div>
                      {isAlreadySelected && (
                        <span className="text-[10px] text-slate-400 flex-shrink-0">Already selected</span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>
      )}

      {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
    </div>
  );
}
