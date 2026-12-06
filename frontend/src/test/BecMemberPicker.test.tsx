import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { BecMemberPicker, MemberSlot } from '../components/ui/BecMemberPicker';
import { Staff } from '../utils/types';

const sampleStaff: Staff[] = [
  {
    id: 's1',
    name: 'P.V.N.Shashimal',
    designation: 'Chief Engineer',
    area: 'Homagama',
    unit: 'Homagama',
    email: 'shashimal@edl.lk'
  },
  {
    id: 's2',
    name: 'Ms. K. Silva',
    designation: '',
    area: '',
    email: 'silva@edl.lk'
  }
];

describe('BecMemberPicker (Section 4 BEC Committee)', () => {
  it('searches by name, designation, unit, or email and formats selected card as "Name - Designation (Unit)"', () => {
    const onSelect = vi.fn();
    const emptySlot: MemberSlot = { staffId: '', name: '', designation: '', unit: '', email: '' };

    const { rerender } = render(
      <BecMemberPicker
        label="Chairman"
        slot={emptySlot}
        isRequired
        staffList={sampleStaff}
        selectedIdentifiers={new Set()}
        onSelect={onSelect}
        onClear={vi.fn()}
        onAddNew={vi.fn()}
        onFixEmail={vi.fn()}
      />
    );

    fireEvent.click(screen.getByText('Select a staff member...'));
    const searchInput = screen.getByPlaceholderText(/Search staff by name, designation, unit, or email/i);
    fireEvent.change(searchInput, { target: { value: 'Homagama' } });

    expect(screen.getByText('P.V.N.Shashimal - Chief Engineer (Homagama)')).toBeInTheDocument();
    expect(screen.queryByText('Ms. K. Silva')).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('P.V.N.Shashimal - Chief Engineer (Homagama)'));
    expect(onSelect).toHaveBeenCalledWith(sampleStaff[0]);

    // Selected card renders formatted string and email
    rerender(
      <BecMemberPicker
        label="Chairman"
        slot={{
          staffId: 's1',
          name: 'P.V.N.Shashimal',
          designation: 'Chief Engineer',
          unit: 'Homagama',
          email: 'shashimal@edl.lk'
        }}
        isRequired
        staffList={sampleStaff}
        selectedIdentifiers={new Set(['s1'])}
        onSelect={onSelect}
        onClear={vi.fn()}
        onAddNew={vi.fn()}
        onFixEmail={vi.fn()}
      />
    );

    expect(screen.getByText('P.V.N.Shashimal - Chief Engineer (Homagama)')).toBeInTheDocument();
    expect(screen.getByText('shashimal@edl.lk')).toBeInTheDocument();
  });

  it('allows selecting a staff member even when designation and unit are missing', () => {
    const onSelect = vi.fn();
    render(
      <BecMemberPicker
        label="Member 1"
        slot={{ staffId: '', name: '', designation: '', unit: '', email: '' }}
        isRequired
        staffList={sampleStaff}
        selectedIdentifiers={new Set()}
        onSelect={onSelect}
        onClear={vi.fn()}
        onAddNew={vi.fn()}
        onFixEmail={vi.fn()}
      />
    );

    fireEvent.click(screen.getByText('Select a staff member...'));
    fireEvent.click(screen.getByText('Ms. K. Silva'));
    expect(onSelect).toHaveBeenCalledWith(sampleStaff[1]);
  });
});

