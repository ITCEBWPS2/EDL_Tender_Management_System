import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Plus, X, Search, AlertTriangle, UserPlus, Mail, Edit2 } from 'lucide-react';
import { Button } from './Button';
import { Input } from './Input';
import { BidOpeningCommittee, Staff } from '../../utils/types';
import { apiFetch } from '../../utils/api';
import { buildEdlEmail, validateEdlEmail, getEdlDomain } from '../../utils/edlEmailHelper';

interface AddCommitteeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCommitteeAdded: (newCommittee: BidOpeningCommittee) => void;
}

interface MemberSlot {
  staffId: string;
  name: string;
  designation: string;
  email: string;
}

export function AddCommitteeModal({
  isOpen,
  onClose,
  onCommitteeAdded
}: AddCommitteeModalProps) {
  const [committeeNumber, setCommitteeNumber] = useState('');
  const [chairman, setChairman] = useState<MemberSlot>({ staffId: '', name: '', designation: '', email: '' });
  const [member1, setMember1] = useState<MemberSlot>({ staffId: '', name: '', designation: '', email: '' });
  const [member2, setMember2] = useState<MemberSlot>({ staffId: '', name: '', designation: '', email: '' });
  const [member3, setMember3] = useState<MemberSlot>({ staffId: '', name: '', designation: '', email: '' });
  const [additionalMembers, setAdditionalMembers] = useState<MemberSlot[]>([]);

  const [staffList, setStaffList] = useState<Staff[]>([]);
  const [_isLoadingStaff, setIsLoadingStaff] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  // Quick inline creation modal
  const [inlineNewModalFor, setInlineNewModalFor] = useState<string | null>(null); // 'chairman' | 'member1' | 'member2' | 'member3' | 'additional_X'
  const [newName, setNewName] = useState('');
  const [newDesignation, setNewDesignation] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [emailManuallyEdited, setEmailManuallyEdited] = useState(false);
  const [existingStaffMatch, setExistingStaffMatch] = useState<Staff | null>(null);
  const [newPhone, setNewPhone] = useState('');
  const [newMemberErrors, setNewMemberErrors] = useState<Record<string, string>>({});
  const [isSavingNewMember, setIsSavingNewMember] = useState(false);

  // Inline email editing for a member with missing email
  const [editingEmailFor, setEditingEmailFor] = useState<{ slotKey: string; staffId: string; currentEmail: string } | null>(null);
  const [inlineEmailInput, setInlineEmailInput] = useState('');
  const [inlineEmailError, setInlineEmailError] = useState<string | null>(null);
  const [isUpdatingEmail, setIsUpdatingEmail] = useState(false);

  // Fetch staff list whenever modal opens
  useEffect(() => {
    if (!isOpen) return;
    const fetchStaff = async () => {
      setIsLoadingStaff(true);
      try {
        const res = await apiFetch('/api/staff');
        if (res.ok) {
          const data = await res.json();
          const items: Staff[] = Array.isArray(data) ? data : (data.staff || []);
          setStaffList(items);
        }
      } catch (err) {
        console.error('Failed to load staff list:', err);
      } finally {
        setIsLoadingStaff(false);
      }
    };
    fetchStaff();
  }, [isOpen]);

  if (!isOpen) return null;

  // Set of selected staff IDs or names across all slots to prevent duplicate selection
  const selectedIdentifiers = new Set<string>();
  const allCurrentSlots = [
    { key: 'chairman', val: chairman },
    { key: 'member1', val: member1 },
    { key: 'member2', val: member2 },
    { key: 'member3', val: member3 },
    ...additionalMembers.map((m, idx) => ({ key: `additional_${idx}`, val: m }))
  ];

  allCurrentSlots.forEach(s => {
    if (s.val.staffId) selectedIdentifiers.add(s.val.staffId);
    else if (s.val.name) selectedIdentifiers.add(s.val.name.trim().toLowerCase());
  });

  const handleSelectStaff = (slotKey: string, staff: Staff) => {
    const slotData: MemberSlot = {
      staffId: staff.id || (staff as any)._id,
      name: staff.name,
      designation: staff.designation || '',
      email: staff.email || ''
    };

    if (slotKey === 'chairman') setChairman(slotData);
    else if (slotKey === 'member1') setMember1(slotData);
    else if (slotKey === 'member2') setMember2(slotData);
    else if (slotKey === 'member3') setMember3(slotData);
    else if (slotKey.startsWith('additional_')) {
      const idx = parseInt(slotKey.replace('additional_', ''), 10);
      setAdditionalMembers(prev => {
        const updated = [...prev];
        updated[idx] = slotData;
        return updated;
      });
    }

    // Clear error for that slot
    setErrors(prev => {
      const next = { ...prev };
      delete next[slotKey];
      delete next.general;
      return next;
    });
  };

  const handleClearSlot = (slotKey: string) => {
    const emptySlot: MemberSlot = { staffId: '', name: '', designation: '', email: '' };
    if (slotKey === 'chairman') setChairman(emptySlot);
    else if (slotKey === 'member1') setMember1(emptySlot);
    else if (slotKey === 'member2') setMember2(emptySlot);
    else if (slotKey === 'member3') setMember3(emptySlot);
    else if (slotKey.startsWith('additional_')) {
      const idx = parseInt(slotKey.replace('additional_', ''), 10);
      setAdditionalMembers(prev => prev.filter((_, i) => i !== idx));
    }
  };

  // Quick Inline New Member submit
  const handleSaveInlineNewMember = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!newName.trim()) errs.name = 'Full Name is required';
    if (!newEmail.trim()) {
      errs.email = 'Email address is required';
    } else {
      const emailCheck = validateEdlEmail(newEmail.trim());
      if (!emailCheck.valid) {
        errs.email = emailCheck.error || 'Invalid email address';
      }
    }

    if (Object.keys(errs).length > 0) {
      setNewMemberErrors(errs);
      return;
    }

    setIsSavingNewMember(true);
    setNewMemberErrors({});
    try {
      const res = await apiFetch('/api/staff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newName.trim(),
          email: newEmail.trim().toLowerCase(),
          designation: newDesignation.trim(),
          phone: newPhone.trim(),
          source: 'committee'
        })
      });

      const data = await res.json();
      if (!res.ok) {
        if (res.status === 409 && data.existingStaff) {
          setExistingStaffMatch(data.existingStaff);
        }
        throw new Error(data.message || 'Failed to save new staff member');
      }

      const createdStaff: Staff = {
        id: data._id || data.id,
        name: data.name,
        email: data.email || '',
        designation: data.designation || '',
        area: data.area || ''
      };

      // Add to local staff list
      setStaffList(prev => [createdStaff, ...prev.filter(s => (s.id || (s as any)._id) !== createdStaff.id)]);

      // Assign to current slot
      if (inlineNewModalFor) {
        handleSelectStaff(inlineNewModalFor, createdStaff);
      }

      // Close inline modal and reset
      setInlineNewModalFor(null);
      setNewName('');
      setNewDesignation('');
      setNewEmail('');
      setNewPhone('');
      setEmailManuallyEdited(false);
      setExistingStaffMatch(null);
    } catch (err: any) {
      setNewMemberErrors(prev => ({ ...prev, general: err.message || 'Failed to save member' }));
    } finally {
      setIsSavingNewMember(false);
    }
  };

  // Inline email update for existing member
  const handleSaveInlineEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inlineEmailInput.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inlineEmailInput.trim())) {
      setInlineEmailError('Please enter a valid email address');
      return;
    }

    if (!editingEmailFor || !editingEmailFor.staffId) {
      setInlineEmailError('Staff ID missing');
      return;
    }

    setIsUpdatingEmail(true);
    setInlineEmailError(null);
    try {
      const cleanEmail = inlineEmailInput.trim().toLowerCase();
      const res = await apiFetch(`/api/staff/${editingEmailFor.staffId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Failed to update email');
      }

      // Update staff list
      setStaffList(prev => prev.map(s => ((s.id || (s as any)._id) === editingEmailFor.staffId ? { ...s, email: cleanEmail } : s)));

      // Update the slot state
      const slotKey = editingEmailFor.slotKey;
      if (slotKey === 'chairman') setChairman(prev => ({ ...prev, email: cleanEmail }));
      else if (slotKey === 'member1') setMember1(prev => ({ ...prev, email: cleanEmail }));
      else if (slotKey === 'member2') setMember2(prev => ({ ...prev, email: cleanEmail }));
      else if (slotKey === 'member3') setMember3(prev => ({ ...prev, email: cleanEmail }));
      else if (slotKey.startsWith('additional_')) {
        const idx = parseInt(slotKey.replace('additional_', ''), 10);
        setAdditionalMembers(prev => {
          const updated = [...prev];
          if (updated[idx]) updated[idx] = { ...updated[idx], email: cleanEmail };
          return updated;
        });
      }

      setEditingEmailFor(null);
      setInlineEmailInput('');
    } catch (err: any) {
      setInlineEmailError(err.message || 'Failed to update email');
    } finally {
      setIsUpdatingEmail(false);
    }
  };

  // Main Committee Form Submission
  const validate = () => {
    const errs: Record<string, string> = {};

    if (!committeeNumber.trim()) {
      errs.committeeNumber = 'Committee Number is required';
    }

    if (!chairman.name.trim()) {
      errs.chairman = 'Chairman is required';
    } else if (!chairman.email || !chairman.email.trim()) {
      errs.chairman = `Add an email for Chairman (${chairman.name})`;
    }

    if (!member1.name.trim()) {
      errs.member1 = 'Member 1 is required';
    } else if (!member1.email || !member1.email.trim()) {
      errs.member1 = `Add an email for Member 1 (${member1.name})`;
    }

    if (!member2.name.trim()) {
      errs.member2 = 'Member 2 is required';
    } else if (!member2.email || !member2.email.trim()) {
      errs.member2 = `Add an email for Member 2 (${member2.name})`;
    }

    if (member3.name.trim() && (!member3.email || !member3.email.trim())) {
      errs.member3 = `Add an email for Member 3 (${member3.name})`;
    }

    additionalMembers.forEach((addM, idx) => {
      if (addM.name.trim() && (!addM.email || !addM.email.trim())) {
        errs[`additional_${idx}`] = `Add an email for Additional Member (${addM.name})`;
      }
    });

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);

    if (!validate()) return;

    setIsSubmitting(true);
    try {
      const payload = {
        committeeNumber: committeeNumber.trim(),
        chairman: chairman.name.trim(),
        chairmanStaffId: chairman.staffId || undefined,
        member1: member1.name.trim(),
        member1StaffId_actual: member1.staffId || undefined,
        member2: member2.name.trim(),
        member2StaffId_actual: member2.staffId || undefined,
        member3: member3.name.trim() || undefined,
        member3StaffId_actual: member3.staffId || undefined,
        additionalMembers: additionalMembers.map(m => m.name.trim()).filter(Boolean),
        additionalMembersStaffIds: additionalMembers.map(m => m.staffId).filter(Boolean)
      };

      const res = await apiFetch('/api/committees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || 'Failed to create committee');
      }

      onCommitteeAdded(data);
      onClose();
    } catch (err: any) {
      console.error('Add committee error:', err);
      setServerError(err.message || 'Failed to create committee');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Helper component to render searchable staff selector for a slot
  const renderStaffSelector = (
    label: string,
    slotKey: string,
    slot: MemberSlot,
    isRequired: boolean = true
  ) => {
    return (
      <MemberPickerInput
        label={label}
        slotKey={slotKey}
        slot={slot}
        isRequired={isRequired}
        staffList={staffList}
        selectedIdentifiers={selectedIdentifiers}
        error={errors[slotKey]}
        onSelect={(staff) => handleSelectStaff(slotKey, staff)}
        onClear={() => handleClearSlot(slotKey)}
        onAddNew={() => {
          setInlineNewModalFor(slotKey);
          setNewName('');
          setNewDesignation('');
          setNewEmail('');
          setNewPhone('');
          setNewMemberErrors({});
        }}
        onFixEmail={() => {
          setEditingEmailFor({
            slotKey,
            staffId: slot.staffId,
            currentEmail: slot.email || ''
          });
          setInlineEmailInput(slot.email || '');
          setInlineEmailError(null);
        }}
      />
    );
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 space-y-5 animate-in fade-in zoom-in-95 duration-150 relative max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 sticky top-0 bg-white z-10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#FFF6E5] text-[#8B0A2B] flex items-center justify-center flex-shrink-0">
              <Plus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900 leading-tight">Add New Committee</h3>
              <p className="text-xs text-slate-500">Assign members with verified emails for BEC notification</p>
            </div>
          </div>
          <button
            onClick={onClose}
            type="button"
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {serverError && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-600 rounded-lg text-sm">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Input
              label="Committee Number *"
              placeholder="e.g. WPSII/T/2026/001"
              value={committeeNumber}
              onChange={(e) => setCommitteeNumber(e.target.value)}
              error={errors.committeeNumber}
              autoFocus
            />
          </div>

          {/* Chairman */}
          {renderStaffSelector('Chairman', 'chairman', chairman, true)}

          {/* Member 1 & Member 2 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {renderStaffSelector('Member 1', 'member1', member1, true)}
            {renderStaffSelector('Member 2', 'member2', member2, true)}
          </div>

          {/* Member 3 (Optional) */}
          {renderStaffSelector('Member 3 (Optional)', 'member3', member3, false)}

          {/* Additional Members */}
          {additionalMembers.map((addM, idx) => (
            <div key={idx} className="relative">
              {renderStaffSelector(`Additional Member ${idx + 1}`, `additional_${idx}`, addM, false)}
            </div>
          ))}

          {/* Button to add extra members */}
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setAdditionalMembers(prev => [...prev, { staffId: '', name: '', designation: '', email: '' }])}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8B0A2B] hover:text-[#A50D32] hover:underline"
            >
              <Plus className="w-4 h-4" /> Add additional member
            </button>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              isLoading={isSubmitting}
            >
              Save Committee
            </Button>
          </div>
        </form>
      </div>

      {/* Inline New Member Creation Modal */}
      {inlineNewModalFor && (
        <div className="fixed inset-0 z-60 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-[#8B0A2B]" />
                <h4 className="text-base font-bold text-slate-800">Add New Staff Member</h4>
              </div>
              <button
                type="button"
                onClick={() => setInlineNewModalFor(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {newMemberErrors.general && (
              <div className="p-2.5 bg-red-50 text-red-600 rounded text-xs space-y-1.5">
                <div>{newMemberErrors.general}</div>
                {existingStaffMatch && (
                  <button
                    type="button"
                    onClick={() => {
                      if (inlineNewModalFor) {
                        handleSelectStaff(inlineNewModalFor, existingStaffMatch);
                      }
                      setInlineNewModalFor(null);
                      setExistingStaffMatch(null);
                      setNewName(''); setNewEmail(''); setNewDesignation(''); setNewPhone('');
                    }}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#8B0A2B] bg-[#FFF6E5] px-2.5 py-1 rounded hover:underline"
                  >
                    Select existing staff "{existingStaffMatch.name}" instead
                  </button>
                )}
              </div>
            )}

            <form onSubmit={handleSaveInlineNewMember} className="space-y-3">
              <Input
                label="Full Name *"
                placeholder="e.g. Eng. Nimal Perera"
                value={newName}
                onChange={(e) => {
                  const val = e.target.value;
                  setNewName(val);
                  if (!emailManuallyEdited) {
                    const suggested = buildEdlEmail(val);
                    setNewEmail(suggested.email);
                  }
                  if (newMemberErrors.name) {
                    setNewMemberErrors(prev => { const n = { ...prev }; delete n.name; return n; });
                  }
                }}
                error={newMemberErrors.name}
                autoFocus
              />
              <div>
                <Input
                  label="Email Address *"
                  type="email"
                  placeholder={`e.g. nimal.perera@${getEdlDomain()}`}
                  value={newEmail}
                  onChange={(e) => {
                    setNewEmail(e.target.value);
                    setEmailManuallyEdited(true);
                    if (newMemberErrors.email) {
                      setNewMemberErrors(prev => { const n = { ...prev }; delete n.email; return n; });
                    }
                  }}
                  error={newMemberErrors.email}
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Official EDL email format: <span className="font-mono text-slate-700">firstname.secondname@{getEdlDomain()}</span>
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Designation"
                  placeholder="e.g. Chief Engineer"
                  value={newDesignation}
                  onChange={(e) => setNewDesignation(e.target.value)}
                />
                <Input
                  label="Phone (Optional)"
                  placeholder="e.g. 0771234567"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setInlineNewModalFor(null)}
                  disabled={isSavingNewMember}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  isLoading={isSavingNewMember}
                >
                  Save & Select
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Inline Fix Email Modal */}
      {editingEmailFor && (
        <div className="fixed inset-0 z-60 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-2xl border border-slate-200 space-y-3 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#8B0A2B]" />
                <h4 className="text-sm font-bold text-slate-800">Add Email Address</h4>
              </div>
              <button
                type="button"
                onClick={() => setEditingEmailFor(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {inlineEmailError && (
              <div className="p-2 bg-red-50 text-red-600 rounded text-xs">
                {inlineEmailError}
              </div>
            )}

            <form onSubmit={handleSaveInlineEmail} className="space-y-3">
              <Input
                label="Email Address *"
                type="email"
                placeholder="e.g. user@ceb.lk"
                value={inlineEmailInput}
                onChange={(e) => setInlineEmailInput(e.target.value)}
                autoFocus
              />

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditingEmailFor(null)}
                  disabled={isUpdatingEmail}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  isLoading={isUpdatingEmail}
                >
                  Update Email
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// MemberPickerInput: Searchable select with "+ New member" & inline email alerts
// ─────────────────────────────────────────────────────────────────────────────

interface MemberPickerInputProps {
  label: string;
  slotKey: string;
  slot: MemberSlot;
  isRequired: boolean;
  staffList: Staff[];
  selectedIdentifiers: Set<string>;
  error?: string;
  onSelect: (staff: Staff) => void;
  onClear: () => void;
  onAddNew: () => void;
  onFixEmail: () => void;
}

function MemberPickerInput({
  label,
  slotKey: _slotKey,
  slot,
  isRequired,
  staffList,
  selectedIdentifiers,
  error,
  onSelect,
  onClear,
  onAddNew,
  onFixEmail
}: MemberPickerInputProps) {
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
      const matchSearch = !q || s.name.toLowerCase().includes(q) || (s.email && s.email.toLowerCase().includes(q)) || (s.designation && s.designation.toLowerCase().includes(q));
      return matchSearch;
    });
  }, [staffList, search]);

  const hasSelected = Boolean(slot.name);
  const hasNoEmail = hasSelected && (!slot.email || !slot.email.trim());

  return (
    <div className="space-y-1 relative" ref={wrapperRef}>
      <label className="block text-[13px] font-medium text-slate-700">
        {label} {isRequired && <span className="text-red-500">*</span>}
      </label>

      {hasSelected ? (
        <div className={`p-2.5 rounded-lg border flex items-center justify-between gap-2 bg-slate-50 ${hasNoEmail ? 'border-amber-300 bg-amber-50/40' : 'border-slate-200'}`}>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-xs text-slate-800 truncate">{slot.name}</span>
              {slot.designation && (
                <span className="text-[10px] text-slate-500 bg-slate-200/60 px-1.5 py-0.5 rounded truncate">
                  {slot.designation}
                </span>
              )}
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
                  <button
                    type="button"
                    onClick={onFixEmail}
                    className="inline-flex items-center gap-0.5 text-[10px] text-blue-600 hover:text-blue-800 underline font-medium"
                  >
                    <Edit2 className="w-2.5 h-2.5" /> Add email
                  </button>
                </div>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClear}
            className="text-slate-400 hover:text-slate-600 p-1 rounded hover:bg-slate-200/60 transition"
            title="Clear member"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div className="relative">
          <button
            type="button"
            onClick={() => setIsOpen(!isOpen)}
            className={`w-full px-3 py-2 text-left text-xs bg-white border rounded-lg shadow-sm flex items-center justify-between text-slate-500 hover:border-slate-400 transition ${
              error ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-300'
            }`}
          >
            <span>Select a staff member...</span>
            <Search className="w-3.5 h-3.5 text-slate-400" />
          </button>

          {isOpen && (
            <div className="absolute left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-xl z-30 max-h-56 overflow-y-auto divide-y divide-slate-100">
              <div className="p-2 sticky top-0 bg-white border-b border-slate-100 flex items-center gap-2">
                <Search className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search staff by name or email..."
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
                  const isAlreadySelected = selectedIdentifiers.has(staffId) || selectedIdentifiers.has(staff.name.trim().toLowerCase());
                  const staffEmail = staff.email ? staff.email.trim() : '';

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
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-800 truncate">{staff.name}</div>
                        {staff.designation && (
                          <div className="text-[10px] text-slate-500 truncate">{staff.designation}</div>
                        )}
                        <div className="text-[11px] font-mono mt-0.5 truncate">
                          {staffEmail ? (
                            <span className="text-slate-400">{staffEmail}</span>
                          ) : (
                            <span className="text-amber-600 font-sans italic text-[10px]">No email</span>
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

      {error && (
        <p className="text-[11px] text-red-600 font-medium mt-0.5">
          {error}
        </p>
      )}
    </div>
  );
}
