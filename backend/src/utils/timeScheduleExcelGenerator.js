const fs = require('fs');
const path = require('path');
const ExcelJS = require('exceljs');
const { recalculateTimeSchedule, normalizeIsoDate } = require('../config/timeScheduleConfig');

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

async function generateTimeScheduleExcel({ tenderNumber, description, timeSchedule }) {
  const schedule = recalculateTimeSchedule(timeSchedule);
  const workbook = new ExcelJS.Workbook();
  let sheet;

  if (fs.existsSync(TEMPLATE_PATH)) {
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
        printArea: 'E4:J26'
      }
    });

    // Column widths
    sheet.getColumn('A').width = 3;
    sheet.getColumn('B').width = 3;
    sheet.getColumn('C').width = 3;
    sheet.getColumn('D').width = 3;
    sheet.getColumn('E').width = 8;
    sheet.getColumn('F').width = 24;
    sheet.getColumn('G').width = 24;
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
    orgCell.value = 'Electricity Distribution Lanka (Private) Limited - WPS II';
    orgCell.font = { name: 'Calibri', size: 13, bold: true };
    orgCell.alignment = { horizontal: 'center', vertical: 'middle' };
    sheet.getRow(4).height = 24;

    // Title (E5:J5)
    sheet.mergeCells('E5:J5');
    const titleCell = sheet.getCell('E5');
    titleCell.font = { name: 'Calibri', size: 12, bold: true };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    sheet.getRow(5).height = 22;

    // Bid Description (E7:F7 label, G7:J7 value)
    sheet.mergeCells('E7:F7');
    const descLabel = sheet.getCell('E7');
    descLabel.value = 'Bid Description';
    descLabel.font = { name: 'Calibri', size: 11, bold: true };
    descLabel.alignment = { horizontal: 'left', vertical: 'middle' };

    sheet.mergeCells('G7:J7');
    const descVal = sheet.getCell('G7');
    descVal.font = { name: 'Calibri', size: 11 };
    descVal.alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };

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
      c.font = { name: 'Calibri', size: 11, bold: true };
      c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF2F4F7' } };
    });

    for (let r = 10; r <= 11; r += 1) {
      sheet.getRow(r).height = 18;
      ['E', 'F', 'G', 'H', 'I', 'J'].forEach((col) => {
        sheet.getCell(`${col}${r}`).border = thinBorder;
      });
    }

    // 14 activity rows (12..25)
    for (let r = 12; r <= 25; r += 1) {
      sheet.mergeCells(`E${r}:G${r}`);
      sheet.getRow(r).height = 20;
      ['E', 'F', 'G', 'H', 'I', 'J'].forEach((col) => {
        const c = sheet.getCell(`${col}${r}`);
        c.border = thinBorder;
        c.font = { name: 'Calibri', size: 10 };
      });
      sheet.getCell(`E${r}`).alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };
      sheet.getCell(`H${r}`).alignment = { horizontal: 'center', vertical: 'middle' };
      sheet.getCell(`I${r}`).alignment = { horizontal: 'center', vertical: 'middle' };
      sheet.getCell(`J${r}`).alignment = { horizontal: 'center', vertical: 'middle' };
    }

    // Total row (26)
    sheet.mergeCells('E26:G26');
    sheet.getRow(26).height = 22;
    ['E', 'F', 'G', 'H', 'I', 'J'].forEach((col) => {
      const c = sheet.getCell(`${col}26`);
      c.border = thinBorder;
      c.font = { name: 'Calibri', size: 11, bold: true };
    });
    sheet.getCell('E26').value = 'Total Duration (Weeks)';
    sheet.getCell('E26').alignment = { horizontal: 'right', vertical: 'middle' };
    sheet.getCell('H26').alignment = { horizontal: 'center', vertical: 'middle' };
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
  sheet.getCell('E5').value = `Time Schedule of Bid ${tenderNumber}`;
  const descCell = sheet.getCell('G7');
  descCell.value = description || '';
  descCell.alignment = { ...(descCell.alignment || {}), horizontal: 'left', vertical: 'middle', wrapText: true };
  sheet.getRow(7).height = estimateRowHeightForDescription(description);

  const byNo = new Map(schedule.steps.map((s) => [s.no, s]));
  for (let no = 1; no <= 14; no += 1) {
    const row = 11 + no; // 12..25
    const step = byNo.get(no);
    if (!step) continue;

    sheet.getCell(`E${row}`).value = `${step.no}. ${step.activity}`;
    sheet.getCell(`H${row}`).value = Number(step.duration) || 0;

    const iCell = sheet.getCell(`I${row}`);
    const expDate = toExcelDate(step.expectedDate);
    if (no === 1 || no === 5) {
      iCell.value = expDate;
    } else {
      const prevRow = row - 1;
      iCell.value = {
        formula: `I${prevRow}+H${row}*7`,
        result: expDate || undefined
      };
    }
    iCell.numFmt = 'dd/mm/yyyy';

    const jCell = sheet.getCell(`J${row}`);
    const actDate = toExcelDate(step.actualDate);
    if (actDate) {
      jCell.value = actDate;
      jCell.numFmt = 'dd/mm/yyyy';
    } else {
      jCell.value = '-------------------';
    }
  }

  const totalWeeks = schedule.steps.reduce((sum, s) => sum + (Number(s.duration) || 0), 0);
  sheet.getCell('H26').value = { formula: 'SUM(H12:H25)', result: totalWeeks };

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

module.exports = {
  generateTimeScheduleExcel
};
