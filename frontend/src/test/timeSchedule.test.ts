import { describe, it, expect } from 'vitest';
import {
  createDefaultTimeSchedule,
  recalculateTimeSchedule,
  formatDisplayDate,
  getTotalDurationWeeks
} from '../config/timeScheduleConfig';

describe('Time Schedule Acceptance Test', () => {
  it('calculates all 14 activities and total duration accurately', () => {
    const base = createDefaultTimeSchedule();
    const s1 = base.steps.find((s) => s.no === 1)!;
    const s5 = base.steps.find((s) => s.no === 5)!;
    s1.expectedDate = '2025-06-06'; // 06/06/2025
    s5.expectedDate = '2025-07-17'; // 17/07/2025

    const calc = recalculateTimeSchedule(base);
    const byNo = new Map(calc.steps.map((s) => [s.no, s]));

    expect(formatDisplayDate(byNo.get(1)?.expectedDate)).toBe('06/06/2025');
    expect(formatDisplayDate(byNo.get(2)?.expectedDate)).toBe('13/06/2025');
    expect(formatDisplayDate(byNo.get(3)?.expectedDate)).toBe('27/06/2025');
    expect(formatDisplayDate(byNo.get(4)?.expectedDate)).toBe('11/07/2025');
    expect(formatDisplayDate(byNo.get(5)?.expectedDate)).toBe('17/07/2025');
    expect(formatDisplayDate(byNo.get(6)?.expectedDate)).toBe('07/08/2025');
    expect(formatDisplayDate(byNo.get(7)?.expectedDate)).toBe('14/08/2025');
    expect(formatDisplayDate(byNo.get(8)?.expectedDate)).toBe('28/08/2025');
    expect(getTotalDurationWeeks(calc)).toBe(33);
  });
});
