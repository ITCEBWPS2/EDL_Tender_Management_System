import React, { useState, useEffect, useRef } from 'react';
import { Search, AlertTriangle, X, UserPlus, Edit2 } from 'lucide-react';
import { Staff } from '../../utils/types';
import { BecMemberFields, extractStaffUnit, formatBecMember } from '../../utils/becMember';

export type BecSlotKey = 'chairman' | 'member1' | 'member2' | 'member3';
export type BecFieldKey = 'name' | 'designation' | 'unit';

export const BEC_SLOT_CONFIG: Array<{ key: BecSlotKey; label: string; required: boolean }> = [
  { key: 'chairman', label: 'Chairman', required: true },
  { key: 'member1', label: 'Member 1', required: true },
  { key: 'member2', label: 'Member 2', required: true },
  { key: 'member3', label: 'Member 3 (optional)', required: false }
];

function StaffDropdown({
  slotLabel,
  staffList,
  selectedStaffIds,
  disabled,
  onSelect,
  onAddNew
}: {
  slotLabel: string;
  staffList: Staff[];
  selectedStaffIds?: Set<string>;
  disabled?: boolean;
  onSelect: (staff: Staff) => void;
  onAddNew?: () => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isOpen]);

  const filtered = staffList.filter(s => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    const unit = extractStaffUnit(s).toLowerCase();
    return (
      s.name.toLowerCase().includes(q) ||
      (s.designation && s.designation.toLowerCase().includes(q)) ||
      (unit && unit.includes(q)) ||
      (s.email && s.email.toLowerCase().includes(q))
    );
  });

  return (
    <div className="relative" ref={wrapperRef}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setIsOpen(prev => !prev)}
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#8B0A2B]/40 bg-white hover:bg-[#FFF6E5] text-[11px] font-medium text-[#8B0A2B] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        aria-label={`Select from staff for ${slotLabel}`}
      >
        <Search className="w-3 h-3" />
        <span>Select from staff</span>
      </button>

      {isOpen && !disabled && (
        <div className="absolute right-0 mt-1 w-72 bg-white border border-slate-200 rounded-xl shadow-xl z-40 max-h-60 overflow-y-auto divide-y divide-slate-100">
          <div className="p-2 sticky top-0 bg-white border-b border-slate-100 flex items-center gap-2">
            <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search name, designation, unit, email..."
              className="w-full text-xs outline-none bg-transparent"
              autoFocus
            />
          </div>
          {onAddNew && (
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
          )}
          {filtered.length === 0 ? (
            <div className="p-3 text-center text-xs text-slate-400">No matching staff found</div>
          ) : (
            filtered.map(staff => {
              const staffId = staff.id || (staff as any)._id || '';
              const isSelectedElsewhere = Boolean(
                selectedStaffIds && staffId && selectedStaffIds.has(staffId)
              );
              const formatted = formatBecMember({
                name: staff.name,
                designation: staff.designation,
                unit: extractStaffUnit(staff)
              });
              return (
                <button
                  key={staffId || staff.name}
                  type="button"
                  disabled={isSelectedElsewhere}
                  onClick={() => {
                    onSelect(staff);
                    setIsOpen(false);
                    setSearch('');
                  }}
                  className={`w-full p-2.5 text-left text-xs transition-colors ${
                    isSelectedElsewhere
                      ? 'opacity-40 bg-slate-50 cursor-not-allowed'
                      : 'hover:bg-[#FFF6E5]/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-800">{formatted}</span>
                    {isSelectedElsewhere && (
                      <span className="text-[10px] text-slate-400 shrink-0">Already selected</span>
                    )}
                  </div>
                  {staff.email && (
                    <div className="text-[11px] font-mono text-slate-500 truncate mt-0.5">{staff.email}</div>
                  )}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

export interface BecCommitteeFieldsProps {
  slots: Record<BecSlotKey, BecMemberFields>;
  staffList: Staff[];
  onFieldChange: (slotKey: BecSlotKey, field: BecFieldKey, value: string) => void;
  onSelectStaff: (slotKey: BecSlotKey, staff: Staff) => void;
  onClearSlot?: (slotKey: BecSlotKey) => void;
  onAddNewStaff?: (slotKey: BecSlotKey) => void;
  onFixEmail?: (slotKey: BecSlotKey) => void;
  selectedStaffIds?: Set<string>;
  errors?: Partial<Record<BecSlotKey, string>>;
  showEmailRow?: boolean;
  editedSlots?: Partial<Record<BecSlotKey, boolean>>;
  onResetSlotToStaff?: (slotKey: BecSlotKey) => void;
  overriddenFields?: Set<string>;
  section4Bec?: Partial<Record<BecSlotKey, BecMemberFields>>;
  onResetFieldToSection4?: (slotKey: BecSlotKey, field: BecFieldKey) => void;
  requiredSlots?: Partial<Record<BecSlotKey, boolean>>;
  disabled?: boolean;
  title?: string;
  headerRight?: React.ReactNode;
  footerNote?: string;
}

export function BecCommitteeFields({
  slots,
  staffList,
  onFieldChange,
  onSelectStaff,
  onClearSlot,
  onAddNewStaff,
  onFixEmail,
  selectedStaffIds,
  errors = {},
  showEmailRow = false,
  editedSlots = {},
  onResetSlotToStaff,
  overriddenFields,
  section4Bec,
  onResetFieldToSection4,
  requiredSlots,
  disabled = false,
  title,
  headerRight,
  footerNote
}: BecCommitteeFieldsProps) {
  return (
    <div className="space-y-3">
      {(title || headerRight) && (
        <div className="flex items-center justify-between gap-2">
          {title ? (
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">{title}</h3>
          ) : (
            <span />
          )}
          {headerRight}
        </div>
      )}

      {BEC_SLOT_CONFIG.map(slotCfg => {
        const slot = slots[slotCfg.key] || {};
        const nameVal = slot.name || '';
        const desigVal = slot.designation || '';
        const unitVal = slot.unit || '';
        const emailVal = slot.email || '';
        const isRequired = requiredSlots?.[slotCfg.key] ?? slotCfg.required;
        const formattedMember = formatBecMember({
          name: nameVal,
          designation: desigVal,
          unit: unitVal
        });
        const missingDesig = Boolean(nameVal.trim() && !desigVal.trim());
        const missingUnit = Boolean(nameVal.trim() && !unitVal.trim());
        const slotError = errors[slotCfg.key];
        const isEdited = Boolean(editedSlots[slotCfg.key]);
        const s4Slot = section4Bec?.[slotCfg.key];

        return (
          <div
            key={slotCfg.key}
            className={`p-3 rounded-lg border space-y-2 bg-slate-50/50 ${
              slotError ? 'border-red-300 bg-red-50/20' : 'border-slate-200/90'
            }`}
            data-testid={`bec-slot-${slotCfg.key}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="text-xs font-semibold text-slate-700">
                  {slotCfg.label} {isRequired && <span className="text-red-500">*</span>}
                </span>
                {formattedMember && (
                  <span
                    data-testid={`bec-slot-formatted-${slotCfg.key}`}
                    className="inline-flex items-center px-2 py-0.5 rounded bg-[#FFF6E5] border border-[#FFE08A] text-[#7A5600] text-[11px] font-medium truncate max-w-full"
                  >
                    {formattedMember}
                  </span>
                )}
                {isEdited && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200 text-[10px] font-semibold">
                      Edited
                    </span>
                    {onResetSlotToStaff && !disabled && (
                      <button
                        type="button"
                        onClick={() => onResetSlotToStaff(slotCfg.key)}
                        className="text-[11px] font-medium text-[#8B0A2B] hover:underline"
                      >
                        Reset to staff record
                      </button>
                    )}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <StaffDropdown
                  slotLabel={slotCfg.label}
                  staffList={staffList}
                  selectedStaffIds={selectedStaffIds}
                  disabled={disabled}
                  onSelect={staff => onSelectStaff(slotCfg.key, staff)}
                  onAddNew={onAddNewStaff ? () => onAddNewStaff(slotCfg.key) : undefined}
                />
                {onClearSlot && nameVal.trim() && !disabled && (
                  <button
                    type="button"
                    onClick={() => onClearSlot(slotCfg.key)}
                    className="p-1 text-slate-400 hover:text-slate-600 rounded hover:bg-slate-200/60 transition"
                    title={`Clear ${slotCfg.label}`}
                    aria-label={`Clear ${slotCfg.label}`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {/* Name */}
              <div>
                <div className="flex items-center justify-between gap-1 mb-1">
                  <label className="block text-[11px] font-medium text-slate-600">
                    Name {isRequired && <span className="text-red-500">*</span>}
                  </label>
                  {overriddenFields?.has(`${slotCfg.key}.name`) && s4Slot && onResetFieldToSection4 && (
                    <button
                      type="button"
                      onClick={() => onResetFieldToSection4(slotCfg.key, 'name')}
                      className="text-[10px] font-medium text-[#8B0A2B] hover:underline"
                    >
                      Reset to Section 4
                    </button>
                  )}
                </div>
                <input
                  id={`bec-${slotCfg.key}-name`}
                  type="text"
                  disabled={disabled}
                  value={nameVal}
                  onChange={e => onFieldChange(slotCfg.key, 'name', e.target.value)}
                  placeholder={slotCfg.key === 'member3' ? 'Leave empty if none' : 'Enter name'}
                  className={`w-full px-2.5 py-1.5 bg-white border rounded-md text-xs focus:ring-2 focus:ring-[#8B0A2B] focus:outline-none disabled:bg-slate-100 disabled:cursor-not-allowed ${
                    slotError && !nameVal.trim() ? 'border-red-400 bg-red-50/40' : 'border-slate-300'
                  }`}
                />
              </div>

              {/* Designation */}
              <div>
                <div className="flex items-center justify-between gap-1 mb-1">
                  <label className="block text-[11px] font-medium text-slate-600">
                    Designation
                  </label>
                  {overriddenFields?.has(`${slotCfg.key}.designation`) && s4Slot && onResetFieldToSection4 && (
                    <button
                      type="button"
                      onClick={() => onResetFieldToSection4(slotCfg.key, 'designation')}
                      className="text-[10px] font-medium text-[#8B0A2B] hover:underline"
                    >
                      Reset to Section 4
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  disabled={disabled}
                  value={desigVal}
                  onChange={e => onFieldChange(slotCfg.key, 'designation', e.target.value)}
                  placeholder="e.g. Chief Engineer"
                  className={`w-full px-2.5 py-1.5 bg-white border rounded-md text-xs focus:outline-none focus:ring-2 disabled:bg-slate-100 disabled:cursor-not-allowed ${
                    missingDesig
                      ? 'border-amber-400 focus:ring-amber-500'
                      : 'border-slate-300 focus:ring-[#8B0A2B]'
                  }`}
                />
              </div>

              {/* Unit */}
              <div>
                <div className="flex items-center justify-between gap-1 mb-1">
                  <label className="block text-[11px] font-medium text-slate-600">
                    Unit
                  </label>
                  {overriddenFields?.has(`${slotCfg.key}.unit`) && s4Slot && onResetFieldToSection4 && (
                    <button
                      type="button"
                      onClick={() => onResetFieldToSection4(slotCfg.key, 'unit')}
                      className="text-[10px] font-medium text-[#8B0A2B] hover:underline"
                    >
                      Reset to Section 4
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  disabled={disabled}
                  value={unitVal}
                  onChange={e => onFieldChange(slotCfg.key, 'unit', e.target.value)}
                  placeholder="e.g. Homagama"
                  className={`w-full px-2.5 py-1.5 bg-white border rounded-md text-xs focus:outline-none focus:ring-2 disabled:bg-slate-100 disabled:cursor-not-allowed ${
                    missingUnit
                      ? 'border-amber-400 focus:ring-amber-500'
                      : 'border-slate-300 focus:ring-[#8B0A2B]'
                  }`}
                />
              </div>
            </div>

            {(missingDesig || missingUnit) && (
              <span className="text-[11px] text-amber-700 flex items-center gap-1 font-medium">
                <AlertTriangle className="w-3 h-3 shrink-0 text-amber-500" />
                Designation/unit missing in staff record, please enter it
              </span>
            )}

            {showEmailRow && nameVal.trim() && (
              <div className="flex items-center gap-2 pt-0.5">
                {emailVal.trim() ? (
                  <span className="text-[11px] font-mono text-slate-600">{emailVal}</span>
                ) : (
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] text-amber-700 font-medium">
                      No verified email, notification will not be sent to this member
                    </span>
                    {slot.staffId && onFixEmail && !disabled && (
                      <button
                        type="button"
                        onClick={() => onFixEmail(slotCfg.key)}
                        className="inline-flex items-center gap-0.5 text-[11px] text-[#8B0A2B] hover:underline font-medium"
                      >
                        <Edit2 className="w-2.5 h-2.5" /> Add email
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {slotError && <p className="text-xs text-red-600">{slotError}</p>}
          </div>
        );
      })}

      {footerNote && <p className="text-[11px] text-slate-500 italic">{footerNote}</p>}
    </div>
  );
}
