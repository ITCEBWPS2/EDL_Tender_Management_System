const fs = require('fs');
const path = require('path');
const ExcelJS = require('exceljs');
const {
  TIME_SCHEDULE_ACTIVITIES,
  recalculateTimeSchedule,
  normalizeIsoDate,
  formatDotDate,
  getTotalDurationWeeks
} = require('../config/timeScheduleConfig');

const TEMPLATE_PATH = path.join(__dirname, '../templates/Procurement_Time_Schedule_-new_8_.xlsx');

function toExcelDate(isoDate) {
  const norm = normalizeIsoDate(isoDate);
  if (!norm) return null;
  const [y, m, d] = norm.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function estimateRowHeightForDescription(text) {
  const str = String(text || '');
  if (!str) return 22;
  const lines = str.split(/\r?\n/).reduce((acc, line) => acc + Math.max(1, Math.ceil(line.length / 55)), 0);
  return Math.max(22, lines * 16 + 6);
}

async function generateTimeScheduleExcel({
  tenderNumber,
  description,
  timeSchedule,
  bidValidityFrom,
  bidValidityTo,
  bidSecurityValidityFrom,
  bidSecurityValidityTo
}) {
  const schedule = recalculateTimeSchedule(timeSchedule);
  const workbook = new ExcelJS.Workbook();
  let sheet;
  const usingLegacyTemplate = fs.existsSync(TEMPLATE_PATH);

  if (usingLegacyTemplate) {
    await workbook.xlsx.readFile(TEMPLATE_PATH);
    sheet = workbook.getWorksheet('NCB') || workbook.worksheets[0];
  } else {
    sheet = workbook.addWorksheet('NCB', {
      pageSetup: {
        paperSize: 9, // A4
        orientation: 'portrait',
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 1,
        printArea: 'E4:J27'
      }
    });

    // Column widths
    sheet.getColumn('A').width = 3;
    sheet.getColumn('B').width = 3;
    sheet.getColumn('C').width = 3;
    sheet.getColumn('D').width = 3;
    sheet.getColumn('E').width = 8;
    sheet.getColumn('F').width = 25;
    sheet.getColumn('G').width = 25;
    sheet.getColumn('H').width = 16;
    sheet.getColumn('I').width = 22;
    sheet.getColumn('J').width = 22;

    const thinBorder = {
      top: { style: 'thin' },
      left: { style: 'thin' },
      bottom: { style: 'thin' },
      right: { style: 'thin' }
    };

    // Header: Organisation (E4:J4)
    sheet.mergeCells('E4:J4');
    const orgCell = sheet.getCell('E4');
    orgCell.value = 'Electricity Distribution Lanka (Pvt)Ltd- Western Province South II';
    orgCell.font = { name: 'Times New Roman', size: 13, bold: true };
    orgCell.alignment = { horizontal: 'center', vertical: 'middle' };
    sheet.getRow(4).height = 24;

    // Title (E5:J5)
    sheet.mergeCells('E5:J5');
    const titleCell = sheet.getCell('E5');
    titleCell.font = { name: 'Times New Roman', size: 12, bold: true };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    sheet.getRow(5).height = 22;

    // Bid Description (E7:F7 label, G7:J7 value)
    sheet.mergeCells('E7:F7');
    const descLabel = sheet.getCell('E7');
    descLabel.value = 'Bid Description';
    descLabel.font = { name: 'Times New Roman', size: 11, bold: true };
    descLabel.alignment = { horizontal: 'left', vertical: 'middle' };

    sheet.mergeCells('G7:J7');
    const descVal = sheet.getCell('G7');
    descVal.font = { name: 'Times New Roman', size: 11 };
    descVal.alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };

    // "Bid Time Schedule:" subheading (E9)
    sheet.mergeCells('E9:J9');
    const subCell = sheet.getCell('E9');
    subCell.value = 'Bid Time Schedule:';
    subCell.font = { name: 'Times New Roman', size: 11, bold: false };
    subCell.alignment = { horizontal: 'left', vertical: 'middle' };
    sheet.getRow(9).height = 20;

    // Table headers (E10:J11)
    sheet.mergeCells('E10:G11');
    sheet.mergeCells('H10:H11');
    sheet.mergeCells('I10:I11');
    sheet.mergeCells('J10:J11');

    const headers = [
      { cell: 'E10', text: 'Activity' },
      { cell: 'H10', text: 'Duration (Weeks)' },
      { cell: 'I10', text: 'Expected Completion Date' },
      { cell: 'J10', text: 'Actual Completed Date' }
    ];
    headers.forEach(({ cell, text }) => {
      const c = sheet.getCell(cell);
      c.value = text;
      c.font = { name: 'Times New Roman', size: 11, bold: true };
      c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF2F4F7' } };
    });

    for (let r = 10; r <= 11; r += 1) {
      sheet.getRow(r).height = 18;
      ['E', 'F', 'G', 'H', 'I', 'J'].forEach((col) => {
        sheet.getCell(`${col}${r}`).border = thinBorder;
      });
    }

    // 12 activity rows (12..23)
    for (let r = 12; r <= 23; r += 1) {
      sheet.mergeCells(`E${r}:G${r}`);
      sheet.getRow(r).height = 22;
      ['E', 'F', 'G', 'H', 'I', 'J'].forEach((col) => {
        const c = sheet.getCell(`${col}${r}`);
        c.border = thinBorder;
        c.font = { name: 'Times New Roman', size: 10.5 };
      });
      sheet.getCell(`E${r}`).alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };
      sheet.getCell(`H${r}`).alignment = { horizontal: 'center', vertical: 'middle' };
      sheet.getCell(`I${r}`).alignment = { horizontal: 'center', vertical: 'middle' };
      sheet.getCell(`J${r}`).alignment = { horizontal: 'center', vertical: 'middle' };
    }

    // Total Duration row (24)
    sheet.mergeCells('E24:G24');
    sheet.getRow(24).height = 22;
    ['E', 'F', 'G', 'H', 'I', 'J'].forEach((col) => {
      const c = sheet.getCell(`${col}24`);
      c.border = thinBorder;
      c.font = { name: 'Times New Roman', size: 11, bold: true };
    });
    sheet.getCell('E24').value = 'Total Duration (Weeks) (from Initiation to last activity)';
    sheet.getCell('E24').alignment = { horizontal: 'right', vertical: 'middle' };
    sheet.getCell('H24').alignment = { horizontal: 'center', vertical: 'middle' };

    // Validity rows (26..27)
    sheet.mergeCells('E26:G26');
    sheet.mergeCells('H26:J26');
    sheet.mergeCells('E27:G27');
    sheet.mergeCells('H27:J27');
    [26, 27].forEach((r) => {
      sheet.getRow(r).height = 20;
      ['E', 'H'].forEach((col) => {
        const c = sheet.getCell(`${col}${r}`);
        c.font = { name: 'Times New Roman', size: 10.5, bold: true };
        c.alignment = { horizontal: 'left', vertical: 'middle' };
      });
    });
  }

  // Add EDL logo in top-left (A1:D4) if available
  const logoPath = path.join(__dirname, '../templates/edl-logo.png');
  if (fs.existsSync(logoPath)) {
    const logoId = workbook.addImage({
      filename: logoPath,
      extension: 'png'
    });
    sheet.addImage(logoId, {
      tl: { col: 0, row: 0 },
      br: { col: 4, row: 4 },
      editAs: 'oneCell'
    });
  }

  // Populate dynamic values
  sheet.getCell('E5').value = `Time Schedule of Bid No- ${tenderNumber}`;
  const descCell = sheet.getCell('G7');
  descCell.value = description || '';
  descCell.alignment = { ...(descCell.alignment || {}), horizontal: 'left', vertical: 'middle', wrapText: true };
  sheet.getRow(7).height = estimateRowHeightForDescription(description);

  const byId = new Map((schedule.activities || []).map((a) => [a.id, a]));
  const metaById = new Map(TIME_SCHEDULE_ACTIVITIES.map((m) => [m.id, m]));

  for (let id = 1; id <= 12; id += 1) {
    const row = 11 + id; // 12..23
    const act = byId.get(id);
    const meta = metaById.get(id);
    if (!act || !meta) continue;

    sheet.getCell(`E${row}`).value = `${act.id}. ${act.label}`;
    sheet.getCell(`H${row}`).value = Number(act.weeks) || 0;

    const iCell = sheet.getCell(`I${row}`);
    const expDate = toExcelDate(act.date);
    if (meta.source === 'manual' || act.overridden) {
      iCell.value = expDate || '-';
    } else {
      const sourceRow = 11 + meta.source;
      if (expDate) {
        iCell.value = {
          formula: `I${sourceRow}+H${row}*7`,
          result: expDate
        };
      } else {
        iCell.value = '-';
      }
    }
    if (expDate) {
      iCell.numFmt = 'yyyy-mm-dd';
    }

    const jCell = sheet.getCell(`J${row}`);
    const actDate = toExcelDate(act.actualDate);
    if (actDate) {
      jCell.value = actDate;
      jCell.numFmt = 'yyyy-mm-dd';
    } else {
      jCell.value = '-';
    }
  }

  const totalWeeks = getTotalDurationWeeks(schedule);
  const totalCell = sheet.getCell('H24');
  totalCell.value = totalWeeks !== null ? totalWeeks : '-';

  const bidValFrom = formatDotDate(schedule.bidValidity?.from || bidValidityFrom) || '..........';
  const bidValTo = formatDotDate(schedule.bidValidity?.to || bidValidityTo) || '..........';
  const secValFrom = formatDotDate(schedule.bidSecurityValidity?.from || bidSecurityValidityFrom) || '..........';
  const secValTo = formatDotDate(schedule.bidSecurityValidity?.to || bidSecurityValidityTo) || '..........';

  sheet.getCell('E26').value = 'Bid Validity Period';
  sheet.getCell('H26').value = `From ${bidValFrom} to ${bidValTo}`;
  sheet.getCell('E27').value = 'Bid Security Validity Period';
  sheet.getCell('H27').value = `From ${secValFrom} to ${secValTo}`;

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

module.exports = {
  generateTimeScheduleExcel
};
