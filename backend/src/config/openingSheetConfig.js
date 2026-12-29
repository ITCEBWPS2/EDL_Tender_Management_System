/**
 * Shared Tender Opening Sheet Templates Configuration
 *
 * Supports:
 * 1. "building_rental"    (Building Rental)    - 4 customizable columns, A4 landscape, 1 page up to 5 rows
 * 2. "vehicle_hiring"     (Vehicle Hiring)     - 14 columns with 2-level grouped headers,
 *    BOC OFFICIALS block, Receipt block, WPSII footer, A4 landscape, 1 page up to 5 rows.
 * 3. "security_services"   (Security Services)   - 18 columns with bid security group header,
 *    two-row bidder block (Row A & Row B description), vertically merged cells,
 *    BOC OFFICIALS block, Receipt block, A4 landscape, 1 page up to 4 blocks.
 * 4. "janitorial_services" (Janitorial Services) - 17 columns with two-level grouped headers,
 *    7-row bidder blocks (6 location rows + 1 total price row), vertically merged cells,
 *    BOC OFFICIALS block, Receipt block, A4 landscape, 1 page up to 2 blocks.
 * 5. "materials_supply"   (Materials Supply)   - 12 columns with bid security group header,
 *    multi-item bidder blocks, BOC OFFICIALS block, Receipt block, A4 landscape.
 * 6. "lot_wise_bids"      (Lot-wise Bids)      - 11 columns with two-level grouped headers
 *    (BID PRICES and VALUE OF THE BID SECURITY), multi-lot bidder blocks (each lot 1..N has separate
 *    prices and bid security cells; offer no, bidder name, duplicate, remarks vertically merged),
 *    BOC OFFICIALS block, Receipt block, WPSII footer, A4 landscape.
 *
 * Exactly preserves requested sheet spellings:
 * - "DISCRIPTION"
 * - "REGISTRA."
 * - "EXPIERD"
 * - "EXPIERED"
 * - "saft." (Building Rental)
 * - "Remaks" (Security Services)
 * - "REMAKS" (Janitorial Services / Materials Supply / Lot-wise Bids)
 */

const TEMPLATES = {
  building_rental: {
    key: 'building_rental',
    name: 'Building Rental',
    isColumnsEditable: true,
    defaultColumns: [
      'Name & Address of the Bidder',
      'Monthly Rental',
      'No. of saft.',
      'Remarks'
    ],
    minColumns: 2,
    maxColumns: 6,
    defaultRowCount: 3,
    minRowCount: 1,
    maxRowCount: 12,
    committeeHeading: 'Tender Opening Committee:',
    hasReceiptBlock: false,
    hasFooterText: false
  },
  vehicle_hiring: {
    key: 'vehicle_hiring',
    name: 'Vehicle Hiring',
    isColumnsEditable: false, // fixed grouped columns
    companyHeading: 'Electricity Distribution Lanka (Private) Limited',
    descriptionLabel: 'DISCRIPTION OF THE TENDER', // exact sheet spelling
    defaultBidSecurityAmount: '5,000/-',
    defaultFooterText: 'WPSII',
    defaultRowCount: 3,
    minRowCount: 1,
    maxRowCount: 10,
    committeeHeading: 'BOC OFFICIALS',
    hasReceiptBlock: true,
    hasFooterText: true,
    columns: [
      { key: 'offer_no', label: 'OFFER NO', widthPct: 5.0, colSpan: 1, rowSpan: 2 },
      { key: 'bidder_name_address', label: 'NAME & ADDRESS OF THE BIDDER', widthPct: 15.5, colSpan: 1, rowSpan: 2 },
      { key: 'duplicate_received', label: 'DUPLICATE RECEIVED', widthPct: 6.5, colSpan: 1, rowSpan: 2 },
      { key: 'capital_cost', label: 'CAPITAL COST (CC)', widthPct: 6.5, colSpan: 1, rowSpan: 2 },
      { key: 'running_cost', label: 'RUNNING COST (RC)', widthPct: 6.5, colSpan: 1, rowSpan: 2 },
      { key: 'fuel_economy', label: 'FUEL ECONOMY ( e )', widthPct: 6.5, colSpan: 1, rowSpan: 2 },
      { key: 'bid_prices_2000km', label: 'BID PRICES PER.(2000KM)', widthPct: 7.0, colSpan: 1, rowSpan: 2 },
      // Group: DETAILS OF THE VEHICLE (spans 3 cols: 8, 9, 10)
      { key: 'vehicle_no', group: 'DETAILS OF THE VEHICLE', label: 'VEHICLE NO', widthPct: 6.5, colSpan: 1, rowSpan: 1 },
      { key: 'year_of_registra', group: 'DETAILS OF THE VEHICLE', label: 'YEAR OF REGISTRA.', widthPct: 6.0, colSpan: 1, rowSpan: 1 }, // exact spelling
      { key: 'vehicle_type', group: 'DETAILS OF THE VEHICLE', label: 'VEHICLE TYPE', widthPct: 6.0, colSpan: 1, rowSpan: 1 },
      // Group: VALUE OF THE BID SECURITY {bidSecurityAmount} (spans 4 cols: 11, 12, 13, 14)
      { key: 'bank_piv', group: 'VALUE OF THE BID SECURITY', label: 'BANK / PIV', widthPct: 5.0, colSpan: 1, rowSpan: 1 },
      { key: 'branch', group: 'VALUE OF THE BID SECURITY', label: 'Branch', widthPct: 6.0, colSpan: 1, rowSpan: 1 },
      { key: 'bond_no', group: 'VALUE OF THE BID SECURITY', label: 'BOND NO:', widthPct: 5.0, colSpan: 1, rowSpan: 1 },
      { key: 'bid_bond_expierd_on', group: 'VALUE OF THE BID SECURITY', label: 'BID BOND EXPIERD ON', widthPct: 6.0, colSpan: 1, rowSpan: 1 }, // exact spelling
    ]
  },
  security_services: {
    key: 'security_services',
    name: 'Security Services',
    isColumnsEditable: false,
    companyHeading: 'ELECTRICITY DISTRIBUTION LANKA (PRIVATE) LIMITED',
    descriptionLabel: 'DISCRIPTION OF THE TENDER', // exact sheet spelling
    defaultBidSecurityAmount: 'RS.70,000.00',
    defaultDescriptionRowA: 'Per Person per 12 hr. shift Without firearms',
    defaultDescriptionRowB: 'Total amount for 366 days & 4 Units(Excluding Taxes)',
    defaultRowCount: 3, // bidder blocks
    minRowCount: 1,
    maxRowCount: 8,
    committeeHeading: 'BOC OFFICIALS',
    hasReceiptBlock: true,
    hasFooterText: false,
    columns: [
      { key: 'offer_no', label: 'OFFER NO', widthPct: 4.0, rowSpan: 2 },
      { key: 'bidder_name_address', label: 'NAME & ADDRESS OF THE BIDDER', widthPct: 13.5, rowSpan: 2 },
      { key: 'duplicate_received', label: 'DUPLICATE RECEIVED', widthPct: 5.0, rowSpan: 2 },
      { key: 'description', label: 'Description', widthPct: 11.5, rowSpan: 1 },
      { key: 'price_with_commission', label: 'Price Per 12 hour shift (with commission)(b)', widthPct: 5.5, rowSpan: 1 },
      { key: 'price_c', label: 'Price Per 12 hour shift (c)', widthPct: 5.5, rowSpan: 1 },
      { key: 'epf_employee', label: 'EPF (Paid to employee) (d)', widthPct: 4.8, rowSpan: 1 },
      { key: 'etf_employee', label: 'ETF (Paid to employee) (e)', widthPct: 4.8, rowSpan: 1 },
      { key: 'epf_shift', label: 'EPF (Paid from shift) (f)', widthPct: 4.8, rowSpan: 1 },
      { key: 'price_including_epf', label: 'Price Per 12 hour shift (Including EPF) (c-f)', widthPct: 5.5, rowSpan: 1 },
      { key: 'commission_shift', label: 'Commission for 12 hrs shift (per 1 day)(b-(c+d+e))', widthPct: 5.5, rowSpan: 1 },
      { key: 'total_cost_excl_vat', label: 'Total Cost excluding VAT', widthPct: 5.5, rowSpan: 1 },
      { key: 'vat_component', label: 'VAT Component', widthPct: 4.8, rowSpan: 1 },
      // Group: VALUE OF THE BID SECURITY {bidSecurityAmount} (cols 14, 15, 16, 17)
      { key: 'bank_piv', group: 'VALUE OF THE BID SECURITY', label: 'Bank / PIV', widthPct: 4.3, rowSpan: 1 },
      { key: 'branch', group: 'VALUE OF THE BID SECURITY', label: 'Branch', widthPct: 4.3, rowSpan: 1 },
      { key: 'bond_no', group: 'VALUE OF THE BID SECURITY', label: 'Bond No:', widthPct: 4.3, rowSpan: 1 },
      { key: 'bid_bond_expired_on', group: 'VALUE OF THE BID SECURITY', label: 'Bid Bond Expired On', widthPct: 4.8, rowSpan: 1 },
      { key: 'remarks', label: 'Remaks', widthPct: 4.7, rowSpan: 2 } // exact spelling "Remaks"
    ]
  },
  janitorial_services: {
    key: 'janitorial_services',
    name: 'Janitorial Services',
    isColumnsEditable: false,
    companyHeading: 'Electricity Distribution Lanka (Private) Limited',
    // defaultCompanyHeading uses the exact spelling from the physical sheet (note: "Limied" not "Limited")
    defaultCompanyHeading: 'Electricity Distribution Lanka (Private) Limied',
    descriptionLabel: 'DISCRIPTION OF THE TENDER', // exact sheet spelling
    defaultBidSecurityAmount: 'Rs.50,000.00',
    defaultRowCount: 2, // bidder blocks
    minRowCount: 1,
    maxRowCount: 6,
    committeeHeading: 'BOC OFFICIALS',
    hasReceiptBlock: true,
    hasFooterText: false,
    defaultLocationRows: [
      { name: 'Office of Area Engineer', janitors: '02', supervisors: '-', daysPerMonth: '26' },
      { name: 'Area Maintenance Unit', janitors: '01', supervisors: '', daysPerMonth: '26' },
      { name: 'Avissawell CSC', janitors: '01', supervisors: '', daysPerMonth: '26' },
      { name: 'Hanwella CSC', janitors: '01', supervisors: '', daysPerMonth: '26' },
      { name: 'Padukka CSC', janitors: '01', supervisors: '', daysPerMonth: '26' },
      { name: 'Avissawella Area', janitors: '-', supervisors: '01', daysPerMonth: '26' }
    ],
    defaultTotalRowLabel: 'Total price for janitorial service per year including cost of materials, janitors and Supervisors (including VAT)',
    columns: [
      { key: 'bidder_name_address', label: 'NAME & ADDRESS OF THE BIDDER', widthPct: 13.0, rowSpan: 2 },
      { key: 'duplicate_received', label: 'DUPLICATE RECEIVED', widthPct: 5.5, rowSpan: 2 },
      // Group 1: No. of employees to be employed (cols 3, 4)
      { key: 'janitors', group: 'No. of employees to be employed', label: 'Janitors', widthPct: 4.5, rowSpan: 1 },
      { key: 'supervisors', group: 'No. of employees to be employed', label: 'Supervisors', widthPct: 5.0, rowSpan: 1 },
      // Group 2: Rate per day per 1 employee (cols 5, 6)
      { key: 'rate_with_comm', group: 'Rate per day per 1 employee', label: 'With commission', widthPct: 5.5, rowSpan: 1 },
      { key: 'rate_without_comm', group: 'Rate per day per 1 employee', label: 'Without commission', widthPct: 5.5, rowSpan: 1 },
      { key: 'days_per_month', label: 'No of Days per month', widthPct: 4.8, rowSpan: 2 },
      { key: 'price_per_month_excl_vat', label: 'Total Price per month (Excluding VAT) (d)=a x c', widthPct: 6.8, rowSpan: 2 },
      { key: 'materials_per_month', label: 'Total Price for Materials and equipment per month (Excluding VAT) ( e )', widthPct: 7.2, rowSpan: 2 },
      { key: 'total_janitorial_per_month', label: 'Total Price for Janitorial Services (including expenses of materials & employees) per month (Excluding VAT) (f) = d+e', widthPct: 7.0, rowSpan: 2 },
      { key: 'vat_per_month', label: 'Total VAT Component per month (g)', widthPct: 5.5, rowSpan: 2 },
      { key: 'total_per_year_with_vat', label: 'Total Price per Year with VAT in SL Rupees I=(f+g)x12', widthPct: 6.8, rowSpan: 2 },
      // Group 3: Value of Bid Security Rs.{bidSecurityAmount} (cols 13, 14, 15, 16)
      { key: 'bank_piv', group: 'Value of Bid Security', label: 'Bank/PIV', widthPct: 4.3, rowSpan: 1 },
      { key: 'branch', group: 'Value of Bid Security', label: 'Branch', widthPct: 4.5, rowSpan: 1 },
      { key: 'bond_no', group: 'Value of Bid Security', label: 'Bond No.', widthPct: 4.3, rowSpan: 1 },
      { key: 'bid_bond_expired_date', group: 'Value of Bid Security', label: 'Bid Bond Expired Date', widthPct: 5.2, rowSpan: 1 },

      { key: 'remaks', label: 'REMAKS', widthPct: 4.6, rowSpan: 2 } // exact spelling "REMAKS"
    ]
  },
  material_1: {
    key: 'material_1',
    name: 'Material Supplies',
    description: 'Material Supplies template (13 columns, item rows, bid security group, BOC officials, and receipt block).',
    isColumnsEditable: true,
    companyHeading: 'ELECTRICITY DISTRIBUTION LANKA (PRIVATE) LIMITED',
    defaultCompanyHeading: 'ELECTRICITY DISTRIBUTION LANKA (PRIVATE) LIMITED',
    descriptionLabel: 'Description of the Tender',
    defaultBidSecurityAmount: 'Rs.45,000.00',
    defaultOpeningTime: '10.00am',
    defaultDeliveryPlace: 'a) WPS II stores at Kolonnawa',
    defaultFooterText: 'WPSII',
    defaultRowCount: 4,
    minRowCount: 1,
    maxRowCount: 10,
    committeeHeading: 'BOC OFFICIALS',
    hasReceiptBlock: true,
    hasFooterText: true,
    defaultItems: [
      { description: 'Moulded Case Circuit Breakers (MCCB) 1600A - 4 Pole (Without Enclosure) with Cable Extension', qty: '10', unit: 'Nos' }
    ],
    columns: [
      { id: 'offer_no', key: 'offer_no', label: 'Offer No', widthPct: 3.0, rowSpan: 2, visible: true, locked: true },
      { id: 'bidder_name_address', key: 'bidder_name_address', label: "Bidder's Name & Address", widthPct: 17.5, rowSpan: 2, visible: true, locked: true },
      { id: 'item_description', key: 'item_description', label: 'Item Description', widthPct: 16.0, rowSpan: 2, visible: true },
      { id: 'total_qty', key: 'total_qty', label: 'Total Quantity (Nos)', widthPct: 5.5, rowSpan: 2, visible: true },
      { id: 'part_model_no', key: 'part_model_no', label: 'Part / Model No of the offered item as stated in the catalogue', widthPct: 6.5, rowSpan: 2, visible: true },
      { id: 'unit_ex_factory_price', key: 'unit_ex_factory_price', label: 'Unit Ex-Factory Price (in Bid Currency), Excluding VAT', widthPct: 7.0, rowSpan: 2, visible: true },
      { id: 'total_ex_factory_price', key: 'total_ex_factory_price', label: 'Total Ex-Factory Price in Bid Currency, (in LKR) Excluding VAT', widthPct: 7.0, rowSpan: 2, visible: true },
      { id: 'transport_charges', key: 'transport_charges', label: 'Transport Charges to the places of delivery stated in the Bid Data Sheet , (in LKR)', widthPct: 12.0, rowSpan: 2, visible: true },
      { id: 'bank_piv', key: 'bank_piv', group: 'bid_security', label: 'Bank/PIV', widthPct: 5.5, rowSpan: 1, visible: true },
      { id: 'bond_no', key: 'bond_no', group: 'bid_security', label: 'Bond No', widthPct: 4.5, rowSpan: 1, visible: true },
      { id: 'bid_bond_expired_on', key: 'bid_bond_expired_on', group: 'bid_security', label: 'Bid Bond Expired on', widthPct: 5.0, rowSpan: 1, visible: true },

      { id: 'remarks', key: 'remarks', label: 'Remarks', widthPct: 6.0, rowSpan: 2, visible: true }
    ]
  },
  material_2: {
    key: 'material_2',
    aliasOf: 'bolts_nuts',
    name: 'Materials 2 - Bolts & Nuts',
    description: 'Official Materials 2 - Bolts & Nuts template (14 columns, multi-item bidder blocks, bid security group, BOC officials, and receipt block).',
    defaultDescription: 'Opening Schedule for Supply & Delivery of Bolts & Nuts / Washers G.I. to WPS II',
    isColumnsEditable: true,
    companyHeading: 'Electricity Distribution Lanka (Private) Limited',
    defaultCompanyHeading: 'Electricity Distribution Lanka (Private) Limited',
    descriptionLabel: 'Description of the Tender',
    defaultBidSecurityAmount: 'Rs.95,000.00',
    defaultOpeningTime: '10.00am',
    defaultFooterText: 'WPSII',
    defaultRowCount: 3,
    minRowCount: 1,
    maxRowCount: 12,
    committeeHeading: 'BOC OFFICIALS',
    hasReceiptBlock: true,
    hasFooterText: true,
    defaultItems: [
      { description: 'Washer G.I. 16mm', qty: '13000', unit: 'Nos' },
      { description: 'Bolts & Nuts G.I. 120x16mm', qty: '20000', unit: 'Nos' },
      { description: 'Bolts & Nuts G.I. 250x16mm', qty: '3000', unit: 'Nos' },
      { description: 'Bolts & Nuts G.I. 300x16mm', qty: '1750', unit: 'Nos' }
    ],
    columns: [
      { id: 'offer_no', key: 'offer_no', label: 'Offer No', widthPct: 3.5, rowSpan: 2, visible: true, mergeRows: true, locked: true },
      { id: 'bidder_name_address', key: 'bidder_name_address', label: "Bidder's Name & Address", widthPct: 15.0, rowSpan: 2, visible: true, mergeRows: true, locked: true },
      { id: 'item_name', key: 'item_name', label: 'Item Name', widthPct: 16.0, rowSpan: 2, visible: true, mergeRows: false },
      { id: 'total_qty', key: 'total_qty', label: 'Total Quantity (Nos)', widthPct: 6.5, rowSpan: 2, visible: true, mergeRows: false },
      { id: 'make_model', key: 'make_model', label: 'Make/Model', widthPct: 6.5, rowSpan: 2, visible: true, mergeRows: false },
      { id: 'unit_price_excl_vat', key: 'unit_price_excl_vat', label: 'Unit Price Excluding VAT Rs.', widthPct: 7.5, rowSpan: 2, visible: true, mergeRows: false },
      { id: 'total_amount_excl_vat', key: 'total_amount_excl_vat', label: 'Total Amount Excluding VAT Rs.', widthPct: 7.5, rowSpan: 2, visible: true, mergeRows: false },
      { id: 'total_vat_component', key: 'total_vat_component', label: 'Total VAT Component Rs.', widthPct: 7.5, rowSpan: 2, visible: true, mergeRows: false },
      { id: 'total_amount_incl_vat', key: 'total_amount_incl_vat', label: 'Total Amount Including VAT Rs.', widthPct: 7.5, rowSpan: 2, visible: true, mergeRows: false },
      { id: 'bank_piv', key: 'bank_piv', group: 'bid_security', label: 'Bank/PIV', widthPct: 4.5, rowSpan: 1, visible: true, mergeRows: false },
      { id: 'bond_no', key: 'bond_no', group: 'bid_security', label: 'Bond No', widthPct: 4.5, rowSpan: 1, visible: true, mergeRows: false },
      { id: 'bid_bond_expired_on', key: 'bid_bond_expired_on', group: 'bid_security', label: 'Bid Bond Expired on', widthPct: 4.5, rowSpan: 1, visible: true, mergeRows: false },
      { id: 'remarks', key: 'remarks', label: 'Remarks', widthPct: 5.5, rowSpan: 2, visible: true, mergeRows: false }
    ]
  },
  // Legacy alias kept so existing DB rows and callers reading TEMPLATES.materials_supply keep working
  materials_supply: {
    key: 'materials_supply',
    aliasOf: 'circuit_breakers',
    name: 'Materials 1 - Circuit Breakers',
    description: 'Official Materials 1 - Circuit Breakers template (13 columns, 4 bidder rows, bid security group, BOC officials, and receipt block).',
    isColumnsEditable: true,
    companyHeading: 'ELECTRICITY DISTRIBUTION LANKA (PRIVATE) LIMITED',
    defaultCompanyHeading: 'ELECTRICITY DISTRIBUTION LANKA (PRIVATE) LIMITED',
    descriptionLabel: 'Description of the Tender',
    defaultBidSecurityAmount: 'Rs.45,000.00',
    defaultOpeningTime: '10.00am',
    defaultDeliveryPlace: 'a) WPS II stores at Kolonnawa',
    defaultFooterText: 'WPSII',
    defaultRowCount: 4,
    minRowCount: 1,
    maxRowCount: 10,
    committeeHeading: 'BOC OFFICIALS',
    hasReceiptBlock: true,
    hasFooterText: true,
    defaultItems: [
      { description: 'Moulded Case Circuit Breakers (MCCB) 1600A - 4 Pole (Without Enclosure) with Cable Extension', qty: '10', unit: 'Nos' }
    ],
    columns: [
      { id: 'offer_no', key: 'offer_no', label: 'Offer No', widthPct: 3.0, rowSpan: 2, visible: true, locked: true },
      { id: 'bidder_name_address', key: 'bidder_name_address', label: "Bidder's Name & Address", widthPct: 17.5, rowSpan: 2, visible: true, locked: true },
      { id: 'item_description', key: 'item_description', label: 'Item Description', widthPct: 16.0, rowSpan: 2, visible: true },
      { id: 'total_qty', key: 'total_qty', label: 'Total Quantity (Nos)', widthPct: 5.5, rowSpan: 2, visible: true },
      { id: 'part_model_no', key: 'part_model_no', label: 'Part / Model No of the offered item as stated in the catalogue', widthPct: 6.5, rowSpan: 2, visible: true },
      { id: 'unit_ex_factory_price', key: 'unit_ex_factory_price', label: 'Unit Ex-Factory Price (in Bid Currency), Excluding VAT', widthPct: 7.0, rowSpan: 2, visible: true },
      { id: 'total_ex_factory_price', key: 'total_ex_factory_price', label: 'Total Ex-Factory Price in Bid Currency, (in LKR) Excluding VAT', widthPct: 7.0, rowSpan: 2, visible: true },
      { id: 'transport_charges', key: 'transport_charges', label: 'Transport Charges to the places of delivery stated in the Bid Data Sheet , (in LKR)', widthPct: 12.0, rowSpan: 2, visible: true },
      { id: 'bank_piv', key: 'bank_piv', group: 'bid_security', label: 'Bank/PIV', widthPct: 5.5, rowSpan: 1, visible: true },
      { id: 'bond_no', key: 'bond_no', group: 'bid_security', label: 'Bond No', widthPct: 4.5, rowSpan: 1, visible: true },
      { id: 'bid_bond_expired_on', key: 'bid_bond_expired_on', group: 'bid_security', label: 'Bid Bond Expired on', widthPct: 5.0, rowSpan: 1, visible: true },
      { id: 'remarks', key: 'remarks', label: 'Remarks', widthPct: 6.0, rowSpan: 2, visible: true }
    ]
  },
  bolts_nuts: {
    key: 'bolts_nuts',
    name: 'Materials 2 - Bolts & Nuts',
    description: 'Official Materials 2 - Bolts & Nuts template (14 columns, multi-item bidder blocks, bid security group, BOC officials, and receipt block).',
    isColumnsEditable: true,
    companyHeading: 'Electricity Distribution Lanka (Private) Limited',
    defaultCompanyHeading: 'Electricity Distribution Lanka (Private) Limited',
    descriptionLabel: 'Description of the Tender',
    defaultBidSecurityAmount: 'Rs.95,000.00',
    defaultOpeningTime: '10.00am',
    defaultFooterText: 'WPSII',
    defaultRowCount: 3, // bidder blocks
    minRowCount: 1,
    maxRowCount: 12,
    committeeHeading: 'BOC OFFICIALS',
    hasReceiptBlock: true,
    hasFooterText: true,
    defaultItems: [
      { description: 'Washer G.I. 16mm', qty: '13000', unit: 'Nos' },
      { description: 'Bolts & Nuts G.I. 120x16mm', qty: '20000', unit: 'Nos' },
      { description: 'Bolts & Nuts G.I. 250x16mm', qty: '3000', unit: 'Nos' },
      { description: 'Bolts & Nuts G.I. 300x16mm', qty: '1750', unit: 'Nos' }
    ],
    columns: [
      { id: 'offer_no', key: 'offer_no', label: 'Offer No', widthPct: 3.5, rowSpan: 2, visible: true, mergeRows: true, locked: true },
      { id: 'bidder_name_address', key: 'bidder_name_address', label: "Bidder's Name & Address", widthPct: 15.0, rowSpan: 2, visible: true, mergeRows: true, locked: true },
      { id: 'item_name', key: 'item_name', label: 'Item Name', widthPct: 16.0, rowSpan: 2, visible: true, mergeRows: false },
      { id: 'total_qty', key: 'total_qty', label: 'Total Quantity (Nos)', widthPct: 6.5, rowSpan: 2, visible: true, mergeRows: false },
      { id: 'make_model', key: 'make_model', label: 'Make/Model', widthPct: 6.5, rowSpan: 2, visible: true, mergeRows: false },
      { id: 'unit_price_excl_vat', key: 'unit_price_excl_vat', label: 'Unit Price Excluding VAT Rs.', widthPct: 7.5, rowSpan: 2, visible: true, mergeRows: false },
      { id: 'total_amount_excl_vat', key: 'total_amount_excl_vat', label: 'Total Amount Excluding VAT Rs.', widthPct: 7.5, rowSpan: 2, visible: true, mergeRows: false },
      { id: 'total_vat_component', key: 'total_vat_component', label: 'Total VAT Component Rs.', widthPct: 7.5, rowSpan: 2, visible: true, mergeRows: false },
      { id: 'total_amount_incl_vat', key: 'total_amount_incl_vat', label: 'Total Amount Including VAT Rs.', widthPct: 7.5, rowSpan: 2, visible: true, mergeRows: false },
      { id: 'bank_piv', key: 'bank_piv', group: 'bid_security', label: 'Bank/PIV', widthPct: 4.5, rowSpan: 1, visible: true, mergeRows: false },
      { id: 'bond_no', key: 'bond_no', group: 'bid_security', label: 'Bond No', widthPct: 4.5, rowSpan: 1, visible: true, mergeRows: false },
      { id: 'bid_bond_expired_on', key: 'bid_bond_expired_on', group: 'bid_security', label: 'Bid Bond Expired on', widthPct: 4.5, rowSpan: 1, visible: true, mergeRows: false },
      { id: 'remarks', key: 'remarks', label: 'Remarks', widthPct: 5.5, rowSpan: 2, visible: true, mergeRows: false }
    ]
  },
  circuit_breakers: {
    key: 'circuit_breakers',
    name: 'Materials 1 - Circuit Breakers',
    description: 'Official Materials 1 - Circuit Breakers template (13 columns, 4 bidder rows, bid security group, BOC officials, and receipt block).',
    isColumnsEditable: true,
    companyHeading: 'ELECTRICITY DISTRIBUTION LANKA (PRIVATE) LIMITED',
    defaultCompanyHeading: 'ELECTRICITY DISTRIBUTION LANKA (PRIVATE) LIMITED',
    descriptionLabel: 'Description of the Tender',
    defaultBidSecurityAmount: 'Rs.45,000.00',
    defaultOpeningTime: '10.00am',
    defaultDeliveryPlace: 'a) WPS II stores at Kolonnawa',
    defaultFooterText: 'WPSII',
    defaultRowCount: 4,
    minRowCount: 1,
    maxRowCount: 10,
    committeeHeading: 'BOC OFFICIALS',
    hasReceiptBlock: true,
    hasFooterText: true,
    defaultItems: [
      { description: 'Moulded Case Circuit Breakers (MCCB) 1600A - 4 Pole (Without Enclosure) with Cable Extension', qty: '10', unit: 'Nos' }
    ],
    columns: [
      { id: 'offer_no', key: 'offer_no', label: 'Offer No', widthPct: 3.0, rowSpan: 2, visible: true, locked: true },
      { id: 'bidder_name_address', key: 'bidder_name_address', label: "Bidder's Name & Address", widthPct: 17.5, rowSpan: 2, visible: true, locked: true },
      { id: 'item_description', key: 'item_description', label: 'Item Description', widthPct: 16.0, rowSpan: 2, visible: true },
      { id: 'total_qty', key: 'total_qty', label: 'Total Quantity (Nos)', widthPct: 5.5, rowSpan: 2, visible: true },
      { id: 'part_model_no', key: 'part_model_no', label: 'Part / Model No of the offered item as stated in the catalogue', widthPct: 6.5, rowSpan: 2, visible: true },
      { id: 'unit_ex_factory_price', key: 'unit_ex_factory_price', label: 'Unit Ex-Factory Price (in Bid Currency), Excluding VAT', widthPct: 7.0, rowSpan: 2, visible: true },
      { id: 'total_ex_factory_price', key: 'total_ex_factory_price', label: 'Total Ex-Factory Price in Bid Currency, (in LKR) Excluding VAT', widthPct: 7.0, rowSpan: 2, visible: true },
      { id: 'transport_charges', key: 'transport_charges', label: 'Transport Charges to the places of delivery stated in the Bid Data Sheet , (in LKR)', widthPct: 12.0, rowSpan: 2, visible: true },
      { id: 'bank_piv', key: 'bank_piv', group: 'bid_security', label: 'Bank/PIV', widthPct: 5.5, rowSpan: 1, visible: true },
      { id: 'bond_no', key: 'bond_no', group: 'bid_security', label: 'Bond No', widthPct: 4.5, rowSpan: 1, visible: true },
      { id: 'bid_bond_expired_on', key: 'bid_bond_expired_on', group: 'bid_security', label: 'Bid Bond Expired on', widthPct: 5.0, rowSpan: 1, visible: true },
      { id: 'remarks', key: 'remarks', label: 'Remarks', widthPct: 6.0, rowSpan: 2, visible: true }
    ]
  },
  canteen_services: {
    key: 'canteen_services',
    name: 'Canteen Services',
    isColumnsEditable: false,
    companyHeading: 'ELECTRICITY DISTRIBUTION LANKA (PRIVATE) LIMITED',
    defaultCompanyHeading: 'ELECTRICITY DISTRIBUTION LANKA (PRIVATE) LIMITED',
    descriptionLabel: 'DISCRIPTION OF THE TENDER',
    defaultBidSecurityAmount: '25,000/-',
    defaultFooterText: 'WPSII',
    defaultRowCount: 2,
    minRowCount: 1,
    maxRowCount: 6,
    committeeHeading: 'BOC OFFICIALS',
    hasReceiptBlock: true,
    hasFooterText: true
  },
  it_related_items: {
    key: 'it_related_items',
    name: 'IT Equipment',
    isColumnsEditable: true,
    multiItemRows: true,
    itemColumns: [
      'description',
      'qty',
      'make_model',
      'unit_price_no_vat',
      'total_price_no_vat',
      'total_vat',
      'total_price_with_vat',
      'remarks'
    ],
    bidderColumns: ['bidder_name_address'],
    companyHeading: 'ELECTRICITY DISTRIBUTION LANKA (PRIVATE) LIMITED',
    defaultCompanyHeading: 'ELECTRICITY DISTRIBUTION LANKA (PRIVATE) LIMITED',
    descriptionLabel: 'DISCRIPTION OF THE TENDER',
    defaultBidSecurityAmount: '',
    defaultOpeningTime: '10.00 A.M.',
    defaultFooterText: 'WPSII',
    defaultRowCount: 5,
    minRowCount: 1,
    maxRowCount: 12,
    committeeHeading: 'BOC OFFICIALS',
    hasReceiptBlock: false,
    hasFooterText: true,
    columns: [
      { id: 'bidder_name_address', key: 'bidder_name_address', label: 'NAME & ADDRESS OF THE BIDDER', widthPct: 25.0, rowSpan: 1, visible: true, mergeRows: true, locked: true },
      { id: 'description', key: 'description', label: 'Description of Items', widthPct: 12.0, rowSpan: 1, visible: true, mergeRows: false, locked: true },
      { id: 'qty', key: 'qty', label: 'Qty', widthPct: 4.5, rowSpan: 1, visible: true, mergeRows: false },
      { id: 'make_model', key: 'make_model', label: 'Make/Model', widthPct: 8.0, rowSpan: 1, visible: true, mergeRows: false },
      { id: 'unit_price_no_vat', key: 'unit_price_no_vat', label: 'Unit Price without VAT Rs.', widthPct: 9.5, rowSpan: 1, visible: true, mergeRows: false },
      { id: 'total_price_no_vat', key: 'total_price_no_vat', label: 'Total Price without VAT Rs.', widthPct: 10.5, rowSpan: 1, visible: true, mergeRows: false },
      { id: 'total_vat', key: 'total_vat', label: 'Total VAT Rs.', widthPct: 8.5, rowSpan: 1, visible: true, mergeRows: false },
      { id: 'total_price_with_vat', key: 'total_price_with_vat', label: 'Total Price with VAT', widthPct: 11.0, rowSpan: 1, visible: true, mergeRows: false },
      { id: 'remarks', key: 'remarks', label: 'REMAKS', widthPct: 11.0, rowSpan: 1, visible: true, mergeRows: false }
    ]
  },
  lot_wise_bids: {
    key: 'lot_wise_bids',
    name: 'Lot-wise Bids (Unserviceable Items)',
    isColumnsEditable: false,
    companyHeading: 'Electricity Distribution Lanka (Private) Limited',
    defaultCompanyHeading: 'Electricity Distribution Lanka (Private) Limited',
    descriptionLabel: 'DISCRIPTION OF THE TENDER', // exact sheet spelling
    defaultBidSecurityAmount: '', // default empty, or e.g. 'Rs. 50,000/-'
    defaultFooterText: 'WPSII',
    defaultRowCount: 4, // bidder blocks (1 to 10)
    minRowCount: 1,
    maxRowCount: 10,
    defaultLotCount: 6, // lots per block (1 to 20)
    minLotCount: 1,
    maxLotCount: 20,
    committeeHeading: 'BOC OFFICIALS',
    hasReceiptBlock: true,
    hasFooterText: true,
    columns: [
      { key: 'offer_no', label: 'OFFER NO', widthPct: 5.0, rowSpan: 2 },
      { key: 'bidder_name_address', label: 'NAME & ADDRESS OF THE BIDDER', widthPct: 18.0, rowSpan: 2 },
      { key: 'duplicate_received', label: 'DUPLICATE RECEIVED', widthPct: 6.5, rowSpan: 2 },
      // Group: BID PRICES (cols 4, 5, 6)
      { key: 'lot_no', group: 'BID PRICES', label: 'Lot No.', widthPct: 3.5, rowSpan: 1 },
      { key: 'price_excl_vat', group: 'BID PRICES', label: 'Price (Excluding VAT)', widthPct: 10.0, rowSpan: 1 },
      { key: 'price_incl_vat', group: 'BID PRICES', label: 'Price (Including VAT)', widthPct: 10.0, rowSpan: 1 },
      // Group: VALUE OF THE BID SECURITY {bidSecurityAmount} (cols 7, 8, 9, 10)
      { key: 'bank_piv', group: 'VALUE OF THE BID SECURITY', label: 'BANK / PIV', widthPct: 6.5, rowSpan: 1 },
      { key: 'branch', group: 'VALUE OF THE BID SECURITY', label: 'Branch', widthPct: 8.5, rowSpan: 1 },
      { key: 'bond_no', group: 'VALUE OF THE BID SECURITY', label: 'BOND NO:', widthPct: 8.0, rowSpan: 1 },
      { key: 'bid_bond_expiered_on', group: 'VALUE OF THE BID SECURITY', label: 'BID BOND EXPIERED ON', widthPct: 8.0, rowSpan: 1 }, // exact spelling
      { key: 'remaks', label: 'REMAKS', widthPct: 11.0, rowSpan: 2 } // exact spelling "REMAKS"
    ]
  },
  poles_supply: {
    key: 'poles_supply',
    name: 'Poles Supply',
    isColumnsEditable: false,
    companyHeading: 'Electricity Distribution Lanka (Private) Limited',
    defaultCompanyHeading: 'Electricity Distribution Lanka (Private) Limited',
    descriptionLabel: 'DISCRIPTION OF THE TENDER', // exact sheet spelling
    defaultOpeningTime: '10.00am',
    defaultBidSecurityAmount: 'Rs.815,000.00',
    defaultFooterText: 'WPSII',
    defaultRowCount: 4, // bidder rows (1 to 10)
    minRowCount: 1,
    maxRowCount: 10,
    committeeHeading: 'BOC OFFICIALS',
    hasReceiptBlock: true,
    hasFooterText: true,
    columns: [
      { key: 'offer_no', label: 'Offer No', widthPct: 4.5, rowSpan: 2 },
      { key: 'bidder_name_address', label: 'NAME & ADDRESS OF THE BIDDER', widthPct: 20.0, rowSpan: 2 },
      { key: 'duplicate', label: 'Duplicate', widthPct: 5.0, rowSpan: 2 },
      { key: 'unit_price_figures', label: 'Unit Price per Pole in Figures Rs. (with transport, loading & unloading cost)', widthPct: 10.0, rowSpan: 2 },
      { key: 'total_amount_without_vat', label: 'Total Amount Without VAT Rs. (with transport, loading & unloading cost)', widthPct: 10.0, rowSpan: 2 },
      { key: 'total_vat_component', label: 'Total VAT Component Rs.', widthPct: 9.5, rowSpan: 2 },
      { key: 'total_amount_with_vat', label: 'Total Amount with VAT Rs. (with transport, loading & unloading cost)', widthPct: 10.0, rowSpan: 2 },
      // Group: Value of the Bid Security {bidSecurityAmount} (cols 8, 9, 10)
      { key: 'bank_piv', group: 'Value of the Bid Security', label: 'Bank/PIV', widthPct: 5.5, rowSpan: 1 },
      { key: 'bond_no', group: 'Value of the Bid Security', label: 'Bond No.', widthPct: 5.5, rowSpan: 1 },
      { key: 'bid_bond_expired_on', group: 'Value of the Bid Security', label: 'Bid Bond Expired on', widthPct: 6.0, rowSpan: 1 },
      { key: 'remarks', label: 'Remarks', widthPct: 9.5, rowSpan: 2 }
    ]
  },
  civil_boq_numbered: {
    key: 'civil_boq_numbered',
    name: 'Civil',
    isColumnsEditable: false,
    defaultOpeningTime: '10.00am',
    defaultRowCount: 6,
    minRowCount: 1,
    maxRowCount: 24,
    defaultBiddersPerPage: 6,
    defaultFirstBidderNo: 1,
    defaultRemarksHeight: 'normal',
    committeeHeading: 'BOC Committee',
    defaultBillItems: [
      { id: 'c1_b1', billNo: 'Bill No. 01', description: 'Preliminaries', bold: false, spansLeft: false, rowType: 'bill' },
      { id: 'c1_b2', billNo: 'Bill No. 02', description: 'Demolition', bold: false, spansLeft: false, rowType: 'bill' },
      { id: 'c1_b3', billNo: 'Bill No. 03', description: 'Construction of road', bold: false, spansLeft: false, rowType: 'bill' },
      { id: 'c1_st1', billNo: '', description: 'Sub Total 01', bold: true, spansLeft: true, rowType: 'subtotal' },
      { id: 'c1_disc', billNo: '', description: 'Less : Discounts if any (................%)', bold: false, spansLeft: true, rowType: 'bill', underlinePrefix: 'Less :' },
      { id: 'c1_st2', billNo: '', description: 'Sub Total 02', bold: true, spansLeft: true, rowType: 'subtotal' },
      { id: 'c1_prov', billNo: '', description: 'Add : Provisional sum', bold: false, spansLeft: true, rowType: 'bill' },
      { id: 'c1_st3', billNo: '', description: 'Sub Total 03', bold: true, spansLeft: true, rowType: 'subtotal' },
      { id: 'c1_tot_ex', billNo: '', description: 'Total Bid Amount including NBT/Other excluding Value Added Tax ( VAT) carried to Form of Bid in Page No......', bold: true, spansLeft: true, rowType: 'summary', tall: true },
      { id: 'c1_vat', billNo: '', description: 'Add: Value Added Tax (VAT) ....%', bold: false, spansLeft: true, rowType: 'bill' },
      { id: 'c1_tot_in', billNo: '', description: 'Total Bid Amount Including Value Added Tax (VAT)', bold: false, spansLeft: true, rowType: 'summary' },
      { id: 'c1_words', billNo: '', description: 'Total Bid Amount (excluding VAT)  In Words ; Sri Lanka Rupees', bold: true, spansLeft: true, rowType: 'summary' }
    ]
  },
  civil_boq_named: {
    key: 'civil_boq_named',
    name: "Civil - Bill of Quantities (Bidder's Name & Address)",
    isColumnsEditable: false,
    defaultOpeningTime: '10.00am',
    defaultRowCount: 4,
    minRowCount: 1,
    maxRowCount: 24,
    defaultBiddersPerPage: 4,
    defaultFirstBidderNo: 1,
    defaultRemarksHeight: 'tall',
    committeeHeading: 'BOC Committee',
    defaultBillItems: [
      { id: 'c2_b1', billNo: '', description: 'Preliminaries', bold: true, spansLeft: false, rowType: 'bill' },
      { id: 'c2_b2', billNo: '', description: 'Demolition Work', bold: true, spansLeft: false, rowType: 'bill' },
      { id: 'c2_b3', billNo: '', description: 'Metal Work', bold: true, spansLeft: false, rowType: 'bill' },
      { id: 'c2_b4', billNo: '', description: 'Builders Work', bold: true, spansLeft: false, rowType: 'bill' },
      { id: 'c2_st1', billNo: '', description: 'Sub Total . 01', bold: true, spansLeft: true, rowType: 'subtotal' },
      { id: 'c2_disc', billNo: '', description: 'Less: Discount if any', bold: true, spansLeft: true, rowType: 'bill' },
      { id: 'c2_st2', billNo: '', description: 'Sub Total ...................2', bold: true, spansLeft: true, rowType: 'subtotal' },
      { id: 'c2_cont', billNo: '', description: 'Add 10% contingencies', bold: true, spansLeft: true, rowType: 'bill' },
      { id: 'c2_st3', billNo: '', description: 'Sub Total ...................3', bold: true, spansLeft: true, rowType: 'subtotal' },
      { id: 'c2_vat', billNo: '', description: 'Add VAT', bold: true, spansLeft: true, rowType: 'bill' },
      { id: 'c2_tot', billNo: '', description: 'Total Bid Amount with VAT', bold: true, spansLeft: true, rowType: 'summary' }
    ]
  }
};

const OPENING_SHEET_DESCRIPTION_PREFIX = 'Opening Schedule for ';

/**
 * Builds the composed Opening Sheet description:
 * "Opening Schedule for <tenderDescription>" without doubling the prefix.
 * Preserves clerk's capitalisation and punctuation.
 */
function buildSheetDescription(tenderDescription) {
  const trimmed = typeof tenderDescription === 'string'
    ? tenderDescription.trim().replace(/\s+/g, ' ')
    : '';
  if (!trimmed) {
    return OPENING_SHEET_DESCRIPTION_PREFIX.trim();
  }
  if (/^opening\s+schedule\s+for\b/i.test(trimmed)) {
    const rest = trimmed.replace(/^opening\s+schedule\s+for\s*/i, '');
    return rest
      ? `${OPENING_SHEET_DESCRIPTION_PREFIX}${rest}`
      : OPENING_SHEET_DESCRIPTION_PREFIX.trim();
  }
  return `${OPENING_SHEET_DESCRIPTION_PREFIX}${trimmed}`;
}

/**
 * Detects legacy hardcoded template default descriptions so un-edited sheets
 * automatically upgrade to buildSheetDescription(tender.description).
 */
function isLegacyTemplateDefaultDescription(desc) {
  if (!desc || typeof desc !== 'string') return false;
  const s = desc.trim();
  if (!s) return false;
  return (
    /^Opening Schedule for Supply & Delivery of \d+ Nos Poles-Concrete Pre-Stressed/i.test(s) ||
    /^Tender for Obtaining Janitorial Services to .+ Area$/i.test(s) ||
    /^OPENING SCHEDULE FOR SUPPLY & DELIVERY .+ WEARABLE MEDIUM VOLTAGE DETECTORS TO /i.test(s) ||
    /^Opening Schedule for unserviceable items in /i.test(s) ||
    /^Providing of Security Services to /i.test(s) ||
    /^Opening Schedule for Building Rental in /i.test(s) ||
    /^Opening Schedule for Vehicle Hiring in /i.test(s)
  );
}

const DEFAULT_BOLTS_COLUMNS = TEMPLATES.bolts_nuts.columns.map(c => ({ ...c }));
const DEFAULT_CIRCUIT_BREAKERS_COLUMNS = TEMPLATES.circuit_breakers.columns.map(c => ({ ...c }));
const DEFAULT_CIRCUIT_BREAKERS_DELIVERY_PLACE = 'a) WPS II stores at Kolonnawa';

function normalizeBoltsColumnWidths(columns, fallbackCols = DEFAULT_BOLTS_COLUMNS) {
  const list = Array.isArray(columns) && columns.length > 0 ? columns : fallbackCols;
  const visible = list.filter(c => c && c.visible !== false);
  const target = visible.length > 0 ? visible : fallbackCols;
  const totalShare = target.reduce((sum, c) => sum + Math.max(0.5, Number(c.widthPct) || 5), 0);
  if (totalShare <= 0) {
    const eq = 100 / target.length;
    return target.map(c => ({ ...c, widthPct: eq }));
  }
  return target.map(c => ({
    ...c,
    widthPct: (Math.max(0.5, Number(c.widthPct) || 5) / totalShare) * 100
  }));
}

const BOLTS_NUTS_COL_PCT = normalizeBoltsColumnWidths(DEFAULT_BOLTS_COLUMNS, DEFAULT_BOLTS_COLUMNS).map(c => c.widthPct);
const CIRCUIT_BREAKERS_COL_PCT = normalizeBoltsColumnWidths(DEFAULT_CIRCUIT_BREAKERS_COLUMNS, DEFAULT_CIRCUIT_BREAKERS_COLUMNS).map(c => c.widthPct);
const DEFAULT_BOLTS_NUTS_ITEMS = TEMPLATES.bolts_nuts.defaultItems;

function formatBoltsQuantity(val) {
  if (val === null || val === undefined || val === '') return '';
  const str = String(val).trim();
  if (!str) return '';
  const cleaned = str.replace(/,/g, '');
  if (/^-?\d+(\.\d+)?$/.test(cleaned)) {
    const num = Number(cleaned);
    if (Number.isFinite(num)) {
      return num.toLocaleString('en-US');
    }
  }
  return str;
}

function parseBoltsNumeric(val) {
  if (val === null || val === undefined || val === '') return null;
  const cleaned = String(val).replace(/,/g, '').replace(/[^\d.-]/g, '').trim();
  if (!cleaned || cleaned === '-' || cleaned === '.') return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function formatBoltsMoney(val) {
  if (val === null || val === undefined || val === '') return '';
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return '';
    return val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  const str = String(val).trim();
  if (!str) return '';
  const num = parseBoltsNumeric(str);
  if (num === null) return str;
  return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function computeBoltsRowFinancials(item, itemVal) {
  const iv = itemVal || {};
  const qtyNum = parseBoltsNumeric(item?.qty);
  const unitExclStr = iv.unitPriceExcl ?? iv.unitPrice ?? '';
  const unitExclNum = parseBoltsNumeric(unitExclStr);

  const rawTotalExcl = iv.totalExcl;
  let totalExclNum = parseBoltsNumeric(rawTotalExcl);
  let totalExclDisplay = rawTotalExcl !== undefined && rawTotalExcl !== null && String(rawTotalExcl).trim() !== ''
    ? formatBoltsMoney(rawTotalExcl)
    : '';
  const hasExplicitExclOverride = Boolean(iv.totalExclOverride) && totalExclDisplay !== '';
  if (!hasExplicitExclOverride) {
    if (qtyNum !== null && unitExclNum !== null) {
      totalExclNum = qtyNum * unitExclNum;
      totalExclDisplay = formatBoltsMoney(totalExclNum);
    } else if (!totalExclDisplay) {
      totalExclDisplay = '';
    }
  }

  const rawTotalVat = iv.totalVat ?? iv.vatAmount;
  const totalVatNum = parseBoltsNumeric(rawTotalVat);
  const totalVatDisplay = rawTotalVat !== undefined && rawTotalVat !== null && String(rawTotalVat).trim() !== ''
    ? formatBoltsMoney(rawTotalVat)
    : '';

  const rawTotalIncl = iv.totalIncl;
  const explicitInclOverride = Boolean(iv.totalInclOverride) && rawTotalIncl !== undefined && rawTotalIncl !== null && String(rawTotalIncl).trim() !== '';
  let totalInclDisplay = explicitInclOverride ? formatBoltsMoney(rawTotalIncl) : '';
  if (!explicitInclOverride) {
    if (totalExclNum !== null && totalVatNum !== null) {
      totalInclDisplay = formatBoltsMoney(totalExclNum + totalVatNum);
    } else if (totalExclNum !== null && totalExclDisplay !== '') {
      totalInclDisplay = formatBoltsMoney(totalExclNum);
    } else if (rawTotalIncl !== undefined && rawTotalIncl !== null && String(rawTotalIncl).trim() !== '') {
      totalInclDisplay = formatBoltsMoney(rawTotalIncl);
    }
  }

  return {
    makeModel: iv.makeModel ? String(iv.makeModel) : '',
    unitPriceExcl: formatBoltsMoney(unitExclStr),
    totalExcl: totalExclDisplay,
    totalVat: totalVatDisplay,
    totalIncl: totalInclDisplay
  };
}

function computeCircuitBreakerRowFinancials(qtyVal, bidder) {
  const b = bidder || {};
  const v = b.values || {};
  const qtyNum = parseBoltsNumeric(qtyVal);
  const unitExRaw = b.unitExFactoryPrice ?? v.unitExFactoryPrice ?? b.unitPriceWithoutVat ?? v.unitPriceWithoutVat ?? '';
  const unitExNum = parseBoltsNumeric(unitExRaw);

  const rawTotalEx = b.totalExFactoryPrice ?? v.totalExFactoryPrice ?? b.totalPriceWithoutVat ?? v.totalPriceWithoutVat ?? '';
  const hasOverride = Boolean(b.totalExFactoryOverride) && rawTotalEx !== undefined && rawTotalEx !== null && String(rawTotalEx).trim() !== '';
  let totalExDisplay = hasOverride ? formatBoltsMoney(rawTotalEx) : '';
  if (!hasOverride) {
    if (qtyNum !== null && unitExNum !== null) {
      totalExDisplay = formatBoltsMoney(qtyNum * unitExNum);
    } else if (rawTotalEx !== undefined && rawTotalEx !== null && String(rawTotalEx).trim() !== '') {
      totalExDisplay = formatBoltsMoney(rawTotalEx);
    }
  }

  const transportRaw = b.transportCharges ?? v.transportCharges ?? '';
  return {
    partModelNo: String(b.partModelNo ?? v.partModelNo ?? ''),
    unitExFactoryPrice: formatBoltsMoney(unitExRaw),
    totalExFactoryPrice: totalExDisplay,
    transportCharges: formatBoltsMoney(transportRaw)
  };
}

const HEADER_CONFIG = {
  dateTimeOrder: 'date-time', // 'date-time' | 'time-date'
  dateTimeGapPt: 20, // ~7mm gap between date and time in PDF
  dateTimeGapSpacer: '   '
};

/**
 * Resolves the ordered date/time parts for the Opening Sheet header line.
 * - Both present: returns [date, time] (or [time, date] when order === 'time-date').
 * - Date empty, time present: returns only time (no separator/spacer).
 * - Time empty, date present: returns only date (no separator/spacer).
 * - Both empty: falls back to placeholders if provided.
 */
function resolveOpeningDateTimeParts({
  date,
  time,
  defaultTime,
  datePlaceholder = '',
  timePlaceholder = '',
  order = HEADER_CONFIG.dateTimeOrder
} = {}) {
  const dateStr = date !== undefined && date !== null ? String(date).trim() : '';
  const timeStr =
    time !== undefined && time !== null
      ? String(time).trim()
      : (defaultTime !== undefined && defaultTime !== null ? String(defaultTime).trim() : '');

  const effectiveDate = !dateStr && !timeStr ? String(datePlaceholder || '').trim() : dateStr;
  const effectiveTime = !dateStr && !timeStr ? String(timePlaceholder || '').trim() : timeStr;

  if (effectiveDate && effectiveTime) {
    if (order === 'time-date') {
      return { first: effectiveTime, second: effectiveDate, firstKey: 'openingTime', secondKey: 'openingDate', hasBoth: true };
    }
    return { first: effectiveDate, second: effectiveTime, firstKey: 'openingDate', secondKey: 'openingTime', hasBoth: true };
  }
  if (effectiveDate) {
    return { first: effectiveDate, second: '', firstKey: 'openingDate', secondKey: null, hasBoth: false };
  }
  if (effectiveTime) {
    return { first: effectiveTime, second: '', firstKey: 'openingTime', secondKey: null, hasBoth: false };
  }
  return { first: '', second: '', firstKey: null, secondKey: null, hasBoth: false };
}

function formatOpeningDateTime({
  date,
  time,
  defaultTime,
  separator,
  spacer = HEADER_CONFIG.dateTimeGapSpacer,
  datePlaceholder = '',
  timePlaceholder = '',
  order = HEADER_CONFIG.dateTimeOrder
} = {}) {
  const parts = resolveOpeningDateTimeParts({
    date,
    time,
    defaultTime,
    datePlaceholder,
    timePlaceholder,
    order
  });
  if (!parts.first) return '';
  if (!parts.hasBoth) return parts.first;
  const joiner = separator !== undefined && separator !== null ? separator : spacer;
  return `${parts.first}${joiner}${parts.second}`;
}

const OPENING_SHEET_REGISTRY = [
  {
    key: 'building_rental',
    label: 'Renting Building',
    sidebarLabel: 'Building Rental',
    routeSlug: 'building-rental',
    builder: 'building_rental',
    hasTemplate: true,
    showInSidebar: true,
    showInPrimaryDropdown: true,
    categoryNames: ['Renting Building', 'Building Rental', 'Renting of Buildings'],
    aliases: [
      'building_rental',
      'building-rental',
      'renting building',
      'renting_building',
      'building rental',
      'renting of buildings'
    ]
  },
  {
    key: 'vehicle_hiring',
    label: 'Hiring Vehicle',
    sidebarLabel: 'Vehicle Hiring',
    routeSlug: 'vehicle-hiring',
    builder: 'vehicle_hiring',
    hasTemplate: true,
    showInSidebar: true,
    showInPrimaryDropdown: true,
    categoryNames: ['Hiring Vehicle', 'Vehicle Hiring'],
    aliases: [
      'vehicle_hiring',
      'vehicle-hiring',
      'hiring vehicle',
      'hiring_vehicle',
      'vehicle hiring'
    ]
  },
  {
    key: 'security_services',
    label: 'Security',
    sidebarLabel: 'Security Services',
    routeSlug: 'security-services',
    builder: 'security_services',
    hasTemplate: true,
    showInSidebar: true,
    showInPrimaryDropdown: true,
    categoryNames: ['Security', 'Security Services'],
    aliases: [
      'security_services',
      'security-services',
      'security',
      'security services'
    ]
  },
  {
    key: 'janitorial_services',
    label: 'Janitorial',
    sidebarLabel: 'Janitorial Services',
    routeSlug: 'janitorial-services',
    builder: 'janitorial_services',
    hasTemplate: true,
    showInSidebar: true,
    showInPrimaryDropdown: true,
    categoryNames: ['Janitorial', 'Janitorial Services'],
    aliases: [
      'janitorial_services',
      'janitorial-services',
      'janitorial',
      'janitorial services'
    ]
  },
  {
    key: 'canteen_services',
    label: 'Canteen',
    sidebarLabel: 'Canteen Services',
    routeSlug: 'canteen-services',
    builder: 'canteen_services',
    hasTemplate: true,
    showInSidebar: true,
    showInPrimaryDropdown: true,
    categoryNames: ['Canteen', 'Canteen Services'],
    aliases: [
      'canteen_services',
      'canteen-services',
      'canteen',
      'canteen services'
    ]
  },
  {
    key: 'civil_boq_numbered',
    label: 'Civil',
    sidebarLabel: 'Civil Works',
    routeSlug: 'civil',
    builder: 'civil_boq_numbered',
    hasTemplate: true,
    showInSidebar: true,
    showInPrimaryDropdown: true,
    categoryNames: ['Civil', 'Civil Works', 'Works'],
    aliases: [
      'civil_boq_numbered',
      'civil',
      'civil-works',
      'civil_works',
      'civil works',
      'works'
    ]
  },
  {
    key: 'circuit_breakers',
    label: 'Material 1',
    sidebarLabel: 'Material 1',
    routeSlug: 'material-1',
    builder: 'circuit_breakers',
    hasTemplate: true,
    showInSidebar: true,
    showInPrimaryDropdown: true,
    categoryNames: [
      'Materials',
      'Material Supplies',
      'Material 1',
      'Materials 1',
      'Materials - Circuit Breakers',
      'Circuit Breakers',
      'Goods',
      'Supply'
    ],
    aliases: [
      'circuit_breakers',
      'circuit-breakers',
      'circuit breakers',
      'material_1',
      'material-1',
      'material_supply',
      'materials_supply',
      'material-supply',
      'materials-supply',
      'materials',
      'material supplies',
      'material 1',
      'materials 1',
      'materials - circuit breakers'
    ]
  },
  {
    key: 'bolts_nuts',
    label: 'Material 2',
    sidebarLabel: 'Material 2',
    routeSlug: 'material-2',
    builder: 'bolts_nuts',
    hasTemplate: true,
    showInSidebar: true,
    showInPrimaryDropdown: true,
    categoryNames: [
      'Materials - Bolts & Nuts',
      'Material 2',
      'Materials 2',
      'Bolts & Nuts',
      'Nuts & Bolts',
      'Materials 2 - Bolts & Nuts'
    ],
    aliases: [
      'bolts_nuts',
      'bolts-nuts',
      'nuts & bolts',
      'material_2',
      'material-2',
      'bolts & nuts',
      'material 2',
      'materials 2',
      'materials - bolts & nuts',
      'materials 2 - bolts & nuts'
    ]
  },
  {
    key: 'it_related_items',
    label: 'IT Equipment',
    sidebarLabel: 'IT Equipment',
    routeSlug: 'it-related-items',
    builder: 'it_related_items',
    hasTemplate: true,
    showInSidebar: true,
    showInPrimaryDropdown: true,
    categoryNames: ['IT Equipment', 'IT Related Items', 'IT Relevant Items'],
    aliases: [
      'it_related_items',
      'it-related-items',
      'it-relevant-items',
      'it_relevant_items',
      'it equipment',
      'it_equipment',
      'it related items',
      'it relevant items'
    ]
  },
  {
    key: 'poles_supply',
    label: 'Poles',
    sidebarLabel: 'Poles Supply',
    routeSlug: 'poles-supply',
    builder: 'poles_supply',
    hasTemplate: true,
    showInSidebar: true,
    showInPrimaryDropdown: true,
    categoryNames: ['Poles', 'Poles Supply', 'Poles'],
    aliases: [
      'poles_supply',
      'poles-supply',
      'poles',
      'poles supply',
      'materials - poles'
    ]
  },
  {
    key: 'lot_wise_bids',
    label: 'Unserviceable Items',
    sidebarLabel: 'Unserviceable Items',
    routeSlug: 'unserviceable-items',
    builder: 'lot_wise_bids',
    hasTemplate: true,
    showInSidebar: true,
    showInPrimaryDropdown: true,
    categoryNames: ['Unserviceable Items', 'Lot-wise Bids', 'Lot-wise Bids (Unserviceable Items)'],
    aliases: [
      'lot_wise_bids',
      'lot-wise-bids',
      'unserviceable_items',
      'unserviceable-items',
      'unserviceable items',
      'lot-wise bids',
      'lot-wise bids (unserviceable items)'
    ]
  },
  {
    key: 'civil_boq_named',
    label: 'Civil Works (Named BOQ)',
    sidebarLabel: 'Civil Works (Named BOQ)',
    routeSlug: 'civil-named',
    builder: 'civil_boq_named',
    hasTemplate: true,
    showInSidebar: false,
    showInPrimaryDropdown: false,
    categoryNames: [],
    aliases: ['civil_boq_named']
  },
  {
    key: 'other',
    label: 'Other',
    sidebarLabel: 'Other',
    routeSlug: '',
    builder: null,
    hasTemplate: false,
    showInSidebar: false,
    showInPrimaryDropdown: true,
    categoryNames: ['Other'],
    aliases: ['other']
  }
];

function canonicalToken(raw) {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
}

const LEGACY_SHEET_TYPE_ALIASES = {};
const SLUG_TO_SHEET_TYPE = {};
const CATEGORY_NAME_TO_SHEET_TYPE = {};
const REGISTRY_BY_KEY = {};
const TOKEN_TO_SHEET_TYPE = {};

for (const entry of OPENING_SHEET_REGISTRY) {
  REGISTRY_BY_KEY[entry.key] = entry;
  TOKEN_TO_SHEET_TYPE[canonicalToken(entry.key)] = entry.key;
  TOKEN_TO_SHEET_TYPE[canonicalToken(entry.label)] = entry.key;
  TOKEN_TO_SHEET_TYPE[canonicalToken(entry.sidebarLabel)] = entry.key;
  if (entry.routeSlug) {
    SLUG_TO_SHEET_TYPE[entry.routeSlug] = entry.key;
    TOKEN_TO_SHEET_TYPE[canonicalToken(entry.routeSlug)] = entry.key;
  }
  for (const cat of entry.categoryNames || []) {
    CATEGORY_NAME_TO_SHEET_TYPE[String(cat).trim().toLowerCase()] = entry.key;
    TOKEN_TO_SHEET_TYPE[canonicalToken(cat)] = entry.key;
  }
  for (const alias of entry.aliases || []) {
    const normAlias = String(alias).trim().toLowerCase();
    if (normAlias && normAlias !== entry.key) {
      LEGACY_SHEET_TYPE_ALIASES[normAlias] = entry.key;
    }
    TOKEN_TO_SHEET_TYPE[canonicalToken(alias)] = entry.key;
  }
}

// Preserve extra legacy route slugs
SLUG_TO_SHEET_TYPE['material-supply'] = 'circuit_breakers';
SLUG_TO_SHEET_TYPE['materials-supply'] = 'circuit_breakers';
SLUG_TO_SHEET_TYPE['materials'] = 'circuit_breakers';
SLUG_TO_SHEET_TYPE['circuit-breakers'] = 'circuit_breakers';
SLUG_TO_SHEET_TYPE['canteen'] = 'canteen_services';
SLUG_TO_SHEET_TYPE['it-relevant-items'] = 'it_related_items';
SLUG_TO_SHEET_TYPE['bolts-nuts'] = 'bolts_nuts';

function normalizeSheetType(raw) {
  if (!raw) return '';
  const trimmed = String(raw).trim();
  if (!trimmed) return '';
  const lower = trimmed.toLowerCase();
  if (REGISTRY_BY_KEY[lower]) return lower;
  if (LEGACY_SHEET_TYPE_ALIASES[lower]) return LEGACY_SHEET_TYPE_ALIASES[lower];
  if (SLUG_TO_SHEET_TYPE[lower]) return SLUG_TO_SHEET_TYPE[lower];
  if (CATEGORY_NAME_TO_SHEET_TYPE[lower]) return CATEGORY_NAME_TO_SHEET_TYPE[lower];
  const token = canonicalToken(trimmed);
  if (TOKEN_TO_SHEET_TYPE[token]) return TOKEN_TO_SHEET_TYPE[token];
  return trimmed;
}

function getRegistryEntry(raw) {
  const key = normalizeSheetType(raw);
  return key ? (REGISTRY_BY_KEY[key] || null) : null;
}

function hasOpeningSheetTemplate(raw) {
  const key = normalizeSheetType(raw);
  if (!key) return false;
  const entry = REGISTRY_BY_KEY[key];
  return Boolean(entry && entry.hasTemplate && TEMPLATES[key]);
}

function resolveCategoryToSheetType(categoryName) {
  if (!categoryName) return '';
  const norm = String(categoryName).trim().toLowerCase();
  if (!norm) return '';
  return CATEGORY_NAME_TO_SHEET_TYPE[norm] || TOKEN_TO_SHEET_TYPE[canonicalToken(categoryName)] || '';
}

// =========================================================================
// Shared Reusable Multi-Item Block Config & Helpers (enabled for IT Equipment)
// =========================================================================
const DEFAULT_IT_COLUMNS = TEMPLATES.it_related_items.columns.map((c) => ({ ...c }));
const IT_COL_PCT = DEFAULT_IT_COLUMNS.map((c) => c.widthPct);
const IT_MAX_ITEMS_PER_BIDDER = 10;
const IT_MAX_ROWS_TOTAL = 30;

function normalizeItColumnWidths(columns, fallbackCols = DEFAULT_IT_COLUMNS) {
  const list = Array.isArray(columns) && columns.length > 0 ? columns : fallbackCols;
  const visible = list.filter((c) => c && c.visible !== false);
  const target = visible.length > 0 ? visible : fallbackCols;
  const totalShare = target.reduce((sum, c) => sum + Math.max(0.5, Number(c.widthPct) || 5), 0);
  if (totalShare <= 0) {
    const eq = 100 / target.length;
    return target.map((c) => ({ ...c, widthPct: eq }));
  }
  return target.map((c) => ({
    ...c,
    id: c.id || c.key,
    widthPct: (Math.max(0.5, Number(c.widthPct) || 5) / totalShare) * 100
  }));
}

function resolveMultiItemColumns(templateConfig, customConfig) {
  const fallback = Array.isArray(templateConfig?.columns) && templateConfig.columns.length > 0
    ? templateConfig.columns
    : DEFAULT_IT_COLUMNS;
  const raw = Array.isArray(customConfig?.columns) && customConfig.columns.length > 0
    ? customConfig.columns
    : fallback;
  return normalizeItColumnWidths(raw, fallback);
}

function parseItNumeric(val) {
  if (val === null || val === undefined || val === '') return null;
  const cleaned = String(val)
    .replace(/^\s*(?:Rs\.?|LKR)\s*/i, '')
    .replace(/\s*\/-\s*$/, '')
    .replace(/,/g, '')
    .trim();
  if (!cleaned || cleaned === '-' || cleaned === '.') return null;
  if (!/^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(cleaned)) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function formatItMoney(val) {
  if (val === null || val === undefined || val === '') return '';
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return '';
    return val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  const str = String(val).trim();
  if (!str || str.toLowerCase() === 'nan') return '';
  const num = parseItNumeric(str);
  if (num === null) return str;
  return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatItQtyWithUnit(qty, unit) {
  const qStr = qty !== undefined && qty !== null ? String(qty).trim() : '';
  const uStr = unit !== undefined && unit !== null ? String(unit).trim() : '';
  if (!qStr) return '';
  return uStr ? `${qStr} ${uStr}` : qStr;
}

function createItItemId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function computeItItemFinancials(itemVal) {
  const iv = itemVal || {};
  const qtyRaw = iv.qty !== undefined && iv.qty !== null ? String(iv.qty).trim() : '';
  const unitPriceRaw = iv.unitPrice ?? iv.unitPriceWithoutVat ?? '';
  const rawTotalExcl = iv.totalExcl ?? iv.totalPriceWithoutVat ?? '';
  const rawTotalVat = iv.totalVat ?? '';
  const rawTotalIncl = iv.totalIncl ?? iv.totalPriceWithVat ?? '';

  return {
    description: String(iv.description ?? '').trim(),
    qty: qtyRaw,
    unit: String(iv.unit ?? 'Nos').trim() || 'Nos',
    qtyWithUnit: formatItQtyWithUnit(qtyRaw, iv.unit ?? 'Nos'),
    makeModel: String(iv.makeModel ?? '').trim(),
    unitPrice: formatItMoney(unitPriceRaw),
    totalExcl: formatItMoney(rawTotalExcl),
    totalVat: formatItMoney(rawTotalVat),
    totalIncl: formatItMoney(rawTotalIncl),
    remarks: String(iv.remarks ?? '').trim()
  };
}

function resolveItBidderNameAndAddress(bidder) {
  if (!bidder || typeof bidder !== 'object') return '';
  const combined = String(bidder.nameAndAddress || bidder.bidderNameAddress || bidder.nameAddressText || '').trim();
  const rawName = String(bidder.name || bidder.bidderName || '').trim();
  const rawAddr = String(bidder.address || bidder.bidderAddress || '').trim();
  if (combined) {
    if (combined.includes('\n')) return combined;
    if (rawAddr && !combined.includes(rawAddr)) return `${combined}\n${rawAddr}`;
    return combined;
  }
  if (rawName && rawAddr) return `${rawName}\n${rawAddr}`;
  return rawName || rawAddr || '';
}

function bidderHasFlatItData(bidder) {
  if (!bidder || typeof bidder !== 'object') return false;
  const v = bidder.values && typeof bidder.values === 'object' ? bidder.values : {};
  const keys = [
    'makeModel',
    'unitPriceWithoutVat',
    'unitPrice',
    'totalPriceWithoutVat',
    'totalExcl',
    'totalVat',
    'totalPriceWithVat',
    'totalIncl',
    'itemDescription'
  ];
  for (const k of keys) {
    if (bidder[k] !== undefined && bidder[k] !== null && String(bidder[k]).trim() !== '') return true;
    if (v[k] !== undefined && v[k] !== null && String(v[k]).trim() !== '') return true;
  }
  if (String(bidder.nameAndAddress || bidder.bidderNameAddress || bidder.nameAddressText || bidder.name || '').trim()) return true;
  if (String(bidder.remarks || bidder.remaks || v.remarks || '').trim()) return true;
  return false;
}

function migrateLegacyItBidder(bidder, defaultItem = null, idxSeed = 0) {
  const baseDefault = defaultItem && typeof defaultItem === 'object'
    ? defaultItem
    : { description: '', qty: '', unit: 'Nos' };
  const safeBidder = bidder && typeof bidder === 'object' ? bidder : {};
  const v = safeBidder.values && typeof safeBidder.values === 'object' ? safeBidder.values : {};

  if (Array.isArray(safeBidder.items) && safeBidder.items.length > 0) {
    const bidderFlatRemark = String(safeBidder.remarks ?? safeBidder.remaks ?? v.remarks ?? '');
    const normalizedItems = safeBidder.items.slice(0, IT_MAX_ITEMS_PER_BIDDER).map((it, iIdx) => {
      const itemRemark = it?.remarks !== undefined && it?.remarks !== null && String(it.remarks) !== ''
        ? String(it.remarks)
        : (iIdx === 0 ? bidderFlatRemark : '');
      return {
        id: String(it?.id || createItItemId(`${idxSeed}_${iIdx}`)),
        description: String(it?.description ?? ''),
        qty: it?.qty !== undefined && it?.qty !== null ? String(it.qty) : '',
        unit: it?.unit !== undefined && it?.unit !== null ? String(it.unit) : 'Nos',
        makeModel: String(it?.makeModel ?? ''),
        unitPrice: String(it?.unitPrice ?? it?.unitPriceWithoutVat ?? ''),
        totalExcl: String(it?.totalExcl ?? it?.totalPriceWithoutVat ?? ''),
        totalVat: String(it?.totalVat ?? ''),
        totalIncl: String(it?.totalIncl ?? it?.totalPriceWithVat ?? ''),
        remarks: itemRemark,
        ...(it?.customValues && typeof it.customValues === 'object' ? { customValues: { ...it.customValues } } : {})
      };
    });
    return {
      ...safeBidder,
      remarks: String(normalizedItems[0]?.remarks ?? bidderFlatRemark),
      items: normalizedItems
    };
  }

  const flatDesc = String(safeBidder.itemDescription ?? safeBidder.description ?? v.itemDescription ?? '').trim();
  const flatQty = String(safeBidder.qty ?? v.qty ?? '').trim();
  const flatUnit = String(safeBidder.unit ?? v.unit ?? '').trim();
  const flatMake = String(safeBidder.makeModel ?? v.makeModel ?? '').trim();
  const flatUnitPrice = String(safeBidder.unitPriceWithoutVat ?? safeBidder.unitPrice ?? v.unitPriceWithoutVat ?? '').trim();
  const flatTotalExcl = String(safeBidder.totalPriceWithoutVat ?? safeBidder.totalExcl ?? v.totalPriceWithoutVat ?? '').trim();
  const flatTotalVat = String(safeBidder.totalVat ?? v.totalVat ?? '').trim();
  const flatTotalIncl = String(safeBidder.totalPriceWithVat ?? safeBidder.totalIncl ?? v.totalPriceWithVat ?? '').trim();
  const flatRemarks = String(safeBidder.remarks ?? safeBidder.remaks ?? v.remarks ?? '').trim();

  const firstItem = {
    id: createItItemId(`${idxSeed}_0`),
    description: flatDesc || String(baseDefault.description || ''),
    qty: flatQty || String(baseDefault.qty || ''),
    unit: flatUnit || String(baseDefault.unit || 'Nos') || 'Nos',
    makeModel: flatMake,
    unitPrice: flatUnitPrice,
    totalExcl: flatTotalExcl,
    totalVat: flatTotalVat,
    totalIncl: flatTotalIncl,
    remarks: flatRemarks
  };

  return {
    ...safeBidder,
    remarks: flatRemarks,
    items: [firstItem]
  };
}

function validateItBidderItems(bidders) {
  if (!Array.isArray(bidders)) return null;
  for (let bIdx = 0; bIdx < bidders.length; bIdx++) {
    const bidder = bidders[bIdx];
    const items = Array.isArray(bidder?.items) ? bidder.items : [];
    for (let rIdx = 0; rIdx < items.length; rIdx++) {
      const it = items[rIdx] || {};
      const desc = String(it.description || '').trim();
      const qtyStr = String(it.qty ?? '').trim();
      const unitPriceStr = String(it.unitPrice ?? '').trim();
      const totalExclStr = String(it.totalExcl ?? '').trim();
      const totalVatStr = String(it.totalVat ?? '').trim();
      const totalInclStr = String(it.totalIncl ?? '').trim();
      const hasOtherValue = Boolean(
        String(it.makeModel || '').trim() ||
        unitPriceStr ||
        totalExclStr ||
        totalVatStr ||
        totalInclStr
      );
      if (hasOtherValue && !desc) {
        return `Bidder #${bIdx + 1}, Item #${rIdx + 1}: Description of Items is required when item details are entered.`;
      }
      if (qtyStr) {
        const qn = parseItNumeric(qtyStr);
        if (qn === null || qn < 0) {
          return `Bidder #${bIdx + 1}, Item #${rIdx + 1}: Qty must be a valid non-negative number.`;
        }
      }
      if (unitPriceStr) {
        const upn = parseItNumeric(unitPriceStr);
        if (upn === null || upn < 0) {
          return `Bidder #${bIdx + 1}, Item #${rIdx + 1}: Unit Price must be a valid non-negative number.`;
        }
      }
      if (totalExclStr) {
        const ten = parseItNumeric(totalExclStr);
        if (ten === null || ten < 0) {
          return `Bidder #${bIdx + 1}, Item #${rIdx + 1}: Total Price without VAT must be a valid non-negative number.`;
        }
      }
      if (totalVatStr) {
        const tvn = parseItNumeric(totalVatStr);
        if (tvn === null || tvn < 0) {
          return `Bidder #${bIdx + 1}, Item #${rIdx + 1}: Total VAT must be a valid non-negative number.`;
        }
      }
      if (totalInclStr) {
        const tin = parseItNumeric(totalInclStr);
        if (tin === null || tin < 0) {
          return `Bidder #${bIdx + 1}, Item #${rIdx + 1}: Total Price with VAT must be a valid non-negative number.`;
        }
      }
    }
  }
  return null;
}

function buildItemRows(bidders = [], opts = {}) {
  const defaultItem = opts.defaultItem && typeof opts.defaultItem === 'object'
    ? opts.defaultItem
    : { description: '', qty: '', unit: 'Nos' };
  const padItem = opts.padItem && typeof opts.padItem === 'object'
    ? opts.padItem
    : { description: '', qty: '', unit: 'Nos' };
  const padToMinRows = Number(opts.padToMinRows || 0);
  const rawList = Array.isArray(bidders) ? bidders : [];

  const migratedBlocks = rawList.map((b, idx) => migrateLegacyItBidder(b, defaultItem, idx));
  const allSingle = migratedBlocks.every((blk) => !Array.isArray(blk.items) || blk.items.length <= 1);
  const displayBlocks =
    padToMinRows > 0 && (migratedBlocks.length === 0 || (migratedBlocks.length < padToMinRows && allSingle))
      ? Array.from({ length: Math.max(padToMinRows, migratedBlocks.length) }).map((_, idx) =>
          migratedBlocks[idx] || migrateLegacyItBidder({}, padItem, idx)
        )
      : migratedBlocks;

  const rows = [];
  displayBlocks.forEach((bData, bIdx) => {
    const rawItems = Array.isArray(bData.items) && bData.items.length > 0
      ? bData.items.slice(0, IT_MAX_ITEMS_PER_BIDDER)
      : [migrateLegacyItBidder({}, defaultItem, bIdx).items[0]];
    const blockSize = Math.max(1, rawItems.length);
    const nameAddr = resolveItBidderNameAndAddress(bData);
    const remarks = String(bData?.remarks || bData?.remaks || bData?.values?.remarks || '').trim();
    const hasFlatOrNamedData = bidderHasFlatItData(bData) || Boolean(nameAddr.trim() || remarks);
    const hasMultiOrCustomItems =
      blockSize > 1 ||
      rawItems.some((it) => {
        const fin = computeItItemFinancials(it);
        return Boolean(
          fin.makeModel ||
          fin.unitPrice ||
          fin.totalExcl ||
          fin.totalVat ||
          fin.totalIncl ||
          (fin.description && fin.description !== String(defaultItem.description || '').trim())
        );
      });
    const showDefaultCols = hasFlatOrNamedData || hasMultiOrCustomItems;

    rawItems.forEach((rawIt, rIdx) => {
      const fin = computeItItemFinancials(rawIt);
      const isCustomDesc = Boolean(fin.description) && fin.description !== String(defaultItem.description || '').trim();
      const showDesc = showDefaultCols || isCustomDesc;
      const itemRemarks = rawIt?.remarks !== undefined && rawIt?.remarks !== null
        ? String(rawIt.remarks).trim()
        : (rIdx === 0 ? remarks : '');
      const cells = {
        bidder_name_address: nameAddr,
        description: showDesc ? fin.description : '',
        qty: showDesc ? fin.qtyWithUnit : '',
        make_model: fin.makeModel,
        unit_price_no_vat: fin.unitPrice,
        total_price_no_vat: fin.totalExcl,
        total_vat: fin.totalVat,
        total_price_with_vat: fin.totalIncl,
        remarks: itemRemarks
      };
      if (rawIt?.customValues && typeof rawIt.customValues === 'object') {
        for (const [ck, cv] of Object.entries(rawIt.customValues)) {
          cells[ck] = String(cv ?? '');
        }
      }
      if (bData?.customValues && typeof bData.customValues === 'object') {
        for (const [ck, cv] of Object.entries(bData.customValues)) {
          if (cells[ck] === undefined || cells[ck] === '') {
            cells[ck] = String(cv ?? '');
          }
        }
      }
      rows.push({
        bidderIndex: bIdx,
        itemIndex: rIdx,
        isFirstOfBlock: rIdx === 0,
        isLastOfBlock: rIdx === blockSize - 1,
        blockSize,
        bidder: bData,
        item: rawIt,
        financials: fin,
        showDefaultCols: showDesc,
        cells
      });
    });
  });

  return rows;
}

module.exports = {
  TEMPLATES,
  OPENING_SHEET_REGISTRY,
  REGISTRY_BY_KEY,
  SLUG_TO_SHEET_TYPE,
  CATEGORY_NAME_TO_SHEET_TYPE,
  ALL_SHEET_TYPES: Object.keys(TEMPLATES),
  ALL_SELECTABLE_SHEET_TYPES: OPENING_SHEET_REGISTRY.map(e => e.key),
  LEGACY_SHEET_TYPE_ALIASES,
  normalizeSheetType,
  getRegistryEntry,
  hasOpeningSheetTemplate,
  resolveCategoryToSheetType,
  HEADER_CONFIG,
  resolveOpeningDateTimeParts,
  formatOpeningDateTime,
  DEFAULT_BOLTS_COLUMNS,
  DEFAULT_CIRCUIT_BREAKERS_COLUMNS,
  DEFAULT_CIRCUIT_BREAKERS_DELIVERY_PLACE,
  CIRCUIT_BREAKERS_COL_PCT,
  normalizeBoltsColumnWidths,
  formatBoltsQuantity,
  BOLTS_NUTS_COL_PCT,
  DEFAULT_BOLTS_NUTS_ITEMS,
  computeBoltsRowFinancials,
  computeCircuitBreakerRowFinancials,
  DEFAULT_IT_COLUMNS,
  IT_COL_PCT,
  IT_MAX_ITEMS_PER_BIDDER,
  IT_MAX_ROWS_TOTAL,
  normalizeItColumnWidths,
  resolveMultiItemColumns,
  parseItNumeric,
  formatItMoney,
  formatItQtyWithUnit,
  createItItemId,
  computeItItemFinancials,
  resolveItBidderNameAndAddress,
  bidderHasFlatItData,
  migrateLegacyItBidder,
  validateItBidderItems,
  buildItemRows,
  OPENING_SHEET_DESCRIPTION_PREFIX,
  buildSheetDescription,
  isLegacyTemplateDefaultDescription,
  defaultColumns: TEMPLATES.building_rental.defaultColumns,
  defaultRowCount: 3,
  minRowCount: 1,
  maxRowCount: 12,
  minColumns: 2,
  maxColumns: 6,
  minCommitteeRows: 1,
  maxCommitteeRows: 5,
  defaultOpeningTime: '10.00 A.M.'
};
