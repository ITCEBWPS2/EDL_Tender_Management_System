function createDefaultSecuritySheetConfig() {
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
      { id: 'offer_no', header: 'OFFER NO', widthPct: 4, align: 'center', fontSize: 8, type: 'auto', hidden: false, mergeAcrossBlock: true },
      { id: 'name_address', header: 'NAME & ADDRESS OF THE BIDDER', widthPct: 18, align: 'left', fontSize: 8, type: 'text', hidden: false, mergeAcrossBlock: true },
      { id: 'duplicate_received', header: 'DUPLICATE RECEIVED', widthPct: 5, align: 'center', fontSize: 8, type: 'text', hidden: false, mergeAcrossBlock: true },
      { id: 'description', header: 'Description', widthPct: 12, align: 'left', fontSize: 8, type: 'text', hidden: false, mergeAcrossBlock: false },
      { id: 'price_with_comm', header: 'Price Per 12 hour shift (with commision)(b)', widthPct: 5.5, align: 'right', fontSize: 8, type: 'currency', hidden: false, mergeAcrossBlock: false },
      { id: 'price_c', header: 'Price Per 12 hour shift ©', widthPct: 5.5, align: 'right', fontSize: 8, type: 'currency', hidden: false, mergeAcrossBlock: false },
      { id: 'epf_paid_to_emp', header: 'EPF (Paid to employee) (d)', widthPct: 5, align: 'right', fontSize: 8, type: 'currency', hidden: false, mergeAcrossBlock: false },
      { id: 'etf_paid_to_emp', header: 'ETF (Paid to employee) ( e)', widthPct: 5, align: 'right', fontSize: 8, type: 'currency', hidden: false, mergeAcrossBlock: false },
      { id: 'epf_paid_from_emp', header: 'EPF (Paid from employee) (f)', widthPct: 5, align: 'right', fontSize: 8, type: 'currency', hidden: false, mergeAcrossBlock: false },
      { id: 'price_incl_epf', header: 'Price Per 12 hour shift (Including EPF) (c-f)', widthPct: 5.5, align: 'right', fontSize: 8, type: 'currency', hidden: false, mergeAcrossBlock: false },
      { id: 'commission_12hr', header: 'Commision for 12 hrs shift (per 1 day)(b-(c+d+e)', widthPct: 5.5, align: 'right', fontSize: 8, type: 'currency', hidden: false, mergeAcrossBlock: false },
      { id: 'total_excl_vat', header: 'Total Cost excluding VAT', widthPct: 6, align: 'right', fontSize: 8, type: 'currency', hidden: false, mergeAcrossBlock: false },
      { id: 'vat_component', header: 'VAT Component', widthPct: 5.5, align: 'right', fontSize: 8, type: 'currency', hidden: false, mergeAcrossBlock: false },
      { id: 'bank_piv', header: 'Bank / PIV', widthPct: 4.5, align: 'center', fontSize: 8, type: 'text', hidden: false, group: 'VALUE OF THE BID SECURITY', mergeAcrossBlock: true },
      { id: 'bond_no', header: 'Bond No:', widthPct: 4, align: 'center', fontSize: 8, type: 'text', hidden: false, group: 'VALUE OF THE BID SECURITY', mergeAcrossBlock: true },
      { id: 'bond_expiry', header: 'Bid Bond Expiered On', widthPct: 4.5, align: 'center', fontSize: 8, type: 'date', hidden: false, group: 'VALUE OF THE BID SECURITY', mergeAcrossBlock: true },
      { id: 'sample_status', header: 'SAMPLE STATUS', widthPct: 4, align: 'center', fontSize: 8, type: 'text', hidden: true, mergeAcrossBlock: true },
      { id: 'remarks', header: 'Remaks', widthPct: 4.5, align: 'left', fontSize: 8, type: 'text', hidden: false, mergeAcrossBlock: true }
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

module.exports = { createDefaultSecuritySheetConfig };
