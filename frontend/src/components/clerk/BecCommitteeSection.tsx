import React, { useState } from 'react';
import { Gavel, Plus } from 'lucide-react';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { Button } from '../ui/Button';
import { AddCommitteeModal } from '../ui/AddCommitteeModal';
import { BidOpeningCommittee } from '../../utils/types';
import { BecEmailLogCard } from '../records/BecEmailLogCard';

export interface BecCommitteeSectionProps {
  committeeNumber: string;
  onCommitteeNumberChange: (val: string) => void;
  tecChairman: string;
  onTecChairmanChange: (val: string) => void;
  tecMember1: string;
  onTecMember1Change: (val: string) => void;
  tecMember2: string;
  onTecMember2Change: (val: string) => void;
  tecMember3: string;
  onTecMember3Change: (val: string) => void;
  committees: BidOpeningCommittee[];
  onCommitteeAdded?: (newComm: BidOpeningCommittee) => void;
  disabled?: boolean;
  errors?: Record<string, string>;
  isEdit?: boolean;
  tenderId?: string;
  composedTenderNumber?: string;
}

export function BecCommitteeSection({
  committeeNumber,
  onCommitteeNumberChange,
  tecChairman,
  onTecChairmanChange,
  tecMember1,
  onTecMember1Change,
  tecMember2,
  onTecMember2Change,
  tecMember3,
  onTecMember3Change,
  committees,
  onCommitteeAdded,
  disabled = false,
  errors = {},
  isEdit = false,
  tenderId,
  composedTenderNumber
}: BecCommitteeSectionProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const activeCommittees = committees.filter((c) => !c.status || c.status.toLowerCase() === 'active');

  // Handle preset committee selection
  const handleCommitteePresetChange = (name: string) => {
    onCommitteeNumberChange(name);
    const found = committees.find((c) => c.name === name);
    if (found) {
      if (found.chairman) onTecChairmanChange(found.chairman);
      if (found.member1) onTecMember1Change(found.member1);
      if (found.member2) onTecMember2Change(found.member2);
      if (found.member3) onTecMember3Change(found.member3);
    }
  };

  return (
    <div id="section-bec-committee" className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-6">
      {/* Header */}
      <div className="border-b border-slate-100 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-[#FFF6E5] rounded-lg text-[#8B0A2B]">
            <Gavel className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-[16px] font-semibold text-slate-900 leading-snug">
              Section 4: BEC Committee
            </h2>
            <p className="text-[11px] text-slate-500">
              Bid Evaluation Committee composition and appointments
            </p>
          </div>
        </div>

        {!disabled && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsModalOpen(true)}
            className="flex items-center gap-1.5 text-xs text-[#8B0A2B] border-[#8B0A2B]/30 hover:bg-[#FFF6E5]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Committee Preset</span>
          </Button>
        )}
      </div>

      <div className="space-y-4">
        {/* Preset or Committee Number */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Select
            label="Load Committee Preset (Optional)"
            name="committeePreset"
            value={committeeNumber}
            onChange={(e) => handleCommitteePresetChange(e.target.value)}
            disabled={disabled}
            options={[
              { value: '', label: 'Select Pre-configured Committee' },
              ...activeCommittees.map((comm) => ({
                value: comm.name,
                label: comm.name
              }))
            ]}
          />

          <Input
            label="Committee Number (Optional)"
            name="committeeNumber"
            value={committeeNumber}
            onChange={(e) => onCommitteeNumberChange(e.target.value)}
            disabled={disabled}
            placeholder={composedTenderNumber && composedTenderNumber !== 'WPSII/' ? `e.g. ${composedTenderNumber}` : 'e.g. WPSII/T/2026/001'}
          />
        </div>

        {/* Member Selectors Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          {/* Chairman */}
          <Input
            label="BEC Chairman"
            name="tecChairman"
            value={tecChairman}
            onChange={(e) => onTecChairmanChange(e.target.value)}
            disabled={disabled}
            required
            error={errors.tecChairman}
            placeholder="Staff name / ID"
          />

          {/* Member 1 */}
          <Input
            label="BEC Member 1"
            name="tecMember1"
            value={tecMember1}
            onChange={(e) => onTecMember1Change(e.target.value)}
            disabled={disabled}
            required
            error={errors.tecMember1}
            placeholder="Staff name / ID"
          />

          {/* Member 2 */}
          <Input
            label="BEC Member 2"
            name="tecMember2"
            value={tecMember2}
            onChange={(e) => onTecMember2Change(e.target.value)}
            disabled={disabled}
            required
            error={errors.tecMember2}
            placeholder="Staff name / ID"
          />

          {/* Member 3 (Optional) */}
          <Input
            label="BEC Member 3 (Optional)"
            name="tecMember3"
            value={tecMember3}
            onChange={(e) => onTecMember3Change(e.target.value)}
            disabled={disabled}
            error={errors.tecMember3}
            placeholder="Staff name / ID"
          />
        </div>
      </div>

      {/* BEC Appointment Emails Log (when editing existing record or after saved) */}
      {isEdit && tenderId && (
        <div className="pt-2">
          <BecEmailLogCard
            tenderId={tenderId}
            committeeNumber={committeeNumber}
          />
        </div>
      )}

      {/* Add Committee Preset Modal */}
      <AddCommitteeModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onCreated={(newComm) => {
          if (onCommitteeAdded) onCommitteeAdded(newComm);
          handleCommitteePresetChange(newComm.name);
          setIsModalOpen(false);
        }}
      />
    </div>
  );
}
