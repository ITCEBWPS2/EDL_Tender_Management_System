import React from 'react';
import { BondExtendListPage } from './BondExtendListPage';

export function BidBondExtendListPage() {
  return <BondExtendListPage bondType="bid" />;
}

export function PerformanceBondExtendListPage() {
  return <BondExtendListPage bondType="performance" />;
}
