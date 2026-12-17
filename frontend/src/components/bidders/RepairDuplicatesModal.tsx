import React, { useEffect, useState } from 'react';
import { X, Wrench, GitMerge, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { apiFetch } from '../../utils/api';

interface RepairProposal {
  id: string;
  repairType: string;
  needsManualEdit: boolean;
  reasons: string[];
  before: {
    name: string;
    address: string;
    email: string;
    contact: string;
    fax: string;
  };
  after: {
    name: string;
    address: string;
    email: string;
    emails: string[];
    contact: string;
    phones: string[];
    fax: string;
    categories: { code: string; name: string }[];
    areas: string[];
    source?: string;
  };
  selected?: boolean;
}

interface DuplicateGroup {
  normalizedName: string;
  suggestedName: string;
  fuzzy?: boolean;
  records: Array<{
    id: string;
    name: string;
    email: string;
    phone: string;
    address: string;
    categoriesCount: number;
  }>;
}

interface RepairDuplicatesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const RepairDuplicatesModal: React.FC<RepairDuplicatesModalProps> = ({
  isOpen,
  onClose,
  onSuccess
}) => {
  const [tab, setTab] = useState<'repair' | 'merge'>('repair');
  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [proposals, setProposals] = useState<RepairProposal[]>([]);
  const [duplicateGroups, setDuplicateGroups] = useState<DuplicateGroup[]>([]);
  const [summary, setSummary] = useState<{
    totalScanned: number;
    autoFixableCount: number;
    manualReviewCount: number;
    matchedBookCount: number;
  }>({ totalScanned: 0, autoFixableCount: 0, manualReviewCount: 0, matchedBookCount: 0 });
  const [primarySelections, setPrimarySelections] = useState<Record<string, string>>({});
  const [confirmHardDelete, setConfirmHardDelete] = useState(false);

  const loadPreview = async () => {
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const res = await apiFetch('/api/bidders/repair/preview');
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to analyze suppliers.');
      setProposals(
        (data.proposals || []).map((p: RepairProposal) => ({
          ...p,
          selected: !p.needsManualEdit
        }))
      );
      setDuplicateGroups(data.duplicateGroups || []);
      setSummary({
        totalScanned: data.totalScanned || 0,
        autoFixableCount: data.autoFixableCount || 0,
        manualReviewCount: data.manualReviewCount || 0,
        matchedBookCount: data.matchedBookCount || 0
      });
      const initialPrimaries: Record<string, string> = {};
      (data.duplicateGroups || []).forEach((g: DuplicateGroup) => {
        const sorted = [...g.records].sort((a, b) => b.categoriesCount - a.categoriesCount);
        if (sorted[0]) initialPrimaries[g.normalizedName] = sorted[0].id;
      });
      setPrimarySelections(initialPrimaries);
    } catch (e: any) {
      setError(e?.message || 'Failed to load repair preview.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadPreview();
    }
  }, [isOpen]);

  const handleApplyRepairs = async () => {
    const selected = proposals.filter((p) => p.selected);
    if (selected.length === 0) return;

    setApplying(true);
    setError(null);
    setMessage(null);
    try {
      const payload = selected.map((p) => ({
        id: p.id,
        name: p.after.name,
        address: p.after.address,
        email: p.after.email,
        emails: p.after.emails,
        contact: p.after.contact,
        phones: p.after.phones,
        fax: p.after.fax,
        categories: p.after.categories,
        areas: p.after.areas,
        source: p.after.source
      }));

      const res = await apiFetch('/api/bidders/repair/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ repairs: payload })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to apply repairs.');
      setMessage(
        `Applied ${data.updated} repair(s).${data.failed?.length ? ` ${data.failed.length} failed validation.` : ''}`
      );
      await loadPreview();
      onSuccess();
    } catch (e: any) {
      setError(e?.message || 'Failed to apply repairs.');
    } finally {
      setApplying(false);
    }
  };

  const handleMergeGroup = async (group: DuplicateGroup) => {
    const primaryId = primarySelections[group.normalizedName] || group.records[0]?.id;
    const duplicateIds = group.records.map((r) => r.id).filter((id) => id !== primaryId);
    if (!primaryId || duplicateIds.length === 0) return;

    setApplying(true);
    setError(null);
    setMessage(null);
    try {
      const res = await apiFetch('/api/bidders/merge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          primaryId,
          duplicateIds,
          deleteMerged: confirmHardDelete
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Merge failed.');
      setMessage(data.message || 'Merged duplicates successfully.');
      await loadPreview();
      onSuccess();
    } catch (e: any) {
      setError(e?.message || 'Merge failed.');
    } finally {
      setApplying(false);
    }
  };

  if (!isOpen) return null;

  const selectedRepairCount = proposals.filter((p) => p.selected).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden border border-slate-200">
        <div className="px-6 py-4 bg-[#8B0A2B] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Wrench className="w-5 h-5" />
            <div>
              <h3 className="text-base font-bold">Repair &amp; Deduplicate Existing Suppliers</h3>
              <p className="text-xs text-white/80">
                Preview proposed fixes and merge duplicate supplier entries safely
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-white/10">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-6 pt-3 border-b border-slate-200 flex items-center gap-4 bg-slate-50">
          <button
            type="button"
            onClick={() => setTab('repair')}
            className={`pb-2.5 text-xs font-bold border-b-2 flex items-center gap-1.5 ${
              tab === 'repair'
                ? 'border-[#8B0A2B] text-[#8B0A2B]'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Wrench className="w-3.5 h-3.5" />
            Repair Broken Records ({proposals.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('merge')}
            className={`pb-2.5 text-xs font-bold border-b-2 flex items-center gap-1.5 ${
              tab === 'merge'
                ? 'border-[#8B0A2B] text-[#8B0A2B]'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <GitMerge className="w-3.5 h-3.5" />
            Merge Duplicates ({duplicateGroups.length})
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-1 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {message && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{message}</span>
            </div>
          )}

          {loading ? (
            <div className="py-12 text-center text-xs text-slate-500">
              Scanning existing supplier records...
            </div>
          ) : tab === 'repair' ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap gap-2">
                  <span className="px-2.5 py-1 rounded-full bg-slate-100 font-semibold">
                    Scanned: {summary.totalScanned}
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-semibold">
                    Matched Book 2026: {summary.matchedBookCount}
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 font-semibold">
                    Auto-fixable: {summary.autoFixableCount}
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 font-semibold">
                    Manual edit needed: {summary.manualReviewCount}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setProposals((prev) => prev.map((p) => ({ ...p, selected: true })))}
                    className="px-2.5 py-1 rounded border border-slate-300 hover:bg-slate-50"
                  >
                    Select all
                  </button>
                  <button
                    type="button"
                    onClick={() => setProposals((prev) => prev.map((p) => ({ ...p, selected: false })))}
                    className="px-2.5 py-1 rounded border border-slate-300 hover:bg-slate-50"
                  >
                    Select none
                  </button>
                </div>
              </div>

              {proposals.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-slate-200">
                  All active supplier records look clean! No broken records found.
                </div>
              ) : (
                <div className="overflow-x-auto border border-slate-200 rounded-xl max-h-[48vh]">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-slate-100 sticky top-0 z-10">
                      <tr>
                        <th className="p-2 w-8"></th>
                        <th className="p-2 font-semibold min-w-[210px]">Current (Broken)</th>
                        <th className="p-2 font-semibold min-w-[200px]">Proposed Company Name</th>
                        <th className="p-2 font-semibold min-w-[150px]">Email</th>
                        <th className="p-2 font-semibold min-w-[120px]">Phone</th>
                        <th className="p-2 font-semibold min-w-[180px]">Address</th>
                        <th className="p-2 font-semibold min-w-[120px]">Reason</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {proposals.map((p) => (
                        <tr key={p.id} className={p.needsManualEdit ? 'bg-amber-50/70' : 'bg-white'}>
                          <td className="p-2 text-center align-top pt-2.5">
                            <input
                              type="checkbox"
                              checked={Boolean(p.selected)}
                              onChange={(e) => {
                                const c = e.target.checked;
                                setProposals((prev) =>
                                  prev.map((x) => (x.id === p.id ? { ...x, selected: c } : x))
                                );
                              }}
                            />
                          </td>
                          <td className="p-2 align-top text-[11px] text-slate-600">
                            <div className="font-semibold text-red-700 break-words">{p.before.name || '(empty)'}</div>
                            {p.before.email && <div className="truncate">{p.before.email}</div>}
                            {p.before.address && <div className="text-slate-400 truncate max-w-[200px]">{p.before.address}</div>}
                          </td>
                          <td className="p-2 align-top">
                            <input
                              type="text"
                              value={p.after.name}
                              onChange={(e) => {
                                const v = e.target.value;
                                setProposals((prev) =>
                                  prev.map((x) =>
                                    x.id === p.id ? { ...x, after: { ...x.after, name: v } } : x
                                  )
                                );
                              }}
                              className="w-full border border-slate-300 rounded px-1.5 py-1 text-xs font-medium"
                            />
                          </td>
                          <td className="p-2 align-top">
                            <input
                              type="text"
                              value={p.after.email}
                              onChange={(e) => {
                                const v = e.target.value;
                                setProposals((prev) =>
                                  prev.map((x) =>
                                    x.id === p.id ? { ...x, after: { ...x.after, email: v } } : x
                                  )
                                );
                              }}
                              className="w-full border border-slate-300 rounded px-1.5 py-1 text-xs"
                            />
                          </td>
                          <td className="p-2 align-top">
                            <input
                              type="text"
                              value={p.after.contact}
                              onChange={(e) => {
                                const v = e.target.value;
                                setProposals((prev) =>
                                  prev.map((x) =>
                                    x.id === p.id ? { ...x, after: { ...x.after, contact: v } } : x
                                  )
                                );
                              }}
                              className="w-28 border border-slate-300 rounded px-1.5 py-1 text-xs"
                            />
                          </td>
                          <td className="p-2 align-top">
                            <input
                              type="text"
                              value={p.after.address}
                              onChange={(e) => {
                                const v = e.target.value;
                                setProposals((prev) =>
                                  prev.map((x) =>
                                    x.id === p.id ? { ...x, after: { ...x.after, address: v } } : x
                                  )
                                );
                              }}
                              className="w-full border border-slate-300 rounded px-1.5 py-1 text-xs"
                            />
                          </td>
                          <td className="p-2 align-top text-[10px] text-slate-600">
                            {p.reasons.join('; ')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg text-xs font-semibold border border-slate-300 text-slate-700"
                >
                  Close
                </button>
                <button
                  type="button"
                  disabled={selectedRepairCount === 0 || applying}
                  onClick={handleApplyRepairs}
                  className="px-5 py-2 rounded-lg text-xs font-semibold bg-[#8B0A2B] text-white hover:bg-[#700822] disabled:opacity-50"
                >
                  {applying ? 'Applying...' : `Apply ${selectedRepairCount} Repair(s)`}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs bg-slate-50 p-3 rounded-lg border border-slate-200">
                <span>
                  Select the primary record to keep in each duplicate group. All phones, emails, categories, areas, and tender references will be merged safely.
                </span>
                <label className="flex items-center gap-1.5 font-medium text-slate-700 shrink-0 ml-3">
                  <input
                    type="checkbox"
                    checked={confirmHardDelete}
                    onChange={(e) => setConfirmHardDelete(e.target.checked)}
                  />
                  Permanently delete merged copies (otherwise archive)
                </label>
              </div>

              {duplicateGroups.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-slate-200">
                  No duplicate supplier groups detected.
                </div>
              ) : (
                <div className="space-y-3 max-h-[50vh] overflow-y-auto pr-1">
                  {duplicateGroups.map((g) => (
                    <div
                      key={g.normalizedName}
                      className="border border-slate-200 rounded-xl p-3 bg-white space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <div className="text-xs font-bold text-slate-900">
                          {g.suggestedName}{' '}
                          <span className="ml-1.5 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px]">
                            {g.records.length} copies
                          </span>
                        </div>
                        <button
                          type="button"
                          disabled={applying}
                          onClick={() => handleMergeGroup(g)}
                          className="px-3 py-1.5 rounded-lg bg-[#8B0A2B] text-white text-xs font-semibold hover:bg-[#700822] disabled:opacity-50"
                        >
                          Merge Group
                        </button>
                      </div>
                      <div className="space-y-1">
                        {g.records.map((rec) => (
                          <label
                            key={rec.id}
                            className="flex items-center justify-between gap-3 p-2 rounded-lg border border-slate-100 hover:bg-slate-50 text-xs cursor-pointer"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <input
                                type="radio"
                                name={`dup-${g.normalizedName}`}
                                checked={primarySelections[g.normalizedName] === rec.id}
                                onChange={() =>
                                  setPrimarySelections((prev) => ({
                                    ...prev,
                                    [g.normalizedName]: rec.id
                                  }))
                                }
                              />
                              <div className="min-w-0">
                                <div className="font-semibold text-slate-800 truncate">{rec.name}</div>
                                <div className="text-[11px] text-slate-500 truncate">
                                  {rec.email || 'No email'} &bull; {rec.phone || 'No phone'} &bull;{' '}
                                  {rec.address || 'No address'}
                                </div>
                              </div>
                            </div>
                            <span className="text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-600 shrink-0">
                              {rec.categoriesCount} cat(s)
                            </span>
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
