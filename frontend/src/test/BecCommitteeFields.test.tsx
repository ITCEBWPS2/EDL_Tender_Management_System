import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { BecCommitteeFields } from '../components/shared/BecCommitteeFields';
import { Staff } from '../utils/types';

const staffList: Staff[] = [
  {
    id: 's1',
    name: 'Eng. K.A.N.Jayantha',
    designation: 'Chief Engineer',
    area: 'Homagama',
    unit: 'Homagama',
    email: 'jayantha@edl.lk'
  },
  {
    id: 's2',
    name: 'Eng. V.K.R. Sampath',
    designation: 'Electrical Engineer',
    area: 'DM',
    unit: 'DM',
    email: 'sampath@edl.lk'
  }
];

describe('BecCommitteeFields (shared Section 4 & Letter component)', () => {
  it('renders 4 cards, selects staff, shows formatted chip, verified email, Edited badge and Clear button', () => {
    const onSelectStaff = vi.fn();
    const onFieldChange = vi.fn();
    const onClearSlot = vi.fn();
    const onResetSlotToStaff = vi.fn();

    render(
      <BecCommitteeFields
        slots={{
          chairman: {
            staffId: 's1',
            name: 'Eng. K.A.N.Jayantha',
            designation: 'Chief Engineer',
            unit: 'Homagama',
            email: 'jayantha@edl.lk'
          },
          member1: { staffId: '', name: '', designation: '', unit: '', email: '' },
          member2: { staffId: '', name: 'Manual Member', designation: 'EE', unit: 'Colombo', email: '' },
          member3: { staffId: '', name: '', designation: '', unit: '', email: '' }
        }}
        staffList={staffList}
        showEmailRow
        editedSlots={{ chairman: true }}
        onFieldChange={onFieldChange}
        onSelectStaff={onSelectStaff}
        onClearSlot={onClearSlot}
        onResetSlotToStaff={onResetSlotToStaff}
        footerNote="Selected from staff list. You can edit name, designation and unit if needed."
      />
    );

    // 4 cards
    expect(screen.getByTestId('bec-slot-chairman')).toBeInTheDocument();
    expect(screen.getByTestId('bec-slot-member1')).toBeInTheDocument();
    expect(screen.getByTestId('bec-slot-member2')).toBeInTheDocument();
    expect(screen.getByTestId('bec-slot-member3')).toBeInTheDocument();

    // Formatted chip & verified email
    expect(screen.getByTestId('bec-slot-formatted-chairman')).toHaveTextContent(
      'Eng. K.A.N.Jayantha - Chief Engineer (Homagama)'
    );
    expect(screen.getByText('jayantha@edl.lk')).toBeInTheDocument();

    // Edited badge + Reset to staff record
    expect(screen.getByText('Edited')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reset to staff record' }));
    expect(onResetSlotToStaff).toHaveBeenCalledWith('chairman');

    // Manual member without email shows non-blocking note
    expect(screen.getByText('No verified email, notification will not be sent to this member')).toBeInTheDocument();

    // Select from staff for Member 1
    fireEvent.click(screen.getByRole('button', { name: 'Select from staff for Member 1' }));
    fireEvent.click(screen.getByText('Eng. V.K.R. Sampath - Electrical Engineer (DM)'));
    expect(onSelectStaff).toHaveBeenCalledWith('member1', staffList[1]);

    // Clear (X) button
    fireEvent.click(screen.getByRole('button', { name: 'Clear Chairman' }));
    expect(onClearSlot).toHaveBeenCalledWith('chairman');
  });
});
