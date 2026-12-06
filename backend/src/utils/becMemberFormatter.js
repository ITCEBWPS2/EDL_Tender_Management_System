/**
 * Shared BEC Member formatting and staff unit extraction helpers (Backend).
 * Standard format everywhere: "<Name> - <Designation> (<Unit>)"
 * e.g. "P.V.N.Shashimal - Chief Engineer (Homagama)"
 */

function extractStaffUnit(staff) {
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

function formatBecMember(member) {
  if (!member) return '';
  if (typeof member === 'string') {
    return member.trim();
  }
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

function normalizeBecSlot(slot) {
  if (!slot || typeof slot !== 'object') {
    return { staffId: '', name: '', designation: '', unit: '', email: '' };
  }
  return {
    staffId: slot.staffId ? String(slot.staffId).trim() : '',
    name: slot.name ? String(slot.name).trim() : '',
    designation: slot.designation ? String(slot.designation).trim() : '',
    unit: slot.unit ? String(slot.unit).trim() : '',
    email: slot.email ? String(slot.email).trim() : ''
  };
}

module.exports = {
  extractStaffUnit,
  formatBecMember,
  normalizeBecSlot
};

