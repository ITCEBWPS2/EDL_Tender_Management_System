/**
 * Opening Sheet Embedded Types and Helper Constants
 *
 * Supported Sheet Types:
 * 1. building_rental     (Building Rental)
 * 2. vehicle_hiring      (Vehicle Hiring)
 * 3. security_services   (Security Services)
 * 4. janitorial_services (Janitorial Services)
 * 5. material_1          (Material 1; legacy alias: materials_supply)
 * 6. material_2          (Material 2)
 * 7. poles_supply        (Poles Supply)
 * 8. lot_wise_bids       (Unserviceable Items)
 */

export interface SheetBidder {
  bidderId: string; // Stable unique ID (e.g. "b_1711234567_0")
  name: string; // Bidder Name
  address: string; // Bidder Address
  nameAndAddress?: string; // Legacy format composite
  // Template specific fields:
  monthlyRental?: string; // Building Rental
  sqft?: string; // Building Rental (saft)
  saft?: string;
  duplicateReceived?: string; // Vehicle, Security, Janitorial, etc. (Yes/No or originals/duplicates)
  duplicate?: string;
  capitalCost?: string; // Vehicle Hiring
  runningCost?: string; // Vehicle Hiring
  fuelEconomy?: string; // Vehicle Hiring
  priceExclVat?: string; // Vehicle Hiring, Poles, etc.
  vatComponent?: string; // Vehicle Hiring, Poles, etc.
  priceInclVat?: string; // Vehicle Hiring, Poles, etc.
  vehicleDetails?: string; // Vehicle Hiring (Registration, Year, Make/Model)
  noOfPages?: string | number; // Common
  remarks?: string; // Common
  // Security Services
  ratesShiftWithoutFirearms?: string;
  totalShiftAmount366Days?: string;
  // Janitorial Services
  janitorRatePerDay?: string;
  supervisorRatePerDay?: string;
  totalPricePerYear?: string;
  // Materials Supply & Poles Supply
  unitPriceFigures?: string;
  unitPriceWords?: string;
  totalWithoutVat?: string;
  totalVat?: string;
  totalWithVat?: string;
  // Lots for lot_wise_bids
  lotPrices?: Array<{ lotNo: number; priceExclVat: string; priceInclVat: string }>;
  // Bid Security metadata captured on sheet if any
  bankPiv?: string;
  bondNo?: string;
  bidBondExpiredDate?: string;
  bidBondExpiredOn?: string;
}

export interface EmbeddedOpeningSheetData {
  sheetType: 'building_rental' | 'vehicle_hiring' | 'security_services' | 'janitorial_services' | 'material_1' | 'material_2' | 'materials_supply' | 'lot_wise_bids' | 'poles_supply';
  openingDate?: string;
  openingTime?: string;
  sheetDescription?: string;
  bidSecurityAmount?: string;
  footerText?: string;
  tableColumns?: string[];
  bidders: SheetBidder[];
  // Specific templates metadata
  items?: Array<{ description: string; qty: string; unit: string }>;
  locationRows?: Array<{ name: string; janitors: string; supervisors: string; daysPerMonth: string }>;
  lotCount?: number;
  descriptionRowA?: string;
  descriptionRowB?: string;
  totalRowLabel?: string;
  companyHeading?: string;
}

export function generateBidderId(): string {
  return `bidder_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
}

export function createEmptyBidder(sheetType: string, index: number = 0): SheetBidder {
  return {
    bidderId: generateBidderId(),
    name: '',
    address: '',
    nameAndAddress: '',
    noOfPages: '',
    remarks: '',
    duplicateReceived: 'Yes',
    duplicate: 'Yes'
  };
}
