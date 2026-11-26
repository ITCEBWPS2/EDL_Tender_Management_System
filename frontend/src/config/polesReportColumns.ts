/**
 * Shared Column Configuration for Poles Report
 * TypeScript mirror of backend/src/config/polesReportColumns.js
 *
 * EXACT 22 COLUMNS FROM THE "POLES" SHEET:
 * 1.  Tender
 * 2.  Type of the Pole
 * 3.  PL Code
 * 4.  Total no. of Poles
 * 5.  Tender Opening Date
 * 6.  Awarded to.
 * 7.  Awarded Date
 * 8.  Unit Price LKR
 * 9.  Performance Bond expiry
 * 10. Serial Numbers Assigned
 * 11. Batch No.
 * 12. Batch Quanty
 * 13. Delivery Due Date
 * 14. Ready Letter Received Date
 * 15. Serial Numbers
 * 16. Testing Team Appointed Date
 * 17. Team Members
 * 18. Test Report Received on
 * 19. Test Pass (Yes/No)
 * 20. Delivered Quantity
 * 21. GRN signed date
 * 22. Payment processed date
 */

export interface PolesReportColumnDef {
  index: number;
  key: string;
  header: string;
  align: 'left' | 'center' | 'right';
  excelWidth: number;
  pdfWidth: number;
  minWidthPx: number;
  mergeLevel: 'tender' | 'supplier' | 'batch';
}

export const POLES_REPORT_COLUMNS: PolesReportColumnDef[] = [
  { index: 1,  key: 'tender',                   header: 'Tender',                      align: 'left',   excelWidth: 22, pdfWidth: 54, minWidthPx: 140, mergeLevel: 'tender'   },
  { index: 2,  key: 'typeOfPole',               header: 'Type of the Pole',            align: 'left',   excelWidth: 26, pdfWidth: 62, minWidthPx: 170, mergeLevel: 'tender'   },
  { index: 3,  key: 'plCode',                   header: 'PL Code',                     align: 'center', excelWidth: 12, pdfWidth: 36, minWidthPx: 85,  mergeLevel: 'tender'   },
  { index: 4,  key: 'totalNoOfPoles',           header: 'Total no. of Poles',          align: 'right',  excelWidth: 14, pdfWidth: 38, minWidthPx: 105, mergeLevel: 'tender'   },
  { index: 5,  key: 'tenderOpeningDate',        header: 'Tender Opening Date',         align: 'center', excelWidth: 16, pdfWidth: 46, minWidthPx: 115, mergeLevel: 'tender'   },
  { index: 6,  key: 'awardedTo',                header: 'Awarded to.',                 align: 'left',   excelWidth: 24, pdfWidth: 62, minWidthPx: 160, mergeLevel: 'supplier' },
  { index: 7,  key: 'awardedDate',              header: 'Awarded Date',                align: 'center', excelWidth: 15, pdfWidth: 46, minWidthPx: 110, mergeLevel: 'supplier' },
  { index: 8,  key: 'unitPriceLkr',             header: 'Unit Price LKR',              align: 'right',  excelWidth: 17, pdfWidth: 50, minWidthPx: 120, mergeLevel: 'supplier' },
  { index: 9,  key: 'performanceBondExpiry',     header: 'Performance Bond expiry',     align: 'center', excelWidth: 18, pdfWidth: 48, minWidthPx: 130, mergeLevel: 'supplier' },
  { index: 10, key: 'serialNumbersAssigned',    header: 'Serial Numbers Assigned',     align: 'left',   excelWidth: 22, pdfWidth: 56, minWidthPx: 150, mergeLevel: 'batch'    },
  { index: 11, key: 'batchNo',                  header: 'Batch No.',                   align: 'center', excelWidth: 11, pdfWidth: 34, minWidthPx: 85,  mergeLevel: 'batch'    },
  { index: 12, key: 'batchQuantity',            header: 'Batch Quanty',                align: 'right',  excelWidth: 12, pdfWidth: 36, minWidthPx: 95,  mergeLevel: 'batch'    },
  { index: 13, key: 'deliveryDueDate',          header: 'Delivery Due Date',           align: 'center', excelWidth: 16, pdfWidth: 46, minWidthPx: 110, mergeLevel: 'batch'    },
  { index: 14, key: 'readyLetterReceivedDate',   header: 'Ready Letter Received Date',  align: 'center', excelWidth: 20, pdfWidth: 52, minWidthPx: 135, mergeLevel: 'batch'    },
  { index: 15, key: 'testedSerialNumbers',      header: 'Serial Numbers',              align: 'left',   excelWidth: 22, pdfWidth: 56, minWidthPx: 150, mergeLevel: 'batch'    },
  { index: 16, key: 'testingTeamAppointedDate', header: 'Testing Team Appointed Date', align: 'center', excelWidth: 18, pdfWidth: 50, minWidthPx: 130, mergeLevel: 'batch'    },
  { index: 17, key: 'teamMembers',              header: 'Team Members',                align: 'left',   excelWidth: 22, pdfWidth: 58, minWidthPx: 150, mergeLevel: 'batch'    },
  { index: 18, key: 'testReportReceivedOn',     header: 'Test Report Received on',     align: 'center', excelWidth: 17, pdfWidth: 48, minWidthPx: 125, mergeLevel: 'batch'    },
  { index: 19, key: 'testPass',                 header: 'Test Pass (Yes/No)',          align: 'center', excelWidth: 14, pdfWidth: 38, minWidthPx: 95,  mergeLevel: 'batch'    },
  { index: 20, key: 'deliveredQuantity',        header: 'Delivered Quantity',          align: 'right',  excelWidth: 14, pdfWidth: 38, minWidthPx: 100, mergeLevel: 'batch'    },
  { index: 21, key: 'grnSignedDate',            header: 'GRN signed date',             align: 'center', excelWidth: 15, pdfWidth: 46, minWidthPx: 110, mergeLevel: 'batch'    },
  { index: 22, key: 'paymentProcessedDate',     header: 'Payment processed date',      align: 'center', excelWidth: 17, pdfWidth: 48, minWidthPx: 125, mergeLevel: 'batch'    }
];

export default POLES_REPORT_COLUMNS;
