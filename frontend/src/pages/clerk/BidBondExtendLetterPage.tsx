import React from 'react';
import { BondExtendLetterPage } from './BondExtendLetterPage';

export function BidBondExtendLetterPage() {
  return <BondExtendLetterPage bondType="bid" />;
}

export function PerformanceBondExtendLetterPage() {
  return <BondExtendLetterPage bondType="performance" />;
}
