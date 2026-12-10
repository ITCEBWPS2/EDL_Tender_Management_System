import { BondType } from '../utils/bidSecurity';

export interface BidBondItem {
  bidderId: string;
  bidderName: string;
  bidderAddress: string;
  bidBondNumber: string;
  bondType?: BondType;
  bank: string;
  branch?: string;
  expiryDate: string; // ISO or YYYY-MM-DD
  source: 'opening-sheet' | 'manual';
  verification?: {
    status: 'pending' | 'verified' | 'rejected';
    verifiedBy?: string;
    verifiedAt?: string | null;
    remark?: string;
  };
  createdBy?: string;
  updatedAt?: string;
}

export function generateManualBidderId(): string {
  return `manual_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
}
