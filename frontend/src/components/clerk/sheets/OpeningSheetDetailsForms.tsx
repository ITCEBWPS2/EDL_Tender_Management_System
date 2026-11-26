import React from 'react';
import { Plus, Trash2, RefreshCw } from 'lucide-react';
import { Input } from '../../ui/Input';
import { Textarea } from '../../ui/Textarea';

export interface OpeningSheetDetailsData {
  sheetType?: string;
  openingTime?: string;
  sheetDescription?: string;
  bidSecurityAmount?: string;
  footerText?: string;
  companyHeading?: string;
  totalRowLabel?: string;
  descriptionRowA?: string;
  descriptionRowB?: string;
  items?: Array<{ description: string; qty: string; unit: string }>;
  locationRows?: Array<{ name: string; janitors: string; supervisors: string; daysPerMonth: string }>;
  lotCount?: number;
  tableColumns?: string[];
  [key: string]: any;
}

export interface SheetDetailsFormProps {
  data: OpeningSheetDetailsData;
  onChange: (updated: OpeningSheetDetailsData) => void;
  disabled?: boolean;
}

// 1. Building Rental Details
export function BuildingRentalDetailsForm({ data, onChange, disabled = false }: SheetDetailsFormProps) {
  const tableColumns = data.tableColumns || ['Name & Address of the Bidder', 'Monthly Rental', 'No. of saft.', 'Remarks'];

  const handleColumnChange = (index: number, val: string) => {
    const updated = [...tableColumns];
    updated[index] = val;
    onChange({ ...data, tableColumns: updated });
  };

  const handleAddColumn = () => {
    if (tableColumns.length >= 6) return;
    onChange({ ...data, tableColumns: [...tableColumns, `Column ${tableColumns.length + 1}`] });
  };

  const handleRemoveColumn = (index: number) => {
    if (tableColumns.length <= 2) return;
    onChange({ ...data, tableColumns: tableColumns.filter((_, i) => i !== index) });
  };

  return (
    <div className="space-y-4 pt-1">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Input
          label="Opening Time"
          name="openingTime"
          value={data.openingTime || '10.00 A.M.'}
          onChange={(e) => onChange({ ...data, openingTime: e.target.value })}
          placeholder="10.00 A.M."
          disabled={disabled}
        />
      </div>

      <div className="space-y-2 pt-2 border-t border-slate-100">
        <div className="flex items-center justify-between">
          <div>
            <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              Table Columns ({tableColumns.length})
            </label>
            <p className="text-[11px] text-slate-500">Custom column headers for the opening sheet table</p>
          </div>
          {!disabled && (
            <button
              type="button"
              onClick={handleAddColumn}
              disabled={tableColumns.length >= 6}
              className="inline-flex items-center gap-1 text-xs text-[#8B0A2B] hover:text-[#6B0720] font-semibold disabled:opacity-40"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Column
            </button>
          )}
        </div>

        <div className="space-y-2">
          {tableColumns.map((col, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <span className="w-5 text-center text-xs font-semibold text-slate-400">{idx + 1}</span>
              <input
                type="text"
                value={col}
                onChange={(e) => handleColumnChange(idx, e.target.value)}
                disabled={disabled}
                placeholder="Column header title"
                className="flex-1 px-3 py-1.5 border border-slate-300 rounded text-xs focus:ring-1 focus:ring-[#8B0A2B]"
              />
              {!disabled && (
                <button
                  type="button"
                  onClick={() => handleRemoveColumn(idx)}
                  disabled={tableColumns.length <= 2}
                  className="p-1.5 text-slate-400 hover:text-red-500 disabled:opacity-30"
                  title="Remove column"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// 2. Vehicle Hiring Details
export function VehicleHiringDetailsForm({ data, onChange, disabled = false }: SheetDetailsFormProps) {
  return (
    <div className="space-y-4 pt-1">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Input
          label="Opening Time"
          name="openingTime"
          value={data.openingTime || '10.00 A.M.'}
          onChange={(e) => onChange({ ...data, openingTime: e.target.value })}
          placeholder="10.00 A.M."
          disabled={disabled}
        />
        <Input
          label="Bid Security Amount"
          name="bidSecurityAmount"
          value={data.bidSecurityAmount !== undefined ? data.bidSecurityAmount : '5,000/-'}
          onChange={(e) => onChange({ ...data, bidSecurityAmount: e.target.value })}
          placeholder="5,000/-"
          helperText="Header columns #11-13"
          disabled={disabled}
        />
        <Input
          label="Unit Footer Text"
          name="footerText"
          value={data.footerText !== undefined ? data.footerText : 'WPSII'}
          onChange={(e) => onChange({ ...data, footerText: e.target.value })}
          placeholder="WPSII"
          helperText="Bottom right footer"
          disabled={disabled}
        />
      </div>
    </div>
  );
}

// 3. Security Services Details
export function SecurityServicesDetailsForm({ data, onChange, disabled = false }: SheetDetailsFormProps) {
  return (
    <div className="space-y-4 pt-1">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Input
          label="Opening Time"
          name="openingTime"
          value={data.openingTime || '10.00 A.M.'}
          onChange={(e) => onChange({ ...data, openingTime: e.target.value })}
          placeholder="10.00 A.M."
          disabled={disabled}
        />
        <Input
          label="Bid Security Amount"
          name="bidSecurityAmount"
          value={data.bidSecurityAmount !== undefined ? data.bidSecurityAmount : 'RS.70,000.00'}
          onChange={(e) => onChange({ ...data, bidSecurityAmount: e.target.value })}
          placeholder="RS.70,000.00"
          helperText="Columns 14–16 header"
          disabled={disabled}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Input
          label="Row A Description"
          name="descriptionRowA"
          value={data.descriptionRowA !== undefined ? data.descriptionRowA : 'Per Person per 12 hr. shift Without firearms'}
          onChange={(e) => onChange({ ...data, descriptionRowA: e.target.value })}
          disabled={disabled}
        />
        <Input
          label="Row B Description"
          name="descriptionRowB"
          value={data.descriptionRowB !== undefined ? data.descriptionRowB : 'Total amount for 366 days & 4 Units(Excluding Taxes)'}
          onChange={(e) => onChange({ ...data, descriptionRowB: e.target.value })}
          disabled={disabled}
        />
      </div>
    </div>
  );
}

// 4. Janitorial Services Details
export function JanitorialServicesDetailsForm({ data, onChange, disabled = false }: SheetDetailsFormProps) {
  const defaultLocs = [
    { name: 'Office of Area Engineer', janitors: '02', supervisors: '-', daysPerMonth: '26' },
    { name: 'Area Maintenance Unit', janitors: '01', supervisors: '', daysPerMonth: '26' },
    { name: 'Avissawell CSC', janitors: '01', supervisors: '', daysPerMonth: '26' },
    { name: 'Hanwella CSC', janitors: '01', supervisors: '', daysPerMonth: '26' },
    { name: 'Padukka CSC', janitors: '01', supervisors: '', daysPerMonth: '26' },
    { name: 'Avissawella Area', janitors: '-', supervisors: '01', daysPerMonth: '26' }
  ];
  const locations = data.locationRows && data.locationRows.length > 0 ? data.locationRows : defaultLocs;

  const handleLocationChange = (idx: number, field: string, val: string) => {
    const updated = [...locations];
    updated[idx] = { ...updated[idx], [field]: val };
    onChange({ ...data, locationRows: updated });
  };

  const handleAddLocation = () => {
    if (locations.length >= 10) return;
    const updated = [...locations, { name: 'New Location', janitors: '01', supervisors: '', daysPerMonth: '26' }];
    onChange({ ...data, locationRows: updated });
  };

  const handleRemoveLocation = (idx: number) => {
    if (locations.length <= 1) return;
    const updated = locations.filter((_, i) => i !== idx);
    onChange({ ...data, locationRows: updated });
  };

  return (
    <div className="space-y-4 pt-1">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Input
          label="Opening Time"
          name="openingTime"
          value={data.openingTime || '10.00 A.M.'}
          onChange={(e) => onChange({ ...data, openingTime: e.target.value })}
          placeholder="10.00 A.M."
          disabled={disabled}
        />
        <Input
          label="Sheet Heading Text"
          name="companyHeading"
          value={data.companyHeading !== undefined ? data.companyHeading : 'Electricity Distribution Lanka (Private) Limied'}
          onChange={(e) => onChange({ ...data, companyHeading: e.target.value })}
          placeholder="Electricity Distribution Lanka (Private) Limied"
          disabled={disabled}
        />
        <Input
          label="Bid Security Amount"
          name="bidSecurityAmount"
          value={data.bidSecurityAmount !== undefined ? data.bidSecurityAmount : 'Rs.50,000.00'}
          onChange={(e) => onChange({ ...data, bidSecurityAmount: e.target.value })}
          placeholder="Rs.50,000.00"
          disabled={disabled}
        />
      </div>

      <Textarea
        label="Total Row Label"
        name="totalRowLabel"
        rows={2}
        value={data.totalRowLabel !== undefined ? data.totalRowLabel : 'Total price for janitorial service per year including cost of materials, janitors and Supervisors (including VAT)'}
        onChange={(e) => onChange({ ...data, totalRowLabel: e.target.value })}
        disabled={disabled}
      />

      {/* Locations Editor */}
      <div className="space-y-2 pt-2 border-t border-slate-100">
        <div className="flex items-center justify-between">
          <div>
            <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              Work Location Rows ({locations.length})
            </label>
            <p className="text-[11px] text-slate-500">Rows in each bidder block</p>
          </div>
          {!disabled && (
            <button
              type="button"
              onClick={handleAddLocation}
              disabled={locations.length >= 10}
              className="inline-flex items-center gap-1 text-xs text-[#8B0A2B] hover:text-[#6B0720] font-semibold disabled:opacity-40"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Location
            </button>
          )}
        </div>

        <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
          {locations.map((loc, lIdx) => (
            <div key={lIdx} className="flex items-center gap-1.5 bg-slate-50 p-2 rounded border border-slate-200 text-xs">
              <span className="w-4 text-center font-bold text-slate-400">{lIdx + 1}</span>
              <input
                type="text"
                value={loc.name}
                onChange={(e) => handleLocationChange(lIdx, 'name', e.target.value)}
                placeholder="Location name"
                disabled={disabled}
                className="flex-1 px-2 py-1 bg-white border border-slate-300 rounded text-xs"
              />
              <input
                type="text"
                value={loc.janitors}
                onChange={(e) => handleLocationChange(lIdx, 'janitors', e.target.value)}
                placeholder="Janitors"
                disabled={disabled}
                className="w-16 px-1.5 py-1 bg-white border border-slate-300 rounded text-center text-xs"
                title="Janitors count"
              />
              <input
                type="text"
                value={loc.supervisors}
                onChange={(e) => handleLocationChange(lIdx, 'supervisors', e.target.value)}
                placeholder="Sup."
                disabled={disabled}
                className="w-16 px-1.5 py-1 bg-white border border-slate-300 rounded text-center text-xs"
                title="Supervisors count"
              />
              <input
                type="text"
                value={loc.daysPerMonth}
                onChange={(e) => handleLocationChange(lIdx, 'daysPerMonth', e.target.value)}
                placeholder="Days"
                disabled={disabled}
                className="w-16 px-1.5 py-1 bg-white border border-slate-300 rounded text-center text-xs"
                title="Days per month"
              />
              {!disabled && (
                <button
                  type="button"
                  onClick={() => handleRemoveLocation(lIdx)}
                  disabled={locations.length <= 1}
                  className="p-1 text-slate-400 hover:text-red-500 disabled:opacity-30"
                  title="Remove location"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// 5. Material Supply Details
export function MaterialSupplyDetailsForm({ data, onChange, disabled = false }: SheetDetailsFormProps) {
  const defaultItems = [
    { description: 'Wearable Medium Voltage Detectors', qty: '15', unit: 'Nos' }
  ];
  const items = data.items && data.items.length > 0 ? data.items : defaultItems;

  const handleItemChange = (idx: number, field: string, val: string) => {
    const updated = [...items];
    updated[idx] = { ...updated[idx], [field]: val };
    onChange({ ...data, items: updated });
  };

  const handleAddItem = () => {
    if (items.length >= 8) return;
    const updated = [...items, { description: 'New Material Item', qty: '1', unit: 'Nos' }];
    onChange({ ...data, items: updated });
  };

  const handleRemoveItem = (idx: number) => {
    if (items.length <= 1) return;
    const updated = items.filter((_, i) => i !== idx);
    onChange({ ...data, items: updated });
  };

  return (
    <div className="space-y-4 pt-1">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Input
          label="Opening Time"
          name="openingTime"
          value={data.openingTime || '10.00 A.M.'}
          onChange={(e) => onChange({ ...data, openingTime: e.target.value })}
          placeholder="10.00 A.M."
          disabled={disabled}
        />
        <Input
          label="Bid Security Amount"
          name="bidSecurityAmount"
          value={data.bidSecurityAmount !== undefined ? data.bidSecurityAmount : '20,000/-'}
          onChange={(e) => onChange({ ...data, bidSecurityAmount: e.target.value })}
          placeholder="20,000/-"
          disabled={disabled}
        />
        <Input
          label="Unit Footer Text"
          name="footerText"
          value={data.footerText !== undefined ? data.footerText : 'WPSII'}
          onChange={(e) => onChange({ ...data, footerText: e.target.value })}
          placeholder="WPSII"
          disabled={disabled}
        />
      </div>

      <Textarea
        label="Description of the Tender (Header)"
        name="sheetDescription"
        rows={2}
        value={data.sheetDescription !== undefined ? data.sheetDescription : ''}
        onChange={(e) => onChange({ ...data, sheetDescription: e.target.value })}
        placeholder="OPENING SCHEDULE FOR SUPPLY & DELIVERY 15 Nos WEARABLE MEDIUM VOLTAGE DETECTORS TO WPS II"
        disabled={disabled}
      />

      {/* Items List */}
      <div className="space-y-2 pt-2 border-t border-slate-100">
        <div className="flex items-center justify-between">
          <div>
            <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              Material Items ({items.length})
            </label>
            <p className="text-[11px] text-slate-500">Items list for schedule table</p>
          </div>
          {!disabled && (
            <button
              type="button"
              onClick={handleAddItem}
              disabled={items.length >= 8}
              className="inline-flex items-center gap-1 text-xs text-[#8B0A2B] hover:text-[#6B0720] font-semibold disabled:opacity-40"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Item
            </button>
          )}
        </div>

        <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
          {items.map((it, iIdx) => (
            <div key={iIdx} className="flex items-center gap-1.5 bg-slate-50 p-2 rounded border border-slate-200 text-xs">
              <span className="w-4 text-center font-bold text-slate-400">{iIdx + 1}</span>
              <input
                type="text"
                value={it.description}
                onChange={(e) => handleItemChange(iIdx, 'description', e.target.value)}
                placeholder="Item Description"
                disabled={disabled}
                className="flex-1 px-2 py-1 bg-white border border-slate-300 rounded text-xs"
              />
              <input
                type="text"
                value={it.qty}
                onChange={(e) => handleItemChange(iIdx, 'qty', e.target.value)}
                placeholder="Qty"
                disabled={disabled}
                className="w-16 px-1.5 py-1 bg-white border border-slate-300 rounded text-center text-xs"
                title="Quantity"
              />
              <input
                type="text"
                value={it.unit}
                onChange={(e) => handleItemChange(iIdx, 'unit', e.target.value)}
                placeholder="Unit"
                disabled={disabled}
                className="w-16 px-1.5 py-1 bg-white border border-slate-300 rounded text-center text-xs"
                title="Unit"
              />
              {!disabled && (
                <button
                  type="button"
                  onClick={() => handleRemoveItem(iIdx)}
                  disabled={items.length <= 1}
                  className="p-1 text-slate-400 hover:text-red-500 disabled:opacity-30"
                  title="Remove item"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// 6. Poles Supply Details
export function PolesSupplyDetailsForm({ data, onChange, disabled = false }: SheetDetailsFormProps) {
  return (
    <div className="space-y-4 pt-1">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Input
          label="Opening Time"
          name="openingTime"
          value={data.openingTime || '10.00 A.M.'}
          onChange={(e) => onChange({ ...data, openingTime: e.target.value })}
          placeholder="10.00 A.M."
          disabled={disabled}
        />
        <Input
          label="Bid Security Amount"
          name="bidSecurityAmount"
          value={data.bidSecurityAmount !== undefined ? data.bidSecurityAmount : 'Rs.815,000.00'}
          onChange={(e) => onChange({ ...data, bidSecurityAmount: e.target.value })}
          placeholder="Rs.815,000.00"
          disabled={disabled}
        />
        <Input
          label="Unit Footer Text"
          name="footerText"
          value={data.footerText !== undefined ? data.footerText : 'WPSII'}
          onChange={(e) => onChange({ ...data, footerText: e.target.value })}
          placeholder="WPSII"
          disabled={disabled}
        />
      </div>

      <Textarea
        label="Description of the Tender (Header)"
        name="sheetDescription"
        rows={2}
        value={data.sheetDescription !== undefined ? data.sheetDescription : ''}
        onChange={(e) => onChange({ ...data, sheetDescription: e.target.value })}
        placeholder="Opening Schedule for Supply & Delivery of 300 Nos Poles-Concrete Pre-Stressed 11.0m/850kg to Western Province South II"
        disabled={disabled}
      />
    </div>
  );
}

// 7. Unserviceable Items (Lot-wise Bids) Details
export function UnserviceableItemsDetailsForm({ data, onChange, disabled = false }: SheetDetailsFormProps) {
  return (
    <div className="space-y-4 pt-1">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Input
          label="Opening Time"
          name="openingTime"
          value={data.openingTime || '10.00 A.M.'}
          onChange={(e) => onChange({ ...data, openingTime: e.target.value })}
          placeholder="10.00 A.M."
          disabled={disabled}
        />
        <Input
          label="Bid Security (Optional)"
          name="bidSecurityAmount"
          value={data.bidSecurityAmount !== undefined ? data.bidSecurityAmount : ''}
          onChange={(e) => onChange({ ...data, bidSecurityAmount: e.target.value })}
          placeholder="e.g. Rs. 50,000/-"
          disabled={disabled}
        />
        <Input
          label="Unit Footer Text"
          name="footerText"
          value={data.footerText !== undefined ? data.footerText : 'WPSII'}
          onChange={(e) => onChange({ ...data, footerText: e.target.value })}
          placeholder="WPSII"
          disabled={disabled}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
        <Textarea
          label="Description of the Tender (Header)"
          name="sheetDescription"
          rows={2}
          value={data.sheetDescription !== undefined ? data.sheetDescription : ''}
          onChange={(e) => onChange({ ...data, sheetDescription: e.target.value })}
          placeholder="Opening Schedule for unserviceable items in WPS II"
          disabled={disabled}
        />

        <div className="space-y-1">
          <label className="text-xs font-semibold text-slate-700">
            Number of Lots per Bidder ({data.lotCount || 6})
          </label>
          <div className="flex items-center gap-3">
            <input
              type="range"
              min={1}
              max={20}
              value={data.lotCount || 6}
              disabled={disabled}
              onChange={(e) => onChange({ ...data, lotCount: parseInt(e.target.value, 10) || 6 })}
              className="flex-1 accent-[#8B0A2B]"
            />
            <input
              type="number"
              min={1}
              max={20}
              value={data.lotCount || 6}
              disabled={disabled}
              onChange={(e) => onChange({ ...data, lotCount: Math.max(1, Math.min(20, parseInt(e.target.value, 10) || 6)) })}
              className="w-16 px-2 py-1 text-center border border-slate-300 rounded text-xs font-bold"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

// Registry map for all 7 opening sheet non-bidder details forms
export const OPENING_SHEET_FORMS: Record<string, React.ComponentType<SheetDetailsFormProps>> = {
  building_rental: BuildingRentalDetailsForm,
  vehicle_hiring: VehicleHiringDetailsForm,
  security_services: SecurityServicesDetailsForm,
  janitorial_services: JanitorialServicesDetailsForm,
  materials_supply: MaterialSupplyDetailsForm,
  poles_supply: PolesSupplyDetailsForm,
  lot_wise_bids: UnserviceableItemsDetailsForm
};
