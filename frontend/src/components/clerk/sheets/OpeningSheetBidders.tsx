import React, { useRef, useState } from 'react';
import {
  Plus,
  Trash2,
  Building,
  Car,
  Shield,
  Sparkles,
  Package,
  Zap,
  Layers,
  Upload,
  Download,
  FileSpreadsheet,
  AlertCircle
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { SheetBidder, createEmptyBidder } from '../../../types/openingSheetEmbedded';
import { Input } from '../../ui/Input';

export interface SheetBiddersProps {
  sheetType: string;
  bidders: SheetBidder[];
  onBiddersChange: (bidders: SheetBidder[]) => void;
  disabled?: boolean;
  onExport?: (format: 'pdf' | 'docx' | 'xlsx') => void;
  isExporting?: boolean;
  templateStatus?: 'available' | 'placeholder';
}

interface ColumnDef {
  key: keyof SheetBidder | 'name' | 'address';
  header: string;
  sample: string;
  required?: boolean;
}

export function OpeningSheetBidders({
  sheetType,
  bidders,
  onBiddersChange,
  disabled = false,
  onExport,
  isExporting = false,
  templateStatus = 'available'
}: SheetBiddersProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const getSheetColumns = (type: string): ColumnDef[] => {
    const base: ColumnDef[] = [
      { key: 'name', header: 'Bidder Name', sample: 'Apex Lanka (Pvt) Ltd', required: true },
      { key: 'address', header: 'Bidder Address', sample: 'No. 120, Galle Road, Colombo 03', required: false }
    ];

    switch (type) {
      case 'building_rental':
        return [
          ...base,
          { key: 'monthlyRental', header: 'Monthly Rental (Rs.)', sample: '150,000.00' },
          { key: 'sqft', header: 'Floor Area (sq. ft.)', sample: '2,500' },
          { key: 'remarks', header: 'Remarks', sample: 'Advance 6 months' }
        ];
      case 'vehicle_hiring':
        return [
          ...base,
          { key: 'vehicleDetails', header: 'Vehicle Details', sample: 'WP CAB-1234 Toyota Hilux' },
          { key: 'priceExclVat', header: 'Price Excl. VAT (Rs.)', sample: '120,000.00' },
          { key: 'priceInclVat', header: 'Price Incl. VAT (Rs.)', sample: '138,000.00' },
          { key: 'duplicateReceived', header: 'Duplicate Received', sample: 'Yes' }
        ];
      case 'security_services':
        return [
          ...base,
          { key: 'ratesShiftWithoutFirearms', header: 'Rate per Shift (Rs.)', sample: '3,500.00' },
          { key: 'totalShiftAmount366Days', header: 'Total Shift Amount (Rs.)', sample: '5,124,000.00' },
          { key: 'remarks', header: 'Remarks', sample: 'Certified guards' }
        ];
      case 'janitorial_services':
        return [
          ...base,
          { key: 'janitorRatePerDay', header: 'Janitor Rate per Day (Rs.)', sample: '2,200.00' },
          { key: 'supervisorRatePerDay', header: 'Supervisor Rate per Day (Rs.)', sample: '2,800.00' },
          { key: 'totalPricePerYear', header: 'Total Price per Year (Rs.)', sample: '3,840,000.00' }
        ];
      case 'materials_supply':
      case 'poles_supply':
        return [
          ...base,
          { key: 'unitPriceFigures', header: 'Unit Price Figures (Rs.)', sample: '45,000.00' },
          { key: 'totalWithVat', header: 'Total with VAT (Rs.)', sample: '15,525,000.00' },
          { key: 'remarks', header: 'Remarks', sample: 'CEB standard compliance' }
        ];
      case 'lot_wise_bids':
        return [
          ...base,
          { key: 'priceExclVat', header: 'Price Excl. VAT (Rs.)', sample: '850,000.00' },
          { key: 'priceInclVat', header: 'Price Incl. VAT (Rs.)', sample: '1,003,000.00' },
          { key: 'remarks', header: 'Remarks', sample: 'Lot 1 Scrap Items' }
        ];
      default:
        return base;
    }
  };

  const getSheetTitle = (type: string) => {
    switch (type) {
      case 'building_rental': return 'Building Rental Bidders';
      case 'vehicle_hiring': return 'Vehicle Hiring Bidders';
      case 'security_services': return 'Security Services Bidders';
      case 'janitorial_services': return 'Janitorial Services Bidders';
      case 'materials_supply': return 'Materials Supply Bidders';
      case 'poles_supply': return 'Poles Supply Bidders';
      case 'lot_wise_bids': return 'Unserviceable Items Bidders';
      default: return 'Bidders List';
    }
  };

  const columns = getSheetColumns(sheetType);

  const handleAddBidder = () => {
    if (disabled) return;
    const newBidder = createEmptyBidder(sheetType, bidders.length);
    onBiddersChange([...bidders, newBidder]);
  };

  const handleRemoveBidder = (index: number) => {
    if (disabled) return;
    const updated = bidders.filter((_, idx) => idx !== index);
    onBiddersChange(updated);
  };

  const handleFieldChange = (index: number, field: keyof SheetBidder, value: any) => {
    if (disabled) return;
    const updated = [...bidders];
    updated[index] = {
      ...updated[index],
      [field]: value
    };
    onBiddersChange(updated);
  };

  const handleDownloadTemplate = () => {
    const headers = columns.map(c => c.header);
    const sampleRow = columns.map(c => c.sample);
    const ws = XLSX.utils.aoa_to_sheet([headers, sampleRow]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Template');
    XLSX.writeFile(wb, `Opening_Sheet_Template_${sheetType}.xlsx`);
  };

  const handleExportXlsx = () => {
    const headers = columns.map(c => c.header);
    const rows = bidders.map(b => columns.map(c => (b as any)[c.key] || ''));
    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Bidders');
    XLSX.writeFile(wb, `Opening_Sheet_${sheetType}_bidders.xlsx`);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImportError(null);
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const data = XLSX.utils.sheet_to_json<any[]>(ws, { header: 1 });

        if (!data || data.length < 2) {
          throw new Error('File does not contain valid bidder rows');
        }

        const headers = data[0] as string[];
        const rows = data.slice(1);

        const imported: SheetBidder[] = rows
          .filter(r => r && r.length > 0 && r.some((c: any) => c !== undefined && c !== null && String(c).trim() !== ''))
          .map((row, idx) => {
            const b = createEmptyBidder(sheetType, bidders.length + idx);
            columns.forEach(col => {
              const colIdx = headers.findIndex(h =>
                h && h.toString().toLowerCase().trim() === col.header.toLowerCase().trim()
              );
              if (colIdx !== -1 && row[colIdx] !== undefined) {
                (b as any)[col.key] = String(row[colIdx]).trim();
              }
            });
            return b;
          });

        if (imported.length === 0) {
          throw new Error('No valid bidder records found in uploaded sheet');
        }

        onBiddersChange([...bidders, ...imported]);
        if (fileInputRef.current) fileInputRef.current.value = '';
      } catch (err: any) {
        setImportError(err.message || 'Failed to parse Excel file');
      }
    };
    reader.readAsBinaryString(file);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div>
          <h3 className="text-sm font-bold text-slate-800">
            {getSheetTitle(sheetType)} ({bidders.length})
          </h3>
          <p className="text-xs text-slate-500">
            Enter bidder names, addresses, and bid specifics for the opening schedule
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileUpload}
            accept=".xlsx, .xls"
            className="hidden"
          />

          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg shadow-xs"
            title="Download Excel import template"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>Template</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={disabled}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg shadow-xs disabled:opacity-50"
            title="Import bidders from Excel spreadsheet"
          >
            <Upload className="w-3.5 h-3.5 text-slate-500" />
            <span>Import Sheet</span>
          </button>

          <button
            type="button"
            onClick={handleExportXlsx}
            disabled={bidders.length === 0}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg shadow-xs disabled:opacity-50"
            title="Export bidders list as Excel (.xlsx)"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
            <span>Export</span>
          </button>

          <button
            type="button"
            onClick={handleAddBidder}
            disabled={disabled}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-[#8B0A2B] hover:bg-[#6B0720] rounded-lg shadow-sm disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Bidder</span>
          </button>
        </div>
      </div>

      {importError && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
          <span>{importError}</span>
        </div>
      )}

      {bidders.length === 0 ? (
        <div
          onClick={disabled ? undefined : handleAddBidder}
          className={`p-8 text-center bg-slate-50 border-2 border-dashed border-slate-200 rounded-xl space-y-2 ${
            disabled ? 'opacity-60 cursor-not-allowed' : 'hover:border-[#8B0A2B]/40 hover:bg-[#FFF6E5]/20 cursor-pointer transition'
          }`}
        >
          <div className="text-sm font-semibold text-slate-700">
            No bidders added to this opening sheet yet.
          </div>
          <p className="text-xs text-slate-500">
            Click here to add the first bidder, or import from an Excel spreadsheet.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto border border-slate-200 rounded-xl bg-white shadow-xs">
          <table className="w-full text-xs text-left border-collapse min-w-[700px]">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold uppercase tracking-wider text-[11px]">
              <tr>
                <th className="p-3 w-10 text-center">#</th>
                {columns.map(col => (
                  <th key={col.key} className="p-3">
                    {col.header} {col.required && <span className="text-red-500">*</span>}
                  </th>
                ))}
                {!disabled && <th className="p-3 w-12 text-center">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bidders.map((bidder, idx) => (
                <tr key={bidder.bidderId || idx} className="hover:bg-slate-50/70 transition">
                  <td className="p-3 text-center font-bold text-slate-400">{idx + 1}</td>
                  {columns.map(col => (
                    <td key={col.key} className="p-2.5">
                      <input
                        type="text"
                        value={(bidder as any)[col.key] || ''}
                        onChange={(e) => handleFieldChange(idx, col.key as any, e.target.value)}
                        disabled={disabled}
                        placeholder={col.sample}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#8B0A2B] focus:border-[#8B0A2B]"
                      />
                    </td>
                  ))}
                  {!disabled && (
                    <td className="p-2.5 text-center">
                      <button
                        type="button"
                        onClick={() => handleRemoveBidder(idx)}
                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition"
                        title="Delete bidder row"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
