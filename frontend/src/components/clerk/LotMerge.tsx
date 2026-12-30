import React, { useState } from 'react';

export type MergeField = 'bank' | 'bondNo' | 'expiry';
export interface LotMerge { field: MergeField; from: number; to: number; }

const LABELS: Record<MergeField, string> = { bank: 'Bank / PIV', bondNo: 'Bond No', expiry: 'Expired On' };
const FIELDS = Object.keys(LABELS) as MergeField[];

/** 1 = normal cell, >1 = start of a merged cell, 0 = covered (don't draw) */
export const getLotSpan = (merges: LotMerge[], field: MergeField, lotIdx: number, total: number) => {
    const lotNo = lotIdx + 1;
    const m = merges.find((x) => x.field === field && lotNo >= x.from && lotNo <= x.to);
    if (!m) return 1;
    return lotNo === m.from ? Math.min(m.to, total) - m.from + 1 : 0;
};

export const removeLotFromMerges = (merges: LotMerge[], lotNo: number) =>
    merges
        .map((m) => ({ ...m, from: m.from > lotNo ? m.from - 1 : m.from, to: m.to >= lotNo ? m.to - 1 : m.to }))
        .filter((m) => m.to > m.from);

export function LotMergeControls({ lotCount, merges, onChange }: {
    lotCount: number;
    merges: LotMerge[];
    onChange: (next: LotMerge[]) => void;
}) {
    const [from, setFrom] = useState(1);
    const [to, setTo] = useState(99);
    const [fields, setFields] = useState<MergeField[]>(FIELDS);
    const end = Math.min(to, lotCount);
    const lots = Array.from({ length: lotCount }, (_, i) => i + 1);

    const merge = () =>
        onChange([
            // replace any older merge that overlaps this range
            ...merges.filter((m) => !fields.includes(m.field) || m.to < from || m.from > end),
            ...fields.map((field) => ({ field, from, to: end }))
        ]);

    return (
        <div className="p-2 bg-slate-50 border border-slate-200 rounded-md space-y-1.5 text-[10.5px] text-slate-700">
            <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">Merge lots</span>
                <select value={from} onChange={(e) => setFrom(Number(e.target.value))} className="border border-slate-200 rounded px-1">
                    {lots.map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
                <span>to</span>
                <select value={end} onChange={(e) => setTo(Number(e.target.value))} className="border border-slate-200 rounded px-1">
                    {lots.map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
                {FIELDS.map((f) => (
                    <label key={f} className="inline-flex items-center gap-1">
                        <input
                            type="checkbox"
                            checked={fields.includes(f)}
                            onChange={(e) => setFields(e.target.checked ? [...fields, f] : fields.filter((x) => x !== f))}
                        />
                        {LABELS[f]}
                    </label>
                ))}
                <button
                    type="button"
                    onClick={merge}
                    disabled={end <= from || fields.length === 0}
                    className="px-2 py-0.5 rounded bg-[#8B0A2B] text-white font-semibold disabled:opacity-40"
                >
                    Merge
                </button>
            </div>
            {merges.length > 0 && (
                <div className="flex flex-wrap gap-1">
                    {merges.map((m, i) => (
                        <button
                            key={`${m.field}-${m.from}`}
                            type="button"
                            onClick={() => onChange(merges.filter((_, x) => x !== i))}
                            className="px-1.5 py-0.5 rounded border border-slate-300 bg-white"
                            title="Unmerge"
                        >
                            {LABELS[m.field]}: lots {m.from}–{m.to} ✕
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}