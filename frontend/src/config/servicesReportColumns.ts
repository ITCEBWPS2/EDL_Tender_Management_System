/**
 * Shared Column Configuration for Services Report
 * TypeScript mirror of backend/src/config/servicesReportColumns.js
 *
 * EXACT 10 COLUMNS FROM THE "SERVICES" SHEET:
 * 1.  No
 * 2.  Tender No
 * 3.  Description
 * 4.  Service Type (Janitorial/ Security/ Building/ Vehicle)
 * 5.  Tender Opening Date
 * 6.  Awarded to.
 * 7.  Awarded Date
 * 8.  Awarded Price -Total Ex VAT
 * 9.  Contract Period
 * 10. Performance Bond Expiry Date
 */

export interface ServicesReportColumnDef {
  index: number;
  key: string;
  header: string;
  align: 'left' | 'center' | 'right';
  excelWidth: number;
  pdfWidth: number;
  minWidthPx: number;
}

export const SERVICES_REPORT_COLUMNS: ServicesReportColumnDef[] = [
  { index: 1,  key: 'no',                    header: 'No',                                                 align: 'center', excelWidth: 8,  pdfWidth: 32,  minWidthPx: 60  },
  { index: 2,  key: 'tenderNo',              header: 'Tender No',                                          align: 'center', excelWidth: 20, pdfWidth: 85,  minWidthPx: 140 },
  { index: 3,  key: 'description',           header: 'Description',                                        align: 'left',   excelWidth: 38, pdfWidth: 170, minWidthPx: 260 },
  { index: 4,  key: 'serviceType',           header: 'Service Type (Janitorial/ Security/ Building/ Vehicle)', align: 'center', excelWidth: 24, pdfWidth: 95,  minWidthPx: 160 },
  { index: 5,  key: 'tenderOpeningDate',     header: 'Tender Opening Date',                                align: 'center', excelWidth: 16, pdfWidth: 65,  minWidthPx: 110 },
  { index: 6,  key: 'awardedTo',             header: 'Awarded to.',                                        align: 'left',   excelWidth: 26, pdfWidth: 110, minWidthPx: 180 },
  { index: 7,  key: 'awardedDate',           header: 'Awarded Date',                                       align: 'center', excelWidth: 15, pdfWidth: 65,  minWidthPx: 110 },
  { index: 8,  key: 'awardedPriceExVat',     header: 'Awarded Price -Total Ex VAT',                        align: 'right',  excelWidth: 22, pdfWidth: 95,  minWidthPx: 140 },
  { index: 9,  key: 'contractPeriod',        header: 'Contract Period',                                    align: 'center', excelWidth: 26, pdfWidth: 110, minWidthPx: 170 },
  { index: 10, key: 'performanceBondExpiry', header: 'Performance Bond Expiry Date',                       align: 'center', excelWidth: 20, pdfWidth: 85,  minWidthPx: 130 }
];

export default SERVICES_REPORT_COLUMNS;
