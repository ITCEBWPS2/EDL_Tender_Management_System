import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Plus, Trash2, ArrowUp, ArrowDown, Eye, EyeOff, RotateCcw } from 'lucide-react';
import {
  SecuritySheetConfig,
  SecurityColumnConfig,
  createDefaultSecuritySheetConfig
} from '../../config/securitySheetConfig';
import { useFieldHighlight } from '../../context/FieldHighlightContext';
import { MoneyInput } from '../ui/MoneyInput';

interface SecurityTableDesignerProps {
  config: SecuritySheetConfig;
  onChange: (next: SecuritySheetConfig) => void;
}

export const SecurityTableDesigner: React.FC<SecurityTableDesignerProps> = ({ config, onChange }) => {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'columns' | 'rows'>('columns');
  const { focusField, blurField, triggerFlash } = useFieldHighlight();

  const rawBidSec = config.labels.bidSecurityAmount || '';
  const cleanedBidSec = rawBidSec.replace(/rs\.?/gi, '').replace(/\/-/g, '').replace(/,/g, '').trim();
  const isBidSecInvalid = cleanedBidSec !== '' && Number.isNaN(Number(cleanedBidSec));

  const moveCol = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= config.columns.length) return;
    const nextCols = [...config.columns];
    [nextCols[idx], nextCols[target]] = [nextCols[target], nextCols[idx]];
    onChange({ ...config, columns: nextCols });
  };

  const addColumn = () => {
    const newCol: SecurityColumnConfig = {
      id: `col_${Date.now()}`,
      header: 'New Column',
      widthPct: 5,
      align: 'center',
      fontSize: 8,
      type: 'text',
      hidden: false,
      mergeAcrossBlock: true
    };
    onChange({ ...config, columns: [...config.columns, newCol] });
  };

  const addRowTemplate = () => {
    onChange({
      ...config,
      rowTemplates: [
        ...config.rowTemplates,
        { id: `r_${Date.now()}`, description: 'New Row', layout: 'separate' }
      ]
    });
  };

  return (
    <div className="border border-slate-200 rounded-xl bg-white overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full px-4 py-3 bg-slate-50 flex items-center justify-between text-xs font-bold text-slate-800 hover:bg-slate-100"
      >
        <span>Table Designer (Rows &amp; Column)</span>
        {open ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
      </button>

      {open && (
        <div className="p-3 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
            <div className="flex gap-1.5">
              {(['columns', 'rows'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={`px-2.5 py-1 rounded text-[11px] font-semibold ${
                    tab === t ? 'bg-[#8B0A2B] text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {t === 'columns' ? 'Columns' : 'Rows / Bidder'}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => onChange(createDefaultSecuritySheetConfig())}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 text-[11px] text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw className="w-3 h-3" />
              Reset to Excel Default
            </button>
          </div>

          {tab === 'columns' && (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              <div className="p-2 border border-slate-200 rounded-lg bg-slate-50 space-y-1">
                <label className="block text-[11px] font-semibold text-slate-700">
                  Bid Security Amount
                </label>
                <div className="flex items-center">
                  <span className="px-2 py-1 text-[11px] font-bold bg-slate-200 text-slate-700 border border-r-0 border-slate-300 rounded-l">
                    RS.
                  </span>
                  <MoneyInput
                    value={config.labels.bidSecurityAmount}
                    onFocus={() => focusField('bidSecurity')}
                    onBlur={blurField}
                    onChange={(val) => {
                      onChange({
                        ...config,
                        labels: { ...config.labels, bidSecurityAmount: val }
                      });
                      triggerFlash('bidSecurity');
                    }}
                    placeholder="60,000.00"
                    className="flex-1 border border-slate-300 rounded-r px-2 py-1 text-[11px] bg-white focus:outline-none focus:ring-1 focus:ring-[#8B0A2B]"
                  />
                </div>
                <p className="text-[10px] text-slate-500">
                  Shown in the group header: VALUE OF THE BID SECURITY RS.xx
                </p>
                {isBidSecInvalid && (
                  <p className="text-[10px] text-red-600 font-medium">
                    Please enter a valid numeric amount (e.g. 60,000.00 or 5,000/-).
                  </p>
                )}
              </div>
              {config.columns.map((col, idx) => (
                <div key={col.id} className="flex items-center gap-1.5 p-1.5 border border-slate-200 rounded bg-slate-50/60">
                  <input
                    type="text"
                    value={col.header}
                    onChange={(e) => {
                      const nextCols = config.columns.map((c, i) => (i === idx ? { ...c, header: e.target.value } : c));
                      onChange({ ...config, columns: nextCols });
                    }}
                    className="flex-1 border border-slate-300 rounded px-1.5 py-1 text-[11px] bg-white"
                  />
                  <input
                    type="number"
                    value={col.widthPct}
                    min={2}
                    max={40}
                    step={0.5}
                    onChange={(e) => {
                      const nextCols = config.columns.map((c, i) =>
                        i === idx ? { ...c, widthPct: Number(e.target.value) || 5 } : c
                      );
                      onChange({ ...config, columns: nextCols });
                    }}
                    className="w-12 border border-slate-300 rounded px-1 py-1 text-[11px] text-center bg-white"
                    title="Width %"
                  />
                  <label className="flex items-center gap-1 text-[10px] text-slate-600 px-1" title="Merge vertically per bidder block">
                    <input
                      type="checkbox"
                      checked={Boolean(col.mergeAcrossBlock)}
                      onChange={(e) => {
                        const nextCols = config.columns.map((c, i) =>
                          i === idx ? { ...c, mergeAcrossBlock: e.target.checked } : c
                        );
                        onChange({ ...config, columns: nextCols });
                      }}
                    />
                    Merge
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const nextCols = config.columns.map((c, i) => (i === idx ? { ...c, hidden: !c.hidden } : c));
                      onChange({ ...config, columns: nextCols });
                    }}
                    className="p-1 rounded border border-slate-300 bg-white"
                    title={col.hidden ? 'Show column' : 'Hide column'}
                  >
                    {col.hidden ? <EyeOff className="w-3.5 h-3.5 text-slate-400" /> : <Eye className="w-3.5 h-3.5 text-emerald-600" />}
                  </button>
                  <button type="button" onClick={() => moveCol(idx, -1)} className="p-1 rounded border border-slate-300 bg-white">
                    <ArrowUp className="w-3 h-3" />
                  </button>
                  <button type="button" onClick={() => moveCol(idx, 1)} className="p-1 rounded border border-slate-300 bg-white">
                    <ArrowDown className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange({ ...config, columns: config.columns.filter((_, i) => i !== idx) })}
                    className="p-1 rounded border border-red-200 text-red-600 bg-white"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={addColumn}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-[11px] font-semibold"
              >
                <Plus className="w-3.5 h-3.5" /> Add Column
              </button>
            </div>
          )}

          {tab === 'rows' && (
            <div className="space-y-2">
              {config.rowTemplates.map((rt, idx) => (
                <div key={rt.id} className="flex items-center gap-1.5 p-1.5 border border-slate-200 rounded bg-slate-50/60">
                  <input
                    type="text"
                    value={rt.description}
                    onChange={(e) => {
                      const next = config.rowTemplates.map((r, i) => (i === idx ? { ...r, description: e.target.value } : r));
                      onChange({ ...config, rowTemplates: next });
                    }}
                    className="flex-1 border border-slate-300 rounded px-1.5 py-1 text-[11px] bg-white"
                  />
                  <select
                    value={rt.layout}
                    onChange={(e) => {
                      const next = config.rowTemplates.map((r, i) =>
                        i === idx ? { ...r, layout: e.target.value as 'separate' | 'merged' } : r
                      );
                      onChange({ ...config, rowTemplates: next });
                    }}
                    className="border border-slate-300 rounded px-1.5 py-1 text-[11px] bg-white"
                  >
                    <option value="separate">Separate cells</option>
                    <option value="merged">Merged (5-13)</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => onChange({ ...config, rowTemplates: config.rowTemplates.filter((_, i) => i !== idx) })}
                    className="p-1 rounded border border-red-200 text-red-600 bg-white"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={addRowTemplate}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-[11px] font-semibold"
              >
                <Plus className="w-3.5 h-3.5" /> Add Row Template
              </button>
            </div>
          )}

        </div>
      )}
    </div>
  );
};
