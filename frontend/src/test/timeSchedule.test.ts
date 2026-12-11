import { describe, it, expect } from 'vitest';
import {
  TIME_SCHEDULE_ACTIVITIES,
  computeSchedule,
  createDefaultTimeSchedule,
  normalizeTimeScheduleInput,
  recalculateTimeSchedule,
  getTotalDurationWeeks
} from '../config/timeScheduleConfig';
import { getPartCompletion } from '../utils/partCompletion';

describe('Official 12-Activity Bid Time Schedule', () => {
  it('defines exact 12 official activities with ids 1-12 and sources', () => {
    expect(TIME_SCHEDULE_ACTIVITIES).toHaveLength(12);
    expect(TIME_SCHEDULE_ACTIVITIES.map((a) => a.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(TIME_SCHEDULE_ACTIVITIES.map((a) => a.label)).toEqual([
      'Initiation of Bid',
      'Preparation of Draft Bid Document & TEC appointment',
      'Review the draft bid document by TEC (if necessary)',
      'Approval for draft bid document (if necessary)',
      'Publishing of Bid/ Sending Letters to Suppliers',
      'Closing of Bid (an extra week in case of extension)',
      'TEC forwarding',
      'TEC Evaluation (for clarification)',
      'Determination of PPC approval',
      'Issuing letter of award',
      'Submission of Performance Bond',
      'Signing Contract / Delivery Date'
    ]);
    expect(TIME_SCHEDULE_ACTIVITIES[0].source).toBe('manual');
    expect(TIME_SCHEDULE_ACTIVITIES[4].source).toBe('manual');
    expect(TIME_SCHEDULE_ACTIVITIES[5].source).toBe('manual');
    expect(TIME_SCHEDULE_ACTIVITIES[10].source).toBe(10);
    expect(TIME_SCHEDULE_ACTIVITIES[11].source).toBe(10);
  });

  it('computes dates accurately using UTC calendar days with parallel rows 11 and 12', () => {
    const rows = computeSchedule(
      TIME_SCHEDULE_ACTIVITIES,
      { 1: '2026-10-29', 5: '2026-11-05', 6: '2026-12-02' },
      {},
      {}
    );
    const byId = new Map(rows.map((r) => [r.id, r]));

    expect(byId.get(1)?.date).toBe('2026-10-29');
    expect(byId.get(2)?.date).toBe('2026-11-05'); // +1 wk
    expect(byId.get(3)?.date).toBe('2026-11-19'); // +2 wks
    expect(byId.get(4)?.date).toBe('2026-12-03'); // +2 wks
    expect(byId.get(5)?.date).toBe('2026-11-05'); // manual
    expect(byId.get(6)?.date).toBe('2026-12-02'); // manual
    expect(byId.get(7)?.date).toBe('2026-12-09'); // +1 wk from 6
    expect(byId.get(8)?.date).toBe('2026-12-23'); // +2 wks default from 7
    expect(byId.get(9)?.date).toBe('2026-12-30'); // +1 wk from 8
    expect(byId.get(10)?.date).toBe('2027-01-06'); // +1 wk from 9
    expect(byId.get(11)?.date).toBe('2027-01-20'); // +2 wks from 10
    expect(byId.get(12)?.date).toBe('2027-01-20'); // +2 wks from 10 (parallel)
  });

  it('matches example tail dates when row 8 duration is set to 1 week', () => {
    const rows = computeSchedule(
      TIME_SCHEDULE_ACTIVITIES,
      { 1: '2026-10-29', 5: '2026-11-05', 6: '2026-12-02' },
      { 8: 1 },
      {}
    );
    const byId = new Map(rows.map((r) => [r.id, r]));

    expect(byId.get(7)?.date).toBe('2026-12-09');
    expect(byId.get(8)?.date).toBe('2026-12-16');
    expect(byId.get(9)?.date).toBe('2026-12-23');
    expect(byId.get(10)?.date).toBe('2026-12-30');
    expect(byId.get(11)?.date).toBe('2027-01-13');
    expect(byId.get(12)?.date).toBe('2027-01-13');
  });

  it('cascades manual override on auto rows and restores auto calculation on reset', () => {
    const overridden = computeSchedule(
      TIME_SCHEDULE_ACTIVITIES,
      { 1: '2026-10-29', 5: '2026-11-05', 6: '2026-12-02' },
      {},
      { 10: '2027-01-10' }
    );
    const byId = new Map(overridden.map((r) => [r.id, r]));
    expect(byId.get(10)?.overridden).toBe(true);
    expect(byId.get(10)?.date).toBe('2027-01-10');
    expect(byId.get(11)?.date).toBe('2027-01-24');
    expect(byId.get(12)?.date).toBe('2027-01-24');

    const reset = computeSchedule(
      TIME_SCHEDULE_ACTIVITIES,
      { 1: '2026-10-29', 5: '2026-11-05', 6: '2026-12-02' },
      {},
      {}
    );
    const resetById = new Map(reset.map((r) => [r.id, r]));
    expect(resetById.get(10)?.overridden).toBe(false);
    expect(resetById.get(10)?.date).toBe('2027-01-06');
  });

  it('computes Total Duration (Weeks) as calendar span without double-counting parallel rows', () => {
    const emptySched = createDefaultTimeSchedule();
    expect(getTotalDurationWeeks(emptySched)).toBeNull();

    const rows = emptySched.activities.map((a) => {
      if (a.id === 1) return { ...a, date: '2026-10-29' };
      if (a.id === 5) return { ...a, date: '2026-11-05' };
      if (a.id === 6) return { ...a, date: '2026-12-02' };
      return a;
    });
    const calc = recalculateTimeSchedule({ ...emptySched, activities: rows });
    // 2026-10-29 to 2027-01-20 = 83 calendar days -> 83 / 7 = 11.857 -> 11.9 weeks
    expect(getTotalDurationWeeks(calc)).toBe(11.9);
  });

  it('prefills Validity From with Closing of Bid (6) until edited, and never overwrites manual To', () => {
    const sched = createDefaultTimeSchedule();
    sched.activities = sched.activities.map((a) =>
      a.id === 6 ? { ...a, date: '2026-12-02' } : a
    );
    sched.bidValidity.to = '2027-03-03';
    sched.bidSecurityValidity.to = '2027-04-01';

    const r1 = recalculateTimeSchedule(sched);
    expect(r1.bidValidity.from).toBe('2026-12-02');
    expect(r1.bidValidity.to).toBe('2027-03-03');
    expect(r1.bidSecurityValidity.from).toBe('2026-12-02');
    expect(r1.bidSecurityValidity.to).toBe('2027-04-01');

    // Moving Closing date updates non-overridden From, preserves manual To
    r1.activities = r1.activities.map((a) => (a.id === 6 ? { ...a, date: '2026-12-10' } : a));
    r1.bidSecurityValidity.from = '2026-12-05';
    r1.bidSecurityValidity.fromOverridden = true;
    const r2 = recalculateTimeSchedule(r1);
    expect(r2.bidValidity.from).toBe('2026-12-10');
    expect(r2.bidValidity.to).toBe('2027-03-03');
    expect(r2.bidSecurityValidity.from).toBe('2026-12-05');
    expect(r2.bidSecurityValidity.to).toBe('2027-04-01');
  });

  it('migrates legacy 14-activity records without data loss', () => {
    const legacyRaw = {
      steps: [
        { key: 'initiation', no: 1, activity: 'Initiation of Bid', duration: 0, expectedDate: '2026-01-01', actualDate: '2026-01-02' },
        { key: 'tec_appointment_approval', no: 2, activity: 'Approval for appointment of TEC', duration: 1, expectedDate: '2026-01-08', actualDate: null },
        { key: 'tec_review', no: 3, activity: 'Review the draft bid document by TEC', duration: 2, expectedDate: '2026-01-22', actualDate: null },
        { key: 'dpc_approval', no: 4, activity: 'DPC approval for draft bid document', duration: 2, expectedDate: '2026-02-05', actualDate: null },
        { key: 'publishing', no: 5, activity: 'Publishing bid on newspaper', duration: 1, expectedDate: '2026-02-10', actualDate: '2026-02-10' },
        { key: 'closing', no: 6, activity: 'Closing of Bid', duration: 3, expectedDate: '2026-03-03', actualDate: '2026-03-04' },
        { key: 'tec_handover', no: 7, activity: 'Handing over of offers to TEC for evaluation', duration: 1, expectedDate: '2026-03-10', actualDate: null },
        { key: 'tec_evaluation', no: 8, activity: 'Evaluation of offers by TEC', duration: 2, expectedDate: '2026-03-24', actualDate: null },
        { key: 'clarification', no: 9, activity: 'Additional time allowed for clarrification (if required)', duration: 3, expectedDate: '2026-04-14', actualDate: '2026-04-15' },
        { key: 'pc_determination', no: 10, activity: 'Determination by Procurement Committee', duration: 2, expectedDate: '2026-04-28', actualDate: '2026-04-29' },
        { key: 'award_letter', no: 11, activity: 'Issue of Letter of Award', duration: 1, expectedDate: '2026-05-05', actualDate: '2026-05-06' },
        { key: 'performance_bond', no: 12, activity: 'Submission of Performance Bond', duration: 2, expectedDate: '2026-05-19', actualDate: '2026-05-20' },
        { key: 'contract_signing', no: 13, activity: 'Signing of Contract', duration: 1, expectedDate: '2026-05-26', actualDate: '2026-05-27' },
        { key: 'delivery', no: 14, activity: 'Expected date of delivery', duration: 12, expectedDate: '2026-08-18', actualDate: '2026-08-20' }
      ],
      bidValidity: { from: '2026-03-03', to: '2026-06-03' },
      bidSecurityValidity: { from: '2026-03-03', to: '2026-07-03' }
    };

    const migrated = normalizeTimeScheduleInput(legacyRaw);
    expect(migrated.schemaVersion).toBe(2);
    expect(migrated.activities).toHaveLength(12);

    const byId = new Map(migrated.activities.map((a) => [a.id, a]));
    expect(byId.get(1)?.date).toBe('2026-01-01');
    expect(byId.get(1)?.actualDate).toBe('2026-01-02');
    expect(byId.get(5)?.date).toBe('2026-02-10');
    expect(byId.get(6)?.date).toBe('2026-03-03');
    expect(byId.get(6)?.actualDate).toBe('2026-03-04');
    expect(byId.get(6)?.source).toBe('manual');
    // Old 10 -> 9, old 11 -> 10, old 12 -> 11, old 13 -> 12
    expect(byId.get(9)?.label).toBe('Determination of PPC approval');
    expect(byId.get(9)?.actualDate).toBe('2026-04-29');
    expect(byId.get(10)?.actualDate).toBe('2026-05-06');
    expect(byId.get(11)?.actualDate).toBe('2026-05-20');
    expect(byId.get(12)?.actualDate).toBe('2026-05-27');

    // Old 9 & 14 preserved in legacyUnusedSteps
    expect(migrated.legacyUnusedSteps).toHaveLength(2);
    expect(migrated.legacyUnusedSteps?.map((s: any) => s.key)).toEqual(['clarification', 'delivery']);
    expect(migrated.bidValidity.to).toBe('2026-06-03');
    expect(migrated.bidSecurityValidity.to).toBe('2026-07-03');
  });

  it('requires new Time Schedule fields on new/clerk1 records without breaking completed legacy records', () => {
    const newDraft = {
      id: 'new-1',
      tenderNumber: 'WPSII/T/2026/001',
      relevantTo: 'WPSII',
      category: 'Civil Works',
      description: 'Test tender',
      tecCommitteeNumber: 'BEC-01',
      workflowStage: 'clerk1_pending'
    };
    const draftCompletion = getPartCompletion(newDraft as any);
    expect(draftCompletion.part1.missingFields).toEqual([
      'Initiation of Bid',
      'Publishing of Bid',
      'Closing of Bid',
      'Bid Validity Period',
      'Bid Security Validity Period'
    ]);

    const legacyCompleted = {
      id: 'old-1',
      tenderNumber: 'WPSII/T/2025/050',
      relevantTo: 'WPSII',
      category: 'Civil Works',
      description: 'Completed legacy tender',
      tecCommitteeNumber: 'BEC-05',
      workflowStage: 'completed',
      isDraft: false
    };
    const legacyCompletion = getPartCompletion(legacyCompleted as any);
    expect(legacyCompletion.part1.status).toBe('completed');
    expect(legacyCompletion.part1.missingFields).toEqual([]);
  });
});
