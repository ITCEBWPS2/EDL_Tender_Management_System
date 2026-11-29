import { Record as TmsRecord } from './types';

export interface Clerk2Defaults {
  matItemCode: string;
  matDescription: string;
  srvDescription: string;
  srvServiceType: string;
}

/**
 * Maps Clerk 1 tender fields to matching Clerk 2 form defaults.
 * Keeps Clerk 1 as the source of truth without mutating Clerk 1 data.
 */
export const mapTenderToClerk2Defaults = (tender: TmsRecord | null | undefined): Clerk2Defaults => {
  if (!tender) {
    return {
      matItemCode: '',
      matDescription: '',
      srvDescription: '',
      srvServiceType: ''
    };
  }

  return {
    matItemCode: String(tender.plCode || '').trim(),
    matDescription: String(tender.description || '').trim(),
    srvDescription: String(tender.description || '').trim(),
    srvServiceType: String(tender.category || '').trim()
  };
};
