export interface PartSectionDef {
  key: string;
  title: string;
  subtitle?: string;
}

const PART1_SECTIONS: PartSectionDef[] = [
  { key: 'tenderInfo', title: 'Tender Information', subtitle: 'Basic tender details: Tender Number, Unit, Category, Description' },
  { key: 'openingSheet', title: 'Opening Sheet', subtitle: 'Information related to the tender opening sheet' },
  { key: 'timeSchedule', title: 'Time Schedule', subtitle: 'Required tender time schedule details' },
  { key: 'becCommittee', title: 'BEC Committee', subtitle: 'Bid Evaluation Committee details' },
  { key: 'bidBond', title: 'Bid Bond', subtitle: 'Initial bid bond information' },
];

const PART2_SECTIONS: PartSectionDef[] = [
  { key: 'importantDates', title: 'Important Dates', subtitle: 'Important tender dates and deadlines' },
  { key: 'bidderDetails', title: 'Bidder Details', subtitle: 'Information of the bidders participating in the tender' },
];

const PART3_SECTIONS: PartSectionDef[] = [
  { key: 'bidBondVerify', title: 'Bid Bond (Verify Details)', subtitle: 'Review and verify the bid bond information entered by Clerk 1' },
  { key: 'performanceBond', title: 'Performance Bond', subtitle: 'Enter and manage the performance bond information' },
];

export const PART_SECTIONS = {
  part1: {
    startNumber: 1,
    sections: PART1_SECTIONS,
  },
  part2: {
    startNumber: 1 + PART1_SECTIONS.length,
    sections: PART2_SECTIONS,
  },
  part3: {
    startNumber: 1 + PART1_SECTIONS.length + PART2_SECTIONS.length,
    sections: PART3_SECTIONS,
  },
} as const;

export function getSectionTitle(part: keyof typeof PART_SECTIONS, index: number): string {
  const group = PART_SECTIONS[part];
  const sec = group.sections[index];
  if (!sec) return '';
  return `Section ${group.startNumber + index}: ${sec.title}`;
}
