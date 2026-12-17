import React, { useState, useEffect } from 'react';
import { getSectionTitle } from '../../config/partSections';
import {
  Shield,
  ShieldCheck,
  Plus,
  Trash2,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Check,
  XCircle,
  Info
} from 'lucide-react';
import { Input } from '../ui/Input';
import { DatePicker } from '../ui/DatePicker';
import { Button } from '../ui/Button';
import { BondTypeSelect } from '../common/BondTypeSelect';
import { formatBondTypeDisplay, resolveBondTypeAndBank } from '../../utils/bidSecurity';
import { BidBondItem, generateManualBidderId } from '../../types/bidBond';

export interface BidBondTabsProps {
  bidBonds: BidBondItem[];
  onChange?: (updatedBonds: BidBondItem[]) => void;
  // Clerk 1 vs Clerk 3 / Later stage read only
  readOnly?: boolean;
  // Verification mode for Clerk 3
  isVerificationMode?: boolean;
  onVerify?: (bidderId: string, status: 'verified' | 'rejected', note?: string) => Promise<void>;
  isVerifying?: boolean;
  // Section Title override (default from PART_SECTIONS: "Section 5: Bid Bond")
  sectionTitle?: string;
  showLegacyBranch?: boolean;
  errors?: Record<string, string>; // e.g. "bidBonds[0].bidBondNumber": "..."
  activeTabIndex?: number;
  onTabChange?: (index: number) => void;
}

export function BidBondTabs({
  bidBonds = [],
  onChange,
  readOnly = false,
  isVerificationMode = false,
  onVerify,
  isVerifying = false,
  sectionTitle = getSectionTitle('part1', 4),
  showLegacyBranch = false,
  errors = {},
  activeTabIndex: controlledTabIndex,
  onTabChange
}: BidBondTabsProps) {
  const [internalActiveTab, setInternalActiveTab] = useState<number>(0);
  const [rejectModalBidder, setRejectModalBidder] = useState<BidBondItem | null>(null);
  const [rejectNote, setRejectNote] = useState<string>('');

  const activeTab = controlledTabIndex !== undefined ? controlledTabIndex : internalActiveTab;
  const setActiveTab = (idx: number) => {
    if (controlledTabIndex === undefined) {
      setInternalActiveTab(idx);
    }
    if (onTabChange) {
      onTabChange(idx);
    }
  };

  // Keep active tab in valid range if bidBonds length changes
  useEffect(() => {
    if (bidBonds.length === 0) {
      if (activeTab !== 0) setActiveTab(0);
    } else if (activeTab >= bidBonds.length) {
      setActiveTab(bidBonds.length - 1);
    }
  }, [bidBonds.length, activeTab]);

  const currentBond = bidBonds[activeTab] || null;

  // Add a manual bidder tab
  const handleAddManualBidder = () => {
    if (readOnly) return;
    const newBidder: BidBondItem = {
      bidderId: generateManualBidderId(),
      bidderName: `Bidder ${bidBonds.length + 1}`,
      bidderAddress: '',
      bidBondNumber: '',
      bondType: '',
      bank: '',
      expiryDate: '',
      source: 'manual',
      verification: {
        status: 'pending',
        remark: ''
      }
    };
    const updated = [...bidBonds, newBidder];
    if (onChange) onChange(updated);
    setActiveTab(updated.length - 1);
  };

  // Remove a manual bidder tab
  const handleRemoveManualBidder = (index: number) => {
    if (readOnly) return;
    const target = bidBonds[index];
    if (!target) return;
    if (target.source !== 'manual') return;

    const hasData = target.bidBondNumber || target.bondType || target.bank || target.expiryDate || target.bidderAddress;
    if (hasData) {
      const ok = window.confirm(`Remove manual bidder "${target.bidderName || `Bidder ${index + 1}`}" and its bid bond details?`);
      if (!ok) return;
    }

    const updated = bidBonds.filter((_, i) => i !== index);
    if (onChange) onChange(updated);
    if (activeTab >= updated.length) {
      setActiveTab(Math.max(0, updated.length - 1));
    }
  };

  // Field updates for the active bidder
  const handleFieldChange = (field: keyof BidBondItem, value: any) => {
    if (readOnly || !currentBond) return;
    const updated = bidBonds.map((bond, idx) => {
      if (idx !== activeTab) return bond;
      return {
        ...bond,
        [field]: value
      };
    });
    if (onChange) onChange(updated);
  };

  // Combined bondType + bank update for active bidder
  const handleBondTypeBankChange = (nextBondType: BidBondItem['bondType'], nextBank: string) => {
    if (readOnly || !currentBond) return;
    const updated = bidBonds.map((bond, idx) => {
      if (idx !== activeTab) return bond;
      return {
        ...bond,
        bondType: nextBondType,
        bank: nextBondType === 'piv' || !nextBondType ? '' : nextBank
      };
    });
    if (onChange) onChange(updated);
  };

  // Check tab error state
  const getTabHasError = (index: number) => {
    return Object.keys(errors).some(k => k.startsWith(`bidBonds[${index}]`));
  };

  // Duplicate bid bond number detection within the same tender
  const isDuplicateNumber = (num: string, currentIdx: number) => {
    if (!num || !num.trim()) return false;
    const trimmed = num.trim().toLowerCase();
    return bidBonds.some((b, i) => i !== currentIdx && (b.bidBondNumber || '').trim().toLowerCase() === trimmed);
  };

  // Verification Counts for Clerk 3
  const verifiedCount = bidBonds.filter(b => b.verification?.status === 'verified').length;
  const totalCount = bidBonds.length;

  return (
    <div id="section-bid-bond" className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 md:p-8 space-y-6">
      {/* Header */}
      <div className="border-b border-slate-100 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-amber-50 rounded-lg text-amber-800">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-[16px] font-bold text-slate-900 leading-snug">
                {sectionTitle}
              </h2>
              {isVerificationMode && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-100 text-blue-800 border border-blue-200">
                  Entered by Clerk 1
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500">
              One bid bond per bidder, synced with opening sheet or added manually
            </p>
          </div>
        </div>

        {/* Verification Summary for Clerk 3 or Status */}
        {isVerificationMode && totalCount > 0 && (
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-medium text-slate-600 bg-slate-100 px-3 py-1 rounded-full border border-slate-200">
              <strong className="text-slate-900">{verifiedCount}</strong> of <strong>{totalCount}</strong> bidders verified
            </span>
            {verifiedCount === totalCount ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-green-100 text-green-800 border border-green-300">
                <Check className="w-3.5 h-3.5" /> All Verified
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-300">
                <AlertTriangle className="w-3.5 h-3.5" /> Pending Completion
              </span>
            )}
          </div>
        )}

        {readOnly && !isVerificationMode && (
          <span className="px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider rounded bg-slate-100 text-slate-600 border border-slate-200 self-start sm:self-auto">
            Read-Only
          </span>
        )}
      </div>

      {/* Empty State */}
      {bidBonds.length === 0 ? (
        <div className="p-8 text-center bg-slate-50 border-2 border-dashed border-slate-200 rounded-xl space-y-3">
          <Shield className="w-10 h-10 text-slate-400 mx-auto" />
          <div className="text-sm font-medium text-slate-700">
            {readOnly
              ? 'No bid bond details have been entered by Clerk 1 for this tender.'
              : 'No bidders yet.'}
          </div>
          {!readOnly && (
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Add bidders in Section 2 (Opening Sheet) or use the button below to add a manual bidder tab.
            </p>
          )}
          {!readOnly && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAddManualBidder}
              className="bg-white border-slate-300 text-slate-800 hover:bg-slate-50 inline-flex items-center gap-1.5 mt-2"
              leftIcon={<Plus className="w-4 h-4 text-slate-600" />}
            >
              Add Bidder Tab
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {/* Tabs Row */}
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-2 overflow-x-auto">
            <div className="flex items-center gap-2 flex-nowrap py-1">
              {bidBonds.map((bond, idx) => {
                const isActive = idx === activeTab;
                const hasErr = getTabHasError(idx);
                const isVerified = bond.verification?.status === 'verified';
                const isRejected = bond.verification?.status === 'rejected';

                return (
                  <button
                    key={bond.bidderId || idx}
                    type="button"
                    onClick={() => setActiveTab(idx)}
                    title={bond.bidderName ? `${bond.bidderName} (${bond.source === 'manual' ? 'Manual' : 'Opening Sheet'})` : `Bidder ${idx + 1}`}
                    className={`group relative flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                      isActive
                        ? 'bg-[#8B0A2B] text-white shadow-sm font-bold'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <span>Bidder {idx + 1}</span>
                    {bond.bidderName && (
                      <span className={`text-[11px] font-normal truncate max-w-[120px] ${isActive ? 'text-white/80' : 'text-slate-500'}`}>
                        ({bond.bidderName})
                      </span>
                    )}

                    {/* Verification Indicator */}
                    {isVerified && (
                      <CheckCircle2 className={`w-3.5 h-3.5 ${isActive ? 'text-green-300' : 'text-green-600'}`} />
                    )}
                    {isRejected && (
                      <AlertTriangle className={`w-3.5 h-3.5 ${isActive ? 'text-red-300' : 'text-red-600'}`} />
                    )}

                    {/* Error dot */}
                    {hasErr && (
                      <span className="w-2 h-2 rounded-full bg-red-500 ring-2 ring-white ml-0.5" />
                    )}

                    {/* Manual Remove (x) button on tab */}
                    {!readOnly && bond.source === 'manual' && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemoveManualBidder(idx);
                        }}
                        className={`ml-1 p-0.5 rounded hover:bg-black/20 ${isActive ? 'text-white' : 'text-slate-400 hover:text-slate-600'}`}
                        title="Remove manual bidder"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </button>
                );
              })}
            </div>

            {/* + Add Bidder Button */}
            {!readOnly && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddManualBidder}
                className="shrink-0 text-xs bg-white text-slate-700 hover:bg-slate-50 border-slate-300 flex items-center gap-1 px-3 py-1.5"
                leftIcon={<Plus className="w-3.5 h-3.5 text-[#8B0A2B]" />}
              >
                Add Bidder
              </Button>
            )}
          </div>

          {/* Active Bidder Details Header */}
          {currentBond && (
            <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 p-3 rounded-lg border border-slate-200/80">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-800">
                  Bidder {activeTab + 1}:
                </span>
                <span className="text-xs font-semibold text-slate-900">
                  {currentBond.bidderName || 'Unnamed Bidder'}
                </span>
                {currentBond.source === 'opening-sheet' ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-blue-50 text-blue-700 border border-blue-200">
                    <Info className="w-3 h-3" /> From opening sheet
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200">
                    Manual
                  </span>
                )}
              </div>

              {/* Verification Status Pill for Active Bidder */}
              <div className="flex items-center gap-2">
                {currentBond.verification?.status === 'verified' ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-800 border border-green-300">
                    <ShieldCheck className="w-3.5 h-3.5" /> Verified
                  </span>
                ) : currentBond.verification?.status === 'rejected' ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-800 border border-red-300">
                    <AlertTriangle className="w-3.5 h-3.5" /> Rejected
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-300">
                    Pending Verification
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Active Bidder Form: Two-column layout */}
          {currentBond && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4 items-start pt-1">
              <Input
                label="Bidder Name"
                name={`bidderName_${activeTab}`}
                value={currentBond.bidderName || ''}
                onChange={(e) => handleFieldChange('bidderName', e.target.value)}
                placeholder="e.g. ABC Engineering (Pvt) Ltd"
                disabled={readOnly || currentBond.source === 'opening-sheet'}
                helperText={currentBond.source === 'opening-sheet' ? 'Auto-filled from opening sheet' : undefined}
                error={errors[`bidBonds[${activeTab}].bidderName`]}
              />

              <Input
                label="Bidder Address"
                name={`bidderAddress_${activeTab}`}
                value={currentBond.bidderAddress || ''}
                onChange={(e) => handleFieldChange('bidderAddress', e.target.value)}
                placeholder="e.g. No. 12, Main Street, Colombo 03"
                disabled={readOnly || currentBond.source === 'opening-sheet'}
                helperText={currentBond.source === 'opening-sheet' ? 'Auto-filled from opening sheet' : undefined}
                error={errors[`bidBonds[${activeTab}].bidderAddress`]}
              />

              <div>
                <Input
                  label="Bid Bond Number"
                  name={`bidBondNumber_${activeTab}`}
                  value={currentBond.bidBondNumber || ''}
                  onChange={(e) => handleFieldChange('bidBondNumber', e.target.value)}
                  placeholder="e.g. BB-2026-001"
                  disabled={readOnly}
                  error={
                    errors[`bidBonds[${activeTab}].bidBondNumber`] ||
                    (isDuplicateNumber(currentBond.bidBondNumber, activeTab)
                      ? 'Warning: This Bid Bond Number is already used by another bidder in this tender'
                      : undefined)
                  }
                />
                {isDuplicateNumber(currentBond.bidBondNumber, activeTab) && !errors[`bidBonds[${activeTab}].bidBondNumber`] && (
                  <div className="mt-1 text-xs text-amber-600 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    Duplicate Bid Bond Number in this tender
                  </div>
                )}
              </div>

              {readOnly ? (
                <Input
                  label="Bank / PIV / Cheque"
                  name={`bank_${activeTab}`}
                  value={formatBondTypeDisplay(currentBond.bondType, currentBond.bank) || '—'}
                  disabled
                />
              ) : (
                <BondTypeSelect
                  label="Bank / PIV / Cheque"
                  namePrefix={`bidBond_${activeTab}`}
                  bondType={currentBond.bondType ?? ''}
                  bank={currentBond.bank || ''}
                  onChange={({ bondType: nextType, bank: nextBank }) =>
                    handleBondTypeBankChange(nextType, nextBank)
                  }
                  disabled={readOnly}
                  error={errors[`bidBonds[${activeTab}].bank`] || errors[`bidBonds[${activeTab}].bondType`]}
                />
              )}

              <DatePicker
                label="Bid Bond Expired on"
                name={`expiryDate_${activeTab}`}
                value={currentBond.expiryDate ? String(currentBond.expiryDate).slice(0, 10) : ''}
                onChange={(e) => handleFieldChange('expiryDate', e.target.value)}
                disabled={readOnly}
                error={errors[`bidBonds[${activeTab}].expiryDate`]}
              />

              {readOnly &&
                showLegacyBranch &&
                resolveBondTypeAndBank(currentBond.bondType, currentBond.bank).bondType !== 'piv' &&
                Boolean(currentBond.branch && currentBond.branch.trim()) && (
                <Input
                  label="Branch"
                  name={`branch_${activeTab}`}
                  value={currentBond.branch || ''}
                  disabled
                />
              )}
            </div>
          )}

          {/* Verification Details & Clerk 3 Controls */}
          {currentBond && (
            <div className="pt-2 border-t border-slate-100 space-y-3">
              {/* Existing verification remark */}
              {currentBond.verification?.verifiedBy && (
                <div className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-200">
                  <span className="font-semibold text-slate-700">
                    {currentBond.verification.status === 'verified' ? 'Verified' : 'Rejected'} by:
                  </span>{' '}
                  {currentBond.verification.verifiedBy}
                  {currentBond.verification.verifiedAt && (
                    <span className="ml-2 text-slate-500">
                      on {new Date(currentBond.verification.verifiedAt).toLocaleString()}
                    </span>
                  )}
                  {currentBond.verification.remark && (
                    <div className="mt-1 font-medium text-red-600">
                      Remark: {currentBond.verification.remark}
                    </div>
                  )}
                </div>
              )}

              {/* Clerk 3 Verification Buttons */}
              {isVerificationMode && onVerify && currentBond.bidBondNumber && (
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    className={`border-green-600 text-green-700 hover:bg-green-50 ${
                      currentBond.verification?.status === 'verified' ? 'bg-green-50 font-bold' : ''
                    }`}
                    disabled={isVerifying}
                    onClick={() => onVerify(currentBond.bidderId, 'verified')}
                    leftIcon={<Check className="w-4 h-4 text-green-600" />}
                  >
                    {currentBond.verification?.status === 'verified' ? 'Re-verify as Valid' : 'Verify Bidder Bond'}
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    className={`border-red-600 text-red-700 hover:bg-red-50 ${
                      currentBond.verification?.status === 'rejected' ? 'bg-red-50 font-bold' : ''
                    }`}
                    disabled={isVerifying}
                    onClick={() => {
                      setRejectModalBidder(currentBond);
                      setRejectNote(currentBond.verification?.remark || '');
                    }}
                    leftIcon={<XCircle className="w-4 h-4 text-red-600" />}
                  >
                    {currentBond.verification?.status === 'rejected' ? 'Update Rejection' : 'Reject Bidder Bond'}
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Reject Modal for Clerk 3 */}
      {rejectModalBidder && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center gap-2.5 text-red-700">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h3 className="text-base font-bold text-slate-900">
                Reject Bid Bond ({rejectModalBidder.bidderName || 'Bidder'})
              </h3>
            </div>
            <p className="text-xs text-slate-600">
              Please provide a specific reason explaining why this bidder&apos;s Bid Bond is rejected. Clerk 1 will be notified.
            </p>
            <div>
              <textarea
                className="w-full text-xs p-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500"
                rows={4}
                placeholder="e.g. Expiry date falls before minimum 90-day validity, or bank guarantee reference number invalid."
                value={rejectNote}
                onChange={(e) => setRejectNote(e.target.value)}
              />
            </div>
            <div className="flex items-center justify-end gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setRejectModalBidder(null);
                  setRejectNote('');
                }}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                className="bg-red-600 hover:bg-red-700 text-white"
                disabled={!rejectNote.trim() || isVerifying}
                onClick={async () => {
                  if (onVerify) {
                    await onVerify(rejectModalBidder.bidderId, 'rejected', rejectNote);
                  }
                  setRejectModalBidder(null);
                  setRejectNote('');
                }}
              >
                Confirm Rejection
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
