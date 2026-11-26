import React from 'react';
import { OpeningSheetBidders, SheetBiddersProps } from './OpeningSheetBidders';

export function EmbeddedSheetForm(props: SheetBiddersProps) {
  return <OpeningSheetBidders {...props} />;
}
