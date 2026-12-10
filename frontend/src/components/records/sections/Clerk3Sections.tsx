import { ShieldCheck, Building2, AlertTriangle } from 'lucide-react';
import { getSectionTitle } from '../../../config/partSections';
import { Input } from '../../ui/Input';
import { DatePicker } from '../../ui/DatePicker';
import { BondTypeSelect } from '../../common/BondTypeSelect';
import { BondType, bondTypeRequiresBank, resolveBondTypeAndBank } from '../../../utils/bidSecurity';

export interface Clerk3SectionsProps {
  readOnly?: boolean;

  // Bid Bond (optional / legacy compatibility)
  bidBondNumber?: string;
  onBidBondNumberChange?: (val: string) => void;
  bidBondType?: BondType;
  onBidBondTypeChange?: (val: BondType) => void;
  bidBondBank?: string;
  onBidBondBankChange?: (val: string) => void;
  bidValidityDate?: string;
  onBidValidityDateChange?: (val: string) => void;
  showBidBond?: boolean;

  // Performance Bond
  performanceBondNumber: string;
  onPerformanceBondNumberChange?: (val: string) => void;
  performanceBondType?: BondType;
  onPerformanceBondTypeChange?: (val: BondType) => void;
  performanceBondBank: string;
  onPerformanceBondBankChange?: (val: string) => void;
  performanceBondBranch?: string;
  onPerformanceBondBranchChange?: (val: string) => void;
  performanceBondExpiryDate?: string;
  onPerformanceBondExpiryDateChange?: (val: string) => void;

  // Optional custom section titles/numbers
  sectionTitles?: {
    bidBond?: string;
    performanceBond?: string;
  };
}

export function Clerk3Sections({
  readOnly = false,
  sectionTitles,
  showBidBond = false,
  bidBondNumber = '',
  onBidBondNumberChange,
  bidBondType = '',
  onBidBondTypeChange,
  bidBondBank = '',
  onBidBondBankChange,
  bidValidityDate = '',
  onBidValidityDateChange,
  performanceBondNumber,
  onPerformanceBondNumberChange,
  performanceBondType = '',
  onPerformanceBondTypeChange,
  performanceBondBank,
  onPerformanceBondBankChange,
  performanceBondBranch = '',
  onPerformanceBondBranchChange,
  performanceBondExpiryDate = '',
  onPerformanceBondExpiryDateChange
}: Clerk3SectionsProps) {
  // Check if expiry date is in the past
  const isExpired = Boolean(
    performanceBondExpiryDate &&
    !isNaN(Date.parse(performanceBondExpiryDate)) &&
    new Date(performanceBondExpiryDate).setHours(0, 0, 0, 0) < new Date().setHours(0, 0, 0, 0)
  );
  const resolvedPerfBond = resolveBondTypeAndBank(performanceBondType, performanceBondBank);
  const showPerfBranch = bondTypeRequiresBank(resolvedPerfBond.bondType);

  return (
    <div className="space-y-6">
      {/* SECTION: BID BOND (Only if explicitly shown) */}
      {showBidBond && (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 md:p-8 space-y-6">
          <div className="border-b border-slate-100 pb-4 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-[#FFF6E5] rounded-lg text-[#8B0A2B]">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {sectionTitles?.bidBond || getSectionTitle('part3', 0)}
                </h2>
                <p className="text-xs text-slate-500">Bid bond number, bank and validity period</p>
              </div>
            </div>
            {readOnly && (
              <span className="px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider rounded bg-slate-100 text-slate-600 border border-slate-200">
                Read-Only
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Input
              label="Bid Bond Number"
              name="bidBondNumber"
              placeholder="Enter Bid Bond number..."
              value={bidBondNumber}
              onChange={(e) => onBidBondNumberChange && onBidBondNumberChange(e.target.value)}
              disabled={readOnly}
            />

            <BondTypeSelect
              label="Bank / PIV / Cheque"
              namePrefix="clerk3BidBond"
              bondType={bidBondType}
              bank={bidBondBank}
              onChange={({ bondType: nextType, bank: nextBank }) => {
                if (onBidBondTypeChange) onBidBondTypeChange(nextType);
                if (onBidBondBankChange) onBidBondBankChange(nextBank);
              }}
              disabled={readOnly}
            />

            <DatePicker
              label="Bid Validity Period (Expiry Date)"
              name="bidValidityDate"
              value={bidValidityDate}
              onChange={(e) => onBidValidityDateChange && onBidValidityDateChange(e.target.value)}
              disabled={readOnly}
            />
          </div>
        </div>
      )}

      {/* SECTION: PERFORMANCE BOND */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 md:p-8 space-y-6">
        <div className="border-b border-slate-100 pb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-[#FFF6E5] rounded-lg text-[#8B0A2B]">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                {sectionTitles?.performanceBond || getSectionTitle('part3', 1)}
              </h2>
              <p className="text-xs text-slate-500">Performance bond number and bank</p>
            </div>
          </div>
          {readOnly && (
            <span className="px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider rounded bg-slate-100 text-slate-600 border border-slate-200">
              Read-Only
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Input
            label="Performance Bond Number"
            name="performanceBondNumber"
            placeholder="Enter Performance Bond number..."
            value={performanceBondNumber}
            onChange={(e) =>
              onPerformanceBondNumberChange && onPerformanceBondNumberChange(e.target.value)
            }
            disabled={readOnly}
          />

          <BondTypeSelect
            label="Bank / PIV / Cheque"
            namePrefix="performanceBond"
            bondType={performanceBondType}
            bank={performanceBondBank}
            onChange={({ bondType: nextType, bank: nextBank }) => {
              if (onPerformanceBondTypeChange) onPerformanceBondTypeChange(nextType);
              if (onPerformanceBondBankChange) onPerformanceBondBankChange(nextBank);
              if ((nextType === 'piv' || !nextType) && onPerformanceBondBranchChange) {
                onPerformanceBondBranchChange('');
              }
            }}
            disabled={readOnly}
          />

          {showPerfBranch && (
            <Input
              label="Branch"
              name="performanceBondBranch"
              placeholder="Enter branch"
              value={performanceBondBranch}
              onChange={(e) =>
                onPerformanceBondBranchChange && onPerformanceBondBranchChange(e.target.value)
              }
              disabled={readOnly}
            />
          )}

          <div>
            <DatePicker
              label="Validity Period (Expiry Date)"
              name="performanceBondExpiryDate"
              value={performanceBondExpiryDate}
              onChange={(e) =>
                onPerformanceBondExpiryDateChange &&
                onPerformanceBondExpiryDateChange(e.target.value)
              }
              disabled={readOnly}
            />
            {isExpired && (
              <p className="mt-1.5 flex items-center gap-1.5 text-xs text-amber-600 font-medium">
                <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
                <span>Notice: This performance bond expiry date is in the past.</span>
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
