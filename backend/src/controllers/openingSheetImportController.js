const ExcelJS = require('exceljs');
const XLSX = require('xlsx');
const Record = require('../models/Record');
const TenderOpeningSheet = require('../models/TenderOpeningSheet');
const AuditLog = require('../utils/auditLogger');
const { normalizeDuplicateValue } = require('../utils/duplicateValue');
const openingConfig = require('../config/openingSheetConfig');
const { isCivilBillRow, validateAndNormalizeCivilItems } = require('../utils/civilBoqCalc');

const MAX_IMPORT_ROWS = 200;

function normalizeSheetType(raw) {
  if (!raw) return 'building_rental';
  const normalized = openingConfig.normalizeSheetType(raw);
  return openingConfig.hasOpeningSheetTemplate(normalized) ? normalized : 'building_rental';
}

const TEMPLATE_COLUMNS = {
  building_rental: [
    { key: 'offerNo', label: 'Offer No', type: 'number', required: false, example: '1' },
    { key: 'nameAndAddress', label: 'Name & Address of the Bidder', type: 'text', required: true, maxLen: 500, example: 'ABC Properties (Pvt) Ltd, No. 45, High Level Rd, Nugegoda' },
    { key: 'monthlyRental', label: 'Monthly Rental', type: 'currency', required: false, example: '125000.00' },
    { key: 'sqft', label: 'No. of sqft.', type: 'text', required: false, example: '2500' },
    { key: 'remarks', label: 'Remarks', type: 'text', required: false, maxLen: 500, example: 'Ground floor + parking' }
  ],
  vehicle_hiring: [
    { key: 'offerNo', label: 'Offer No', type: 'number', required: false, example: '1' },
    { key: 'nameAndAddress', label: 'Name & Address of the Bidder', type: 'text', required: true, maxLen: 500, example: 'Lanka Transport Services, Colombo 05' },
    { key: 'duplicateReceived', label: 'Duplicate Received', type: 'text', required: false, example: 'Yes' },
    { key: 'capitalCost', label: 'Capital Cost (CC)', type: 'currency', required: false, example: '85000.00' },
    { key: 'runningCost', label: 'Running Cost (RC)', type: 'currency', required: false, example: '45.00' },
    { key: 'fuelEconomy', label: 'Fuel Economy (e)', type: 'text', required: false, example: '12 km/l' },
    { key: 'bidPrices2000km', label: 'Bid Prices Per (2000KM)', type: 'currency', required: false, example: '175000.00' },
    { key: 'vehicleNo', label: 'Vehicle No', type: 'text', required: false, example: 'CAB-1234' },
    { key: 'yearOfRegistra', label: 'Year of Registration', type: 'text', required: false, example: '2021' },
    { key: 'vehicleType', label: 'Vehicle Type', type: 'text', required: false, example: 'Double Cab 4WD' },
    { key: 'bankPiv', label: 'Bank / PIV', type: 'text', required: false, example: 'BOC' },
    { key: 'branch', label: 'Branch', type: 'text', required: false, example: 'Horana' },
    { key: 'bondNo', label: 'Bond No', type: 'text', required: false, example: 'BG/2026/001' },
    { key: 'bidBondExpierdOn', label: 'Bid Bond Expired On', type: 'date', required: false, example: '2026-12-31' },
    { key: 'noOfPages', label: 'No of Pages', type: 'number', required: false, example: '14' }
  ],
  security_services: [
    { key: 'offerNo', label: 'Offer No', type: 'number', required: false, example: '1' },
    { key: 'nameAndAddress', label: 'Name & Address of the Bidder', type: 'text', required: true, maxLen: 500, example: 'Shield Security Services (Pvt) Ltd, Maharagama' },
    { key: 'duplicateReceived', label: 'Duplicate Received', type: 'text', required: false, example: 'Yes' },
    { key: 'ratesShiftWithoutFirearms', label: 'Price per person per 12-hr shift (with commission)', type: 'currency', required: false, example: '2850.00' },
    { key: 'priceC', label: 'Price Per 12 hour shift (c)', type: 'currency', required: false, example: '2600.00' },
    { key: 'totalCostExclVat', label: 'Total Cost excluding VAT', type: 'currency', required: false, example: '4172400.00' },
    { key: 'vatComponent', label: 'VAT Component', type: 'currency', required: false, example: '751032.00' },
    { key: 'bankPiv', label: 'Bank / PIV', type: 'text', required: false, example: 'Peoples Bank' },
    { key: 'branch', label: 'Branch', type: 'text', required: false, example: 'Horana' },
    { key: 'bondNo', label: 'Bond No', type: 'text', required: false, example: 'PB/BG/102' },
    { key: 'bidBondExpiredOn', label: 'Bid Bond Expired On', type: 'date', required: false, example: '2026-12-31' },
    { key: 'noOfPages', label: 'No of Pages', type: 'number', required: false, example: '22' },
    { key: 'remarks', label: 'Remarks', type: 'text', required: false, maxLen: 500, example: 'Valid license attached' }
  ],
  janitorial_services: [
    { key: 'offerNo', label: 'Offer No', type: 'number', required: false, example: '1' },
    { key: 'nameAndAddress', label: 'Name & Address of the Bidder', type: 'text', required: true, maxLen: 500, example: 'CleanCare Lanka (Pvt) Ltd, Dehiwala' },
    { key: 'duplicateReceived', label: 'Duplicate Received', type: 'text', required: false, example: 'Yes' },
    { key: 'rateWithComm', label: 'Rate per day (With commission)', type: 'currency', required: false, example: '2200.00' },
    { key: 'rateWithoutComm', label: 'Rate per day (Without commission)', type: 'currency', required: false, example: '2000.00' },
    { key: 'daysPerMonth', label: 'No of Days per month', type: 'number', required: false, example: '26' },
    { key: 'pricePerMonthExclVat', label: 'Total Price per month (Excluding VAT)', type: 'currency', required: false, example: '343200.00' },
    { key: 'totalPerYearWithVat', label: 'Total Price per Year with VAT', type: 'currency', required: false, example: '4859712.00' },
    { key: 'bankPiv', label: 'Bank / PIV', type: 'text', required: false, example: 'Sampath Bank' },
    { key: 'branch', label: 'Branch', type: 'text', required: false, example: 'Horana' },
    { key: 'bondNo', label: 'Bond No', type: 'text', required: false, example: 'SB/2026/88' },
    { key: 'bidBondExpiredDate', label: 'Bid Bond Expired Date', type: 'date', required: false, example: '2026-12-31' },
    { key: 'noOfPages', label: 'No of Pages', type: 'number', required: false, example: '18' },
    { key: 'remarks', label: 'Remarks', type: 'text', required: false, maxLen: 500, example: 'All locations covered' }
  ],
  material_1: [
    { key: 'offerNo', label: 'Offer No', type: 'number', required: false, example: '1' },
    { key: 'nameAndAddress', label: 'Name & Address of the Bidder', type: 'text', required: true, maxLen: 500, example: 'ElectroTech Supplies, Colombo 10' },
    { key: 'itemDescription', label: 'Item Description', type: 'text', required: false, example: 'Wearable Medium Voltage Detectors' },
    { key: 'qty', label: 'Qty', type: 'number', required: false, example: '15' },
    { key: 'unitPriceWithoutVat', label: 'Unit Price Without VAT Rs.', type: 'currency', required: false, example: '45000.00' },
    { key: 'totalPriceWithoutVat', label: 'Total Price Without VAT Rs.', type: 'currency', required: false, example: '675000.00' },
    { key: 'totalVat', label: 'Total VAT Rs.', type: 'currency', required: false, example: '121500.00' },
    { key: 'totalPriceWithVat', label: 'Total Price With VAT Rs.', type: 'currency', required: false, example: '796500.00' },
    { key: 'bankPiv', label: 'Bank / PIV', type: 'text', required: false, example: 'HNB' },
    { key: 'branch', label: 'Branch', type: 'text', required: false, example: 'Horana' },
    { key: 'bondNo', label: 'Bond No', type: 'text', required: false, example: 'HNB/BG/44' },
    { key: 'bidBondExpieredOn', label: 'Bid Bond Expired On', type: 'date', required: false, example: '2026-12-31' },
    { key: 'remarks', label: 'Remarks', type: 'text', required: false, maxLen: 500, example: 'Delivery within 14 days' }
  ],
  material_2: [
    { key: 'offerNo', label: 'Offer No', type: 'number', required: false, example: '1' },
    { key: 'nameAndAddress', label: 'Name & Address of the Bidder', type: 'text', required: true, maxLen: 500, example: 'Lanka Electrical Distributors, Colombo 03' },
    { key: 'itemDescription', label: 'Item Description', type: 'text', required: false, example: 'Material 2 Supply Item' },
    { key: 'qty', label: 'Qty', type: 'number', required: false, example: '10' },
    { key: 'unitPriceWithoutVat', label: 'Unit Price Without VAT Rs.', type: 'currency', required: false, example: '32000.00' },
    { key: 'totalPriceWithoutVat', label: 'Total Price Without VAT Rs.', type: 'currency', required: false, example: '320000.00' },
    { key: 'totalVat', label: 'Total VAT Rs.', type: 'currency', required: false, example: '57600.00' },
    { key: 'totalPriceWithVat', label: 'Total Price With VAT Rs.', type: 'currency', required: false, example: '377600.00' },
    { key: 'bankPiv', label: 'Bank / PIV', type: 'text', required: false, example: 'BOC' },
    { key: 'branch', label: 'Branch', type: 'text', required: false, example: 'Horana' },
    { key: 'bondNo', label: 'Bond No', type: 'text', required: false, example: 'BOC/BG/88' },
    { key: 'bidBondExpieredOn', label: 'Bid Bond Expired On', type: 'date', required: false, example: '2026-12-31' },
    { key: 'remarks', label: 'Remarks', type: 'text', required: false, maxLen: 500, example: 'Material 2 supply schedule' }
  ],
  lot_wise_bids: [
    { key: 'offerNo', label: 'Offer No', type: 'number', required: false, example: '1' },
    { key: 'nameAndAddress', label: 'Name & Address of the Bidder', type: 'text', required: true, maxLen: 500, example: 'Metro Scrap & Trading, Peliyagoda' },
    { key: 'duplicateReceived', label: 'Duplicate Received', type: 'text', required: false, example: 'Yes' },
    { key: 'lotNo', label: 'Lot No', type: 'text', required: false, example: '1' },
    { key: 'priceExclVat', label: 'Price (Excluding VAT)', type: 'currency', required: false, example: '250000.00' },
    { key: 'priceInclVat', label: 'Price (Including VAT)', type: 'currency', required: false, example: '295000.00' },
    { key: 'bankPiv', label: 'Bank / PIV', type: 'text', required: false, example: 'BOC' },
    { key: 'branch', label: 'Branch', type: 'text', required: false, example: 'Horana' },
    { key: 'bondNo', label: 'Bond No', type: 'text', required: false, example: 'BOC/BG/301' },
    { key: 'bidBondExpieredOn', label: 'Bid Bond Expired On', type: 'date', required: false, example: '2026-12-31' },
    { key: 'noOfPages', label: 'No of Pages', type: 'number', required: false, example: '10' },
    { key: 'remarks', label: 'Remarks', type: 'text', required: false, maxLen: 500, example: 'Inspected lots' }
  ],
  poles_supply: [
    { key: 'offerNo', label: 'Offer No', type: 'number', required: false, example: '1' },
    { key: 'nameAndAddress', label: 'Name & Address of the Bidder', type: 'text', required: true, maxLen: 500, example: 'Ceylon Concrete Poles Ltd, Homagama' },
    { key: 'duplicate', label: 'Duplicate', type: 'text', required: false, example: 'Yes' },
    { key: 'unitPriceFigures', label: 'Unit Price per Pole in Figures Rs.', type: 'currency', required: false, example: '42500.00' },
    { key: 'unitPriceWords', label: 'Unit Price per Pole in Words', type: 'text', required: false, example: 'Forty Two Thousand Five Hundred' },
    { key: 'totalWithoutVat', label: 'Total Amount Without VAT Rs.', type: 'currency', required: false, example: '12750000.00' },
    { key: 'totalVat', label: 'Total VAT Component Rs.', type: 'currency', required: false, example: '2295000.00' },
    { key: 'totalWithVat', label: 'Total Amount with VAT Rs.', type: 'currency', required: false, example: '15045000.00' },
    { key: 'bankPiv', label: 'Bank / PIV', type: 'text', required: false, example: 'Commercial Bank' },
    { key: 'branch', label: 'Branch', type: 'text', required: false, example: 'Horana' },
    { key: 'bondNo', label: 'Bond No', type: 'text', required: false, example: 'CB/BG/909' },
    { key: 'bidBondExpiredOn', label: 'Bid Bond Expired On', type: 'date', required: false, example: '2026-12-31' },
    { key: 'noOfPages', label: 'No of Pages', type: 'number', required: false, example: '28' },
    { key: 'remarks', label: 'Remarks', type: 'text', required: false, maxLen: 500, example: 'SLS certified' }
  ],
  canteen_services: [
    { key: 'offerNo', label: 'Applicant No', type: 'number', required: false, example: '1' },
    { key: 'nameAndAddress', label: 'Applicant Name & Address', type: 'text', required: true, maxLen: 500, example: 'Perera Catering Services, No. 12, High Level Rd, Homagama' },
    { key: 'remarks', label: 'Remarks', type: 'text', required: false, maxLen: 500, example: 'Complete item price schedule attached' }
  ],
  it_related_items: [
    { key: 'offerNo', label: 'Offer No', type: 'number', required: false, example: '1' },
    { key: 'nameAndAddress', label: 'Name & Address of the Bidder', type: 'text', required: true, maxLen: 500, example: 'TechZone Solutions (Pvt) Ltd, Colombo 03' },
    { key: 'itemDescription', label: 'Description of Items', type: 'text', required: false, example: 'Desktop Computer Core i7 16GB RAM' },
    { key: 'qty', label: 'Qty', type: 'number', required: false, example: '10' },
    { key: 'makeModel', label: 'Make/Model', type: 'text', required: false, example: 'Dell OptiPlex 7010' },
    { key: 'unitPriceWithoutVat', label: 'Unit Price without VAT Rs.', type: 'currency', required: false, example: '245000.00' },
    { key: 'totalPriceWithoutVat', label: 'Total Price without VAT Rs.', type: 'currency', required: false, example: '2450000.00' },
    { key: 'totalVat', label: 'Total VAT Rs.', type: 'currency', required: false, example: '441000.00' },
    { key: 'totalPriceWithVat', label: 'Total Price with VAT', type: 'currency', required: false, example: '2891000.00' },
    { key: 'remarks', label: 'Remarks', type: 'text', required: false, maxLen: 500, example: '3 year warranty included' }
  ],
  civil_boq_numbered: [
    { key: 'offerNo', label: 'Offer No', type: 'number', required: false, example: '1' },
    { key: 'nameAndAddress', label: 'Name & Address of the Bidder', type: 'text', required: true, maxLen: 500, example: 'Apex Civil Engineering (Pvt) Ltd, Kottawa' },
    { key: 'billNo', label: 'Bill No.', type: 'text', required: false, maxLen: 20, example: 'Bill No. 01' },
    { key: 'billDescription', label: 'Description', type: 'text', required: false, maxLen: 200, example: 'Preliminaries' },
    { key: 'billAmount', label: 'Bill Amount (Rs.)', type: 'currency', required: false, example: '1500000.00' },
    { key: 'duplicateReceived', label: 'Duplicate Received', type: 'text', required: false, example: 'Yes' },
    { key: 'bankPiv', label: 'Bank / PIV', type: 'text', required: false, example: 'BOC' },
    { key: 'bondNo', label: 'Bond No', type: 'text', required: false, example: 'BOC/BG/2026/12' },
    { key: 'bidBondExpiredOn', label: 'Bid Bond Expired On', type: 'date', required: false, example: '2026-12-31' },
    { key: 'remarks', label: 'Remarks', type: 'text', required: false, maxLen: 500, example: 'CIDA Grade C5' }
  ]
};
TEMPLATE_COLUMNS.materials_supply = TEMPLATE_COLUMNS.material_1;
TEMPLATE_COLUMNS.circuit_breakers = TEMPLATE_COLUMNS.material_1;
TEMPLATE_COLUMNS.bolts_nuts = TEMPLATE_COLUMNS.material_2;
TEMPLATE_COLUMNS.civil_boq_named = TEMPLATE_COLUMNS.civil_boq_numbered;

function sanitizeCellText(val, maxLen = 200) {
  if (val === undefined || val === null) return '';
  let str = String(val)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();
  // Strip leading formula characters if someone pasted a formula string
  if (/^[=@]/.test(str)) {
    str = str.replace(/^[=@]+/, '').trim();
  }
  if (str.length > maxLen) {
    str = str.slice(0, maxLen);
  }
  return str;
}

function isValidNumericValue(val) {
  if (!val) return true;
  const cleaned = String(val).replace(/^(Rs\.?|LKR)\s*/i, '').replace(/\/-$/, '').replace(/,/g, '').trim();
  if (!cleaned) return true;
  return !Number.isNaN(Number(cleaned)) && Number.isFinite(Number(cleaned));
}

function isValidDateValue(val) {
  if (!val) return true;
  const str = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const d = new Date(str);
    return !Number.isNaN(d.getTime());
  }
  if (/^\d{1,2}[./-]\d{1,2}[./-]\d{2,4}$/.test(str)) {
    return true;
  }
  const d = new Date(str);
  return !Number.isNaN(d.getTime());
}

function autoMatchColumns(detectedHeaders, targetFields) {
  const mapping = {};
  const normalize = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

  for (const header of detectedHeaders) {
    const normH = normalize(header);
    if (!normH) {
      mapping[header] = '';
      continue;
    }

    let matchedKey = '';
    for (const field of targetFields) {
      const normLabel = normalize(field.label);
      const normKey = normalize(field.key);
      if (normH === normLabel || normH === normKey) {
        matchedKey = field.key;
        break;
      }
    }

    if (!matchedKey) {
      // Partial / alias matching
      for (const field of targetFields) {
        const normLabel = normalize(field.label);
        if (normH.includes(normLabel) || normLabel.includes(normH)) {
          matchedKey = field.key;
          break;
        }
      }
    }

    mapping[header] = matchedKey;
  }
  return mapping;
}

function validateAndMapRows(rawRows, mapping, targetFields) {
  const fieldByKey = {};
  for (const f of targetFields) {
    fieldByKey[f.key] = f;
  }

  const processedRows = [];
  let validCount = 0;
  let errorCount = 0;

  for (let i = 0; i < rawRows.length; i++) {
    const raw = rawRows[i];
    const mappedValues = {};
    const errors = [];

    for (const [header, fieldKey] of Object.entries(mapping)) {
      if (!fieldKey || !fieldByKey[fieldKey]) continue;
      const fieldDef = fieldByKey[fieldKey];
      // Lookup either from raw[header] or directly from raw[fieldKey] if already mapped
      const rawVal = raw[header] !== undefined ? raw[header] : raw[fieldKey];
      let cellVal = sanitizeCellText(rawVal, fieldDef.maxLen || 200);
      if (fieldKey === 'duplicate' || fieldKey === 'duplicateReceived') {
        cellVal = normalizeDuplicateValue(cellVal);
      }
      mappedValues[fieldKey] = cellVal;

      if (cellVal) {
        if ((fieldDef.type === 'number' || fieldDef.type === 'currency') && !isValidNumericValue(cellVal)) {
          errors.push(`Invalid ${fieldDef.type} in "${fieldDef.label}": ${cellVal}`);
        } else if (fieldDef.type === 'date' && !isValidDateValue(cellVal)) {
          errors.push(`Invalid date in "${fieldDef.label}": ${cellVal}`);
        }
      }
    }

    if (!mappedValues.nameAndAddress || !mappedValues.nameAndAddress.trim()) {
      errors.push('Missing Bidder Name & Address');
    }

    const isValid = errors.length === 0;
    if (isValid) validCount++;
    else errorCount++;

    processedRows.push({
      rowNumber: i + 1,
      values: mappedValues,
      valid: isValid,
      errors
    });
  }

  return {
    rows: processedRows,
    totalRows: processedRows.length,
    validCount,
    errorCount
  };
}

function parseUploadedBuffer(buffer) {
  const workbook = XLSX.read(buffer, {
    type: 'buffer',
    cellFormula: false,
    cellHTML: false,
    cellDates: true
  });

  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('The uploaded file contains no worksheets.');
  }

  const sheet = workbook.Sheets[firstSheetName];
  const jsonRows = XLSX.utils.sheet_to_json(sheet, {
    defval: '',
    raw: false
  });

  if (!jsonRows || jsonRows.length === 0) {
    throw new Error('The uploaded file is empty or has no data rows.');
  }

  if (jsonRows.length > MAX_IMPORT_ROWS) {
    throw new Error(`File exceeds maximum allowed limit of ${MAX_IMPORT_ROWS} rows (found ${jsonRows.length}).`);
  }

  const detectedHeaders = Object.keys(jsonRows[0] || {});
  return { detectedHeaders, rawRows: jsonRows };
}

/**
 * GET /api/opening-sheet/template?sheetType=...
 */
exports.downloadImportTemplate = async (req, res, next) => {
  try {
    const sheetType = normalizeSheetType(req.query.sheetType);
    const columns = TEMPLATE_COLUMNS[sheetType] || TEMPLATE_COLUMNS.building_rental;

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Opening Sheet Template');

    worksheet.columns = columns.map((col) => ({
      header: col.label,
      key: col.key,
      width: Math.max(18, col.label.length + 4)
    }));

    // Style header row
    const headerRow = worksheet.getRow(1);
    headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    headerRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF8B0A2B' }
    };

    // For Civil Works, emit one example row per configured bill (or 3 default bills if none saved yet)
    if (sheetType === 'civil_boq_numbered' || sheetType === 'civil_boq_named') {
      const tplConfig = openingConfig.TEMPLATES[sheetType] || openingConfig.TEMPLATES.civil_boq_numbered;
      let savedSheet = null;
      if (req.query.tenderId) {
        savedSheet = await TenderOpeningSheet.findOne({ tender_id: req.query.tenderId }).lean().catch(() => null);
      }
      const normCivil = validateAndNormalizeCivilItems({
        civilBillItems: savedSheet?.civil_bill_items,
        billItems: savedSheet?.bill_items,
        defaultItems: tplConfig.defaultBillItems || []
      });
      const billRows = normCivil.plainBillItems.length > 0
        ? normCivil.plainBillItems
        : [
            { billNo: 'Bill No. 01', description: 'Preliminaries' },
            { billNo: 'Bill No. 02', description: 'Demolition' },
            { billNo: 'Bill No. 03', description: 'Construction of road' }
          ];
      billRows.forEach((bill, idx) => {
        const rowData = {};
        for (const col of columns) {
          if (col.key === 'billNo') rowData[col.key] = bill.billNo || '';
          else if (col.key === 'billDescription') rowData[col.key] = bill.description || '';
          else if (col.key === 'billAmount') rowData[col.key] = idx === 0 ? (col.example || '') : '';
          else rowData[col.key] = idx === 0 ? (col.example || '') : (col.key === 'offerNo' ? '1' : (col.key === 'nameAndAddress' ? (col.example || '') : ''));
        }
        worksheet.addRow(rowData);
      });
    } else {
      // Add one example row
      const exampleData = {};
      for (const col of columns) {
        exampleData[col.key] = col.example || '';
      }
      worksheet.addRow(exampleData);
    }

    const buffer = await workbook.xlsx.writeBuffer();
    const filename = `Opening_Sheet_Template_${sheetType}.xlsx`;

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(Buffer.from(buffer));
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/tenders/:id/opening-sheet/import-preview
 */
exports.previewImport = async (req, res, next) => {
  try {
    if (!req.file || !req.file.buffer) {
      return res.status(400).json({ message: 'Please upload an Excel (.xlsx, .xls) or CSV file.' });
    }

    const sheetType = normalizeSheetType(req.body.sheetType);
    const targetFields = TEMPLATE_COLUMNS[sheetType] || TEMPLATE_COLUMNS.building_rental;

    const { detectedHeaders, rawRows } = parseUploadedBuffer(req.file.buffer);
    const mapping = autoMatchColumns(detectedHeaders, targetFields);
    const validation = validateAndMapRows(rawRows, mapping, targetFields);

    res.json({
      sheetType,
      detectedHeaders,
      targetFields: targetFields.map((f) => ({ key: f.key, label: f.label, type: f.type, required: !!f.required })),
      mapping,
      rawRows: rawRows.slice(0, MAX_IMPORT_ROWS),
      previewRows: validation.rows.slice(0, 20),
      totalRows: validation.totalRows,
      validCount: validation.validCount,
      errorCount: validation.errorCount
    });
  } catch (err) {
    return res.status(400).json({ message: err.message || 'Failed to parse uploaded file.' });
  }
};

/**
 * POST /api/tenders/:id/opening-sheet/import
 */
exports.confirmImport = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { sheetType: rawType, mode = 'replace', rows = [], mapping = {} } = req.body;

    const tender = await Record.findById(id);
    if (!tender) {
      return res.status(404).json({ message: 'Tender record not found.' });
    }

    const sheetType = normalizeSheetType(rawType);
    const targetFields = TEMPLATE_COLUMNS[sheetType] || TEMPLATE_COLUMNS.building_rental;

    if (!Array.isArray(rows) || rows.length === 0) {
      return res.status(400).json({ message: 'No rows provided for import.' });
    }
    if (rows.length > MAX_IMPORT_ROWS) {
      return res.status(400).json({ message: `Maximum ${MAX_IMPORT_ROWS} rows allowed per import.` });
    }

    // Re-validate server-side
    const validation = validateAndMapRows(rows, mapping, targetFields);
    const validRows = validation.rows.filter((r) => r.valid);

    if (validRows.length === 0) {
      return res.status(400).json({ message: 'No valid rows found to import.' });
    }

    let sheet = await TenderOpeningSheet.findOne({ tender_id: id });
    if (!sheet) {
      sheet = new TenderOpeningSheet({
        tender_id: id,
        sheet_type: sheetType,
        bidders: []
      });
    }

    const isCivilSheet = sheetType === 'civil_boq_numbered' || sheetType === 'civil_boq_named';
    const tplConfig = openingConfig.TEMPLATES[sheetType] || {};
    let civilNorm = isCivilSheet
      ? validateAndNormalizeCivilItems({
          civilBillItems: sheet.civil_bill_items,
          billItems: sheet.bill_items,
          defaultItems: tplConfig.defaultBillItems || []
        })
      : null;

    // Group multi-row layouts by Offer No when applicable
    const multiRowTypes = ['security_services', 'janitorial_services', 'material_1', 'material_2', 'materials_supply', 'circuit_breakers', 'bolts_nuts', 'lot_wise_bids', 'civil_boq_numbered', 'civil_boq_named'];
    const groupedMap = new Map();

    const matchOrCreateCivilBillId = (v) => {
      if (!civilNorm) return '';
      const rawBillNo = String(v.billNo || '').trim().toLowerCase();
      const rawDesc = String(v.billDescription || '').trim().toLowerCase();
      if (!rawBillNo && !rawDesc) return '';
      const existingBills = civilNorm.fullItems.filter((it) => isCivilBillRow(it));
      const matched = existingBills.find(
        (b) =>
          (rawBillNo && String(b.billNo || '').trim().toLowerCase() === rawBillNo) ||
          (rawDesc && String(b.description || '').trim().toLowerCase() === rawDesc)
      );
      if (matched) return matched.id;
      if (existingBills.length < 50) {
        const newIdx = existingBills.length + 1;
        const newBill = {
          id: `bill_imp_${Date.now()}_${newIdx}`,
          billNo: String(v.billNo || `Bill No. ${String(newIdx).padStart(2, '0')}`).trim(),
          description: String(v.billDescription || `Bill Item ${newIdx}`).trim().slice(0, 200),
          bold: false,
          spansLeft: false,
          rowType: 'bill'
        };
        const tailSummaries = civilNorm.fullItems.filter((it) => !isCivilBillRow(it));
        civilNorm.fullItems = [...existingBills, newBill, ...tailSummaries];
        civilNorm.plainBillItems.push({ id: newBill.id, billNo: newBill.billNo, description: newBill.description });
        return newBill.id;
      }
      return '';
    };

    validRows.forEach((r, idx) => {
      const v = r.values;
      const offerKey = multiRowTypes.includes(sheetType)
        ? (v.offerNo
            ? `offer_${v.offerNo}`
            : (isCivilSheet && v.nameAndAddress ? `bidder_${String(v.nameAndAddress).trim().toLowerCase()}` : `row_${idx}_${Date.now()}`))
        : `row_${idx}_${Date.now()}`;

      const matchedCivilBillId = isCivilSheet ? matchOrCreateCivilBillId(v) : '';

      if (!groupedMap.has(offerKey)) {
        const bidderId = `b_${Date.now()}_${idx}_${Math.random().toString(36).substring(2, 6)}`;
        const bidderObj = {
          id: bidderId,
          bidderId,
          offerNo: v.offerNo || '',
          name: v.nameAndAddress || '',
          nameAndAddress: v.nameAndAddress || '',
          bidderNameAddress: v.nameAndAddress || '',
          duplicateReceived: normalizeDuplicateValue(v.duplicateReceived || v.duplicate || ''),
          duplicate: normalizeDuplicateValue(v.duplicate || v.duplicateReceived || ''),
          bankPiv: v.bankPiv || '',
          branch: v.branch || '',
          bondNo: v.bondNo || '',
          bidBondExpiredOn: v.bidBondExpiredOn || v.bidBondExpieredOn || v.bidBondExpiredDate || '',
          bidBondExpieredOn: v.bidBondExpieredOn || v.bidBondExpiredOn || '',
          bidBondExpiredDate: v.bidBondExpiredDate || v.bidBondExpiredOn || '',
          noOfPages: v.noOfPages || '',
          remarks: v.remarks || '',
          values: { ...v },
          ...(isCivilSheet ? { amounts: {} } : {}),
          ...v
        };

        if (isCivilSheet && matchedCivilBillId && v.billAmount !== undefined && String(v.billAmount).trim() !== '') {
          bidderObj.amounts[matchedCivilBillId] = String(v.billAmount).trim();
        }

        // For building_rental, also populate col_0..col_3 keys
        if (sheetType === 'building_rental') {
          bidderObj.values.col_0 = v.nameAndAddress || '';
          bidderObj.values.col_1 = v.monthlyRental || '';
          bidderObj.values.col_2 = v.sqft || '';
          bidderObj.values.col_3 = v.remarks || '';
        }

        groupedMap.set(offerKey, bidderObj);
      } else {
        // Merge additional lot/item/bill rows into existing bidder
        const existing = groupedMap.get(offerKey);
        if (sheetType === 'lot_wise_bids') {
          existing.lots = existing.lots || [{ lotNo: existing.lotNo, priceExclVat: existing.priceExclVat, priceInclVat: existing.priceInclVat }];
          existing.lots.push({ lotNo: v.lotNo, priceExclVat: v.priceExclVat, priceInclVat: v.priceInclVat });
        } else if (sheetType === 'material_1' || sheetType === 'material_2' || sheetType === 'materials_supply' || sheetType === 'circuit_breakers' || sheetType === 'bolts_nuts') {
          existing.items = existing.items || [{ itemDescription: existing.itemDescription, qty: existing.qty, unitPriceWithoutVat: existing.unitPriceWithoutVat }];
          existing.items.push({ itemDescription: v.itemDescription, qty: v.qty, unitPriceWithoutVat: v.unitPriceWithoutVat });
        } else if (isCivilSheet && matchedCivilBillId && v.billAmount !== undefined && String(v.billAmount).trim() !== '') {
          existing.amounts = existing.amounts || {};
          existing.amounts[matchedCivilBillId] = String(v.billAmount).trim();
        }
      }
    });

    if (isCivilSheet && civilNorm) {
      sheet.civil_bill_items = civilNorm.fullItems;
      sheet.bill_items = civilNorm.plainBillItems;
    }

    const newBidders = Array.from(groupedMap.values());

    const existingBidders = Array.isArray(sheet.bidders) ? sheet.bidders : [];
    const combinedBidders = mode === 'append' ? [...existingBidders, ...newBidders] : newBidders;

    // Auto-number offerNo 1..N
    const finalBidders = combinedBidders.map((b, i) => ({
      ...b,
      offerNo: String(i + 1)
    }));

    sheet.sheet_type = sheetType;
    sheet.bidders = finalBidders;
    sheet.row_count = Math.max(1, finalBidders.length);
    sheet.updated_by = req.user._id || req.user.id;
    await sheet.save();

    // Sync with Record.bidders & Record.opening_sheet_data.bidders
    tender.bidders = finalBidders;
    if (!tender.opening_sheet_data) tender.opening_sheet_data = {};
    tender.opening_sheet_data.bidders = finalBidders;
    tender.opening_sheet_data.rowCount = sheet.row_count;
    tender.markModified('bidders');
    tender.markModified('opening_sheet_data');
    await tender.save();

    await AuditLog.create({
      action: 'OPENING_SHEET_IMPORT',
      entityType: 'TenderOpeningSheet',
      entityId: sheet._id,
      details: {
        tenderId: id,
        tenderNumber: tender.tender_number,
        sheetType,
        mode,
        importedRowsCount: validRows.length,
        totalBiddersCount: finalBidders.length
      }
    }, req).catch((e) => console.error('AuditLog error:', e.message));

    res.json({
      message: `Successfully imported ${validRows.length} row(s) (${finalBidders.length} bidder(s)).`,
      importedCount: validRows.length,
      biddersCount: finalBidders.length,
      sheetType
    });
  } catch (err) {
    next(err);
  }
};
