export const SRI_LANKAN_BANKS: string[] = [
  'Bank of Ceylon',
  "People's Bank",
  'National Savings Bank',
  'Commercial Bank of Ceylon',
  'Hatton National Bank',
  'Sampath Bank',
  'Seylan Bank',
  'Nations Trust Bank',
  'DFCC Bank',
  'NDB Bank',
  'Pan Asia Bank',
  'Union Bank',
  'Cargills Bank',
  'Amana Bank',
  'HSBC',
  'Standard Chartered Bank',
  'Regional Development Bank',
  'Other'
];

export interface SecurityColumnConfig {
  id: string;
  header: string;
  widthPct: number;
  align: 'left' | 'center' | 'right';
  fontSize: number;
  type: 'text' | 'number' | 'currency' | 'date' | 'auto';
  hidden: boolean;
  group?: string;
  mergeAcrossBlock: boolean;
}

export interface SecurityRowTemplate {
  id: string;
  description: string;
  layout: 'separate' | 'merged';
  mergeFromColId?: string;
  mergeToColId?: string;
}

export interface BocOfficial {
  name: string;
  designation: string;
}

export interface SecuritySheetConfig {
  title: string;
  bidderRowCount?: number;
  labels: {
    tenderNumberLabel: string;
    descriptionLabel: string;
    openingDateTimeLabel: string;
    bidSecurityAmount: string;
    daysCount: number;
  };
  columns: SecurityColumnConfig[];
  rowTemplates: SecurityRowTemplate[];
  officials: BocOfficial[];
  showReceiptBlock: boolean;
}

export function createDefaultSecuritySheetConfig(): SecuritySheetConfig {
  return {
    title: 'ELECTRICITY DISTRIBUTION LANKA (PRIVATE) LIMITED',
    labels: {
      tenderNumberLabel: 'TENDER NUMBER :',
      descriptionLabel: 'DISCRIPTION OF THE TENDER :',
      openingDateTimeLabel: 'DATE & TIME OF THE OPENING :',
      bidSecurityAmount: '60,000.00',
      daysCount: 366
    },
    columns: [
      { id: 'offer_no', header: 'OFFER NO', widthPct: 3.5, align: 'center', fontSize: 11, type: 'auto', hidden: false, mergeAcrossBlock: true },
      { id: 'name_address', header: 'NAME & ADDRESS OF THE BIDDER', widthPct: 14, align: 'left', fontSize: 11, type: 'text', hidden: false, mergeAcrossBlock: true },
      { id: 'duplicate_received', header: 'DUPLICATE RECEIVED', widthPct: 7, align: 'center', fontSize: 11, type: 'text', hidden: false, mergeAcrossBlock: true },
      { id: 'description', header: 'Description', widthPct: 10.5, align: 'left', fontSize: 11, type: 'text', hidden: false, mergeAcrossBlock: false },
      { id: 'price_with_comm', header: 'Price Per 12 hour shift (with commision)(b)', widthPct: 6.5, align: 'right', fontSize: 11, type: 'currency', hidden: false, mergeAcrossBlock: false },
      { id: 'price_c', header: 'Price Per 12 hour shift ©', widthPct: 5, align: 'right', fontSize: 11, type: 'currency', hidden: false, mergeAcrossBlock: false },
      { id: 'epf_paid_to_emp', header: 'EPF (Paid to employee) (d)', widthPct: 5.5, align: 'right', fontSize: 11, type: 'currency', hidden: false, mergeAcrossBlock: false },
      { id: 'etf_paid_to_emp', header: 'ETF (Paid to employee) ( e)', widthPct: 5.5, align: 'right', fontSize: 11, type: 'currency', hidden: false, mergeAcrossBlock: false },
      { id: 'epf_paid_from_emp', header: 'EPF (Paid from employee) (f)', widthPct: 5.5, align: 'right', fontSize: 11, type: 'currency', hidden: false, mergeAcrossBlock: false },
      { id: 'price_incl_epf', header: 'Price Per 12 hour shift (Including EPF) (c-f)', widthPct: 6, align: 'right', fontSize: 11, type: 'currency', hidden: false, mergeAcrossBlock: false },
      { id: 'commission_12hr', header: 'Commision for 12 hrs shift (per 1 day)(b-(c+d+e)', widthPct: 6, align: 'right', fontSize: 11, type: 'currency', hidden: false, mergeAcrossBlock: false },
      { id: 'total_excl_vat', header: 'Total Cost excluding VAT', widthPct: 5.5, align: 'right', fontSize: 11, type: 'currency', hidden: false, mergeAcrossBlock: false },
      { id: 'vat_component', header: 'VAT Component', widthPct: 5, align: 'right', fontSize: 11, type: 'currency', hidden: false, mergeAcrossBlock: false },
      { id: 'bank_piv', header: 'Bank / PIV', widthPct: 4.5, align: 'center', fontSize: 11, type: 'text', hidden: false, group: 'VALUE OF THE BID SECURITY', mergeAcrossBlock: true },
      { id: 'bond_no', header: 'Bond No:', widthPct: 4, align: 'center', fontSize: 11, type: 'text', hidden: false, group: 'VALUE OF THE BID SECURITY', mergeAcrossBlock: true },
      { id: 'bond_expiry', header: 'Bid Bond Expiered On', widthPct: 5, align: 'center', fontSize: 11, type: 'date', hidden: false, group: 'VALUE OF THE BID SECURITY', mergeAcrossBlock: true },
      { id: 'sample_status', header: 'SAMPLE STATUS', widthPct: 4, align: 'center', fontSize: 11, type: 'text', hidden: true, mergeAcrossBlock: true },
      { id: 'remarks', header: 'Remaks', widthPct: 5.5, align: 'left', fontSize: 11, type: 'text', hidden: false, mergeAcrossBlock: true }
    ],
    rowTemplates: [
      { id: 'r1', description: 'Per Person per 12 hr. shift Without firearms', layout: 'separate' },
      { id: 'r2', description: 'Total amount for 366 days (Excluding Taxes)', layout: 'merged', mergeFromColId: 'price_with_comm', mergeToColId: 'vat_component' },
      { id: 'r3', description: 'Per Person per 9 hr. shift With firearms', layout: 'separate' },
      { id: 'r4', description: 'Total amount for 366 days (Excluding Taxes)', layout: 'merged', mergeFromColId: 'price_with_comm', mergeToColId: 'vat_component' }
    ],
    officials: [
      { name: 'Eng.(Ms.)G.C.Chandrasekara', designation: 'EE (EM)' },
      { name: 'Mrs.D.H.G.A.Ariyadasa', designation: 'AA (Exp.)' },
      { name: 'Mrs.T.A.T.E.Premathilaka', designation: 'Pro. Clerk 1' }
    ],
    showReceiptBlock: true
  };
}

export function createDefaultItRelatedItemsConfig(): SecuritySheetConfig {
  return {
    title: 'ELECTRICITY DISTRIBUTION LANKA (PRIVATE) LIMITED',
    bidderRowCount: 5,
    labels: {
      tenderNumberLabel: 'TENDER NUMBER :',
      descriptionLabel: 'DISCRIPTION OF THE TENDER :',
      openingDateTimeLabel: 'DATE & TIME OF THE OPENING :',
      bidSecurityAmount: '',
      daysCount: 0,
    },
    columns: [
      { id: 'offer_no', header: 'OFFER NO', widthPct: 4, align: 'center', fontSize: 11, type: 'auto', hidden: true, mergeAcrossBlock: false },
      { id: 'name_address', header: 'NAME & ADDRESS OF THE BIDDER', widthPct: 26, align: 'left', fontSize: 11, type: 'text', hidden: false, mergeAcrossBlock: false },
      { id: 'duplicate_received', header: 'DUPLICATE RECEIVED', widthPct: 6, align: 'center', fontSize: 11, type: 'text', hidden: true, mergeAcrossBlock: false },
      { id: 'description', header: 'Description of Items', widthPct: 13.5, align: 'left', fontSize: 9, type: 'text', hidden: false, mergeAcrossBlock: false },
      { id: 'qty', header: 'Qty', widthPct: 4.5, align: 'center', fontSize: 9, type: 'text', hidden: false, mergeAcrossBlock: false },
      { id: 'make_model', header: 'Make/Model', widthPct: 9, align: 'left', fontSize: 11, type: 'text', hidden: false, mergeAcrossBlock: false },
      { id: 'unit_price_no_vat', header: 'Unit Price without VAT Rs.', widthPct: 9.5, align: 'right', fontSize: 11, type: 'currency', hidden: false, mergeAcrossBlock: false },
      { id: 'total_price_no_vat', header: 'Total Price without VAT Rs.', widthPct: 10.5, align: 'right', fontSize: 11, type: 'currency', hidden: false, mergeAcrossBlock: false },
      { id: 'total_vat', header: 'Total VAT Rs.', widthPct: 8.5, align: 'right', fontSize: 11, type: 'currency', hidden: false, mergeAcrossBlock: false },
      { id: 'total_price_with_vat', header: 'Total Price with VAT', widthPct: 10.5, align: 'right', fontSize: 11, type: 'currency', hidden: false, mergeAcrossBlock: false },
      { id: 'remarks', header: 'REMAKS', widthPct: 8, align: 'left', fontSize: 11, type: 'text', hidden: false, mergeAcrossBlock: false },
      { id: 'bank_name', header: 'Bank / Insurance', widthPct: 8, align: 'left', fontSize: 11, type: 'text', hidden: true, group: 'BID SECURITY', mergeAcrossBlock: false },
      { id: 'bond_number', header: 'Bond No.', widthPct: 7, align: 'center', fontSize: 11, type: 'text', hidden: true, group: 'BID SECURITY', mergeAcrossBlock: false },
      { id: 'bond_amount', header: 'Amount', widthPct: 7, align: 'right', fontSize: 11, type: 'currency', hidden: true, group: 'BID SECURITY', mergeAcrossBlock: false },
    ],
    rowTemplates: [],
    officials: [],
    showReceiptBlock: false,
  };
}

export function createDefaultCircuitBreakersConfig(): SecuritySheetConfig {
  return {
    title: 'ELECTRICITY DISTRIBUTION LANKA (PRIVATE) LIMITED',
    bidderRowCount: 4,
    labels: {
      tenderNumberLabel: 'Tender No',
      descriptionLabel: 'Description of the Tender',
      openingDateTimeLabel: 'Date & Time of the Opening',
      bidSecurityAmount: '45,000.00',
      daysCount: 0,
    },
    columns: [
      { id: 'offer_no', header: 'Offer No', widthPct: 3, align: 'center', fontSize: 8, type: 'auto', hidden: false, mergeAcrossBlock: false },
      { id: 'name_address', header: "Bidder's Name & Address", widthPct: 17.5, align: 'left', fontSize: 9, type: 'text', hidden: false, mergeAcrossBlock: false },
      { id: 'description', header: 'Item Description', widthPct: 16, align: 'left', fontSize: 8, type: 'text', hidden: false, mergeAcrossBlock: false },
      { id: 'qty', header: 'Total Quantity (Nos)', widthPct: 5.5, align: 'center', fontSize: 8, type: 'text', hidden: false, mergeAcrossBlock: false },
      { id: 'part_model_no', header: 'Part / Model No of the offered item as stated in the catalogue', widthPct: 6.5, align: 'left', fontSize: 8, type: 'text', hidden: false, mergeAcrossBlock: false },
      { id: 'unit_ex_factory_price', header: 'Unit Ex-Factory Price (in Bid Currency), Excluding VAT', widthPct: 7, align: 'right', fontSize: 8, type: 'currency', hidden: false, mergeAcrossBlock: false },
      { id: 'total_ex_factory_price', header: 'Total Ex-Factory Price in Bid Currency, Excluding VAT', widthPct: 7, align: 'right', fontSize: 8, type: 'currency', hidden: false, mergeAcrossBlock: false },
      { id: 'transport_charges', header: 'Transport Charges to the places of delivery stated in the Bid Data Sheet, (in LKR)\na) WPS II stores at Kolonnawa', widthPct: 12, align: 'right', fontSize: 8, type: 'currency', hidden: false, mergeAcrossBlock: false },
      { id: 'bank_name', header: 'Bank/PIV', widthPct: 5.5, align: 'left', fontSize: 8, type: 'text', hidden: false, group: 'Value of the Bid Security', mergeAcrossBlock: false },
      { id: 'bond_number', header: 'Bond No', widthPct: 4.5, align: 'center', fontSize: 8, type: 'text', hidden: false, group: 'Value of the Bid Security', mergeAcrossBlock: false },
      { id: 'bid_bond_expired_on', header: 'Bid Bond Expired on', widthPct: 5, align: 'center', fontSize: 8, type: 'date', hidden: false, group: 'Value of the Bid Security', mergeAcrossBlock: false },
      { id: 'no_of_pages', header: 'No of Pages', widthPct: 4.5, align: 'center', fontSize: 8, type: 'number', hidden: false, mergeAcrossBlock: false },
      { id: 'remarks', header: 'Remarks', widthPct: 6, align: 'left', fontSize: 8, type: 'text', hidden: false, mergeAcrossBlock: false },
    ],
    rowTemplates: [],
    officials: [],
    showReceiptBlock: true,
  };
}
