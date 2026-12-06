/**
 * Shared BEC Member formatting and staff unit extraction helpers (Frontend).
 * Standard format everywhere: "<Name> - <Designation> (<Unit>)"
 * e.g. "P.V.N.Shashimal - Chief Engineer (Homagama)"
 */

export interface BecMemberFields {
  staffId?: string;
  name?: string;
  designation?: string;
  unit?: string;
  email?: string;
}

export function extractStaffUnit(staff: any): string {
  if (!staff || typeof staff !== 'object') return '';
  const candidates = [
    staff.unit,
    staff.area,
    staff.station,
    staff.office,
    staff.branch,
    staff.department && typeof staff.department === 'object' ? staff.department.name : '',
    staff.department_id && typeof staff.department_id === 'object' ? staff.department_id.name : ''
  ];
  for (const val of candidates) {
    if (val && String(val).trim()) {
      return String(val).trim();
    }
  }
  return '';
}

export function formatBecMember(member?: BecMemberFields | string | null): string {
  if (!member) return '';
  if (typeof member === 'string') return member.trim();
  const name = (member.name || '').trim();
  if (!name) return '';
  const designation = (member.designation || '').trim();
  const unit = (member.unit || '').trim();

  let out = name;
  if (designation) {
    out += ` - ${designation}`;
  }
  if (unit) {
    out += ` (${unit})`;
  }
  return out.replace(/\s{2,}/g, ' ').trim();
}

