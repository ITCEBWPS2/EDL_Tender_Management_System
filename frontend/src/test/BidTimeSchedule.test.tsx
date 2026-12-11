import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React, { useState } from 'react';
import { BidTimeSchedule } from '../components/clerk/BidTimeSchedule';
import { createDefaultTimeSchedule, recalculateTimeSchedule } from '../config/timeScheduleConfig';

function Harness({ initial }: { initial: ReturnType<typeof createDefaultTimeSchedule> }) {
  const [sched, setSched] = useState(initial);
  return (
    <BidTimeSchedule
      tenderNumber="WPSII/T/2026/100"
      description="Supply of Cables"
      schedule={sched}
      onChange={setSched}
    />
  );
}

describe('BidTimeSchedule UX', () => {
  it('shows legend, Manual tags with shared DatePicker on rows 1,5,6, and source hints on empty auto rows', () => {
    const empty = createDefaultTimeSchedule();
    render(<Harness initial={empty} />);

    expect(
      screen.getByText('Yellow = enter manually. Grey with lock = calculated automatically from the durations.')
    ).toBeInTheDocument();

    // Manual rows 1, 5, 6 use shared DatePicker (id ts-date-desktop-1/5/6 and dd/mm/yyyy placeholder)
    const row1Input = document.getElementById('ts-date-desktop-1') as HTMLInputElement;
    const row5Input = document.getElementById('ts-date-desktop-5') as HTMLInputElement;
    const row6Input = document.getElementById('ts-date-desktop-6') as HTMLInputElement;
    expect(row1Input).not.toBeNull();
    expect(row5Input).not.toBeNull();
    expect(row6Input).not.toBeNull();
    expect(row1Input.placeholder).toBe('dd/mm/yyyy');
    expect(row6Input.placeholder).toBe('dd/mm/yyyy');

    // Empty auto rows show source hints and hide Set this date manually pencil button
    expect(screen.getAllByText('Fill Initiation of Bid first').length).toBeGreaterThanOrEqual(3);
    expect(screen.getAllByText('Fill Closing of Bid first').length).toBeGreaterThanOrEqual(6);
    expect(screen.queryByRole('button', { name: 'Set this date manually' })).not.toBeInTheDocument();

    // Clicking "Fill Closing of Bid first" focuses Closing of Bid's DatePicker input
    row6Input.scrollIntoView = vi.fn();
    fireEvent.click(screen.getAllByText('Fill Closing of Bid first')[0]);
    expect(document.activeElement).toBe(row6Input);
  });

  it('shows dd/mm/yyyy, Auto tag, and pencil override on filled auto rows and supports Reset to auto', () => {
    const base = createDefaultTimeSchedule();
    base.activities = base.activities.map((a) => {
      if (a.id === 1) return { ...a, date: '2026-10-29' };
      if (a.id === 5) return { ...a, date: '2026-11-05' };
      if (a.id === 6) return { ...a, date: '2026-12-02' };
      return a;
    });
    const filled = recalculateTimeSchedule(base);

    render(<Harness initial={filled} />);

    // Auto row 2 date shown in DD/MM/YYYY with Auto tag and pencil button
    expect(screen.getAllByText('05/11/2026').length).toBeGreaterThanOrEqual(1);
    const desktopPencilButtons = document.querySelectorAll('table button[aria-label="Set this date manually"]');
    expect(desktopPencilButtons.length).toBe(9);

    // Clicking pencil on first filled auto row (row 2) switches it to DatePicker with Reset to auto button
    fireEvent.click(desktopPencilButtons[0]);
    expect(document.getElementById('ts-date-desktop-2')).not.toBeNull();
    const resetButtons = document.querySelectorAll('table button[aria-label="Reset to auto"]');
    expect(resetButtons.length).toBe(1);

    // Clicking Reset to auto restores Auto tag
    fireEvent.click(resetButtons[0]);
    expect(document.getElementById('ts-date-desktop-2')).toBeNull();
    expect(document.querySelectorAll('table button[aria-label="Set this date manually"]').length).toBe(9);
  });
});
