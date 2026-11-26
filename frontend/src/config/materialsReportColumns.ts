/**
 * Shared Column Configuration for Materials Report (Frontend)
 * Mirrors backend/src/config/materialsReportColumns.js
 *
 * EXACT 9 COLUMNS FROM THE "MATERIALS" SHEET:
 * 1. Item Code
 * 2. Material Name
 * 3. Tender or Quotation No
 * 4. Quantity
 * 5. Awarded to
 * 6. Award date
 * 7. Unit Price -LKR
 * 8. Total Price
 * 9. Payement Date
 */

export interface MaterialReportColumn {
  index: number;
  key: string;
  header: string;
  align: 'left' | 'center' | 'right';
  excelWidth: number;
  pdfWidth: number;
  minWidthPx: number;
}

export const MATERIALS_REPORT_COLUMNS: MaterialReportColumn[] = [
  { index: 1, key: 'itemCode',             header: 'Item Code',               align: 'center', excelWidth: 14, pdfWidth: 65,  minWidthPx: 95  },
  { index: 2, key: 'materialName',         header: 'Material Name',           align: 'left',   excelWidth: 44, pdfWidth: 200, minWidthPx: 280 },
  { index: 3, key: 'tenderOrQuotationNo',  header: 'Tender or Quotation No',  align: 'center', excelWidth: 22, pdfWidth: 95,  minWidthPx: 140 },
  { index: 4, key: 'quantityWithUnit',     header: 'Quantity',                align: 'right',  excelWidth: 15, pdfWidth: 65,  minWidthPx: 95  },
  { index: 5, key: 'awardedTo',            header: 'Awarded to',              align: 'left',   excelWidth: 26, pdfWidth: 110, minWidthPx: 160 },
  { index: 6, key: 'awardDate',            header: 'Award date',              align: 'center', excelWidth: 15, pdfWidth: 65,  minWidthPx: 100 },
  { index: 7, key: 'unitPriceLkr',         header: 'Unit Price -LKR',         align: 'right',  excelWidth: 18, pdfWidth: 75,  minWidthPx: 115 },
  { index: 8, key: 'totalPrice',           header: 'Total Price',             align: 'right',  excelWidth: 20, pdfWidth: 85,  minWidthPx: 125 },
  { index: 9, key: 'paymentDate',          header: 'Payement Date',           align: 'center', excelWidth: 16, pdfWidth: 65,  minWidthPx: 100 }
];
