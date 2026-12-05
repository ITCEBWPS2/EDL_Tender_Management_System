import React, { useEffect, useMemo, useState } from 'react';
import {
  Upload,
  X,
  Download,
  AlertTriangle,
  CheckCircle2,
  Search,
  RefreshCw,
  ExternalLink
} from 'lucide-react';
import { apiFetch, getStoredToken } from '../../utils/api';
import { useAuth } from '../../context/AuthContext';

interface StaffOption {
  _id: string;
  name: string;
}

interface DistinctNameRow {
  rawName: string;
  count: number;
  staffId: string | null;
  staffName: string;
  confidence: 'High' | 'Medium' | 'Not found' | 'Skipped';
}

interface CommitteePreviewRow {
  tempId: string;
  rowNumber: number;
  committeeNumber: string;
  originalNumber: string;
  autoFixed: boolean;
  chairmanId: string;
  chairmanName: string;
  member1Id: string;
  member1Name: string;
  member2Id: string;
  member2Name: string;
  member3Id: string;
  member3Name: string;
  status: 'ready' | 'attention' | 'skipped' | 'exists';
  existingId?: string;
  issues: string[];
  selected?: boolean;
  action?: 'skip' | 'update';
}

interface ImportCommitteesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const ImportCommitteesModal: React.FC<ImportCommitteesModalProps> = ({
  isOpen,
  onClose,
  onSuccess
}) => {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'super_admin';
  const baseUrl = (import.meta as any).env?.VITE_API_URL || '';

  const [step, setStep] = useState<'upload' | 'map' | 'staff' | 'review' | 'result'>('upload');
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [staffList, setStaffList] = useState<StaffOption[]>([]);
  const [sheets, setSheets] = useState<string[]>([]);
  const [selectedSheet, setSelectedSheet] = useState('');
  const [detectedColumns, setDetectedColumns] = useState<string[]>([]);
  const [colMap, setColMap] = useState<Record<string, number>>({});

  const [distinctNames, setDistinctNames] = useState<DistinctNameRow[]>([]);
  const [staffMapping, setStaffMapping] = useState<Record<string, string>>({});
  const [committees, setCommittees] = useState<CommitteePreviewRow[]>([]);
  const [counts, setCounts] = useState<any>({});
  const [defaultStatus, setDefaultStatus] = useState('Active');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'ready' | 'attention' | 'skipped' | 'exists'>('all');
  const [page, setPage] = useState(1);
  const pageSize = 50;

  const [result, setResult] = useState<{
    importBatchId?: string;
    created: number;
    updated: number;
    skipped: number;
    failed: { committeeNumber: string; reason: string }[];
  } | null>(null);

  const loadStaff = async () => {
    try {
      const res = await apiFetch('/api/staff');
      if (res.ok) {
        const data = await res.json();
        const arr = Array.isArray(data) ? data : data.items || [];
        setStaffList(arr.map((s: any) => ({ _id: String(s._id || s.id), name: s.name || s.fullName || '' })));
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (isOpen) loadStaff();
  }, [isOpen]);

  const handleClose = () => {
    setStep('upload');
    setFile(null);
    setError(null);
    setResult(null);
    onClose();
  };

  const handleDownloadTemplate = async () => {
    try {
      const token = getStoredToken();
      const res = await fetch(`${baseUrl}/api/committees/import/template`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (!res.ok) throw new Error('Failed to download template');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Committee_Import_Template.xlsx';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e: any) {
      setError(e?.message || 'Could not download template');
    }
  };

  const runPreview = async (
    sheetOverride?: string,
    mappingOverride?: Record<string, number>,
    staffMapOverride?: Record<string, string>,
    nextStep?: 'map' | 'staff' | 'review'
  ) => {
    if (!file) return;
    setLoading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      if (sheetOverride) formData.append('sheet', sheetOverride);
      if (mappingOverride) formData.append('columnMapping', JSON.stringify(mappingOverride));
      if (staffMapOverride) formData.append('staffMapping', JSON.stringify(staffMapOverride));

      const token = getStoredToken();
      const res = await fetch(`${baseUrl}/api/committees/import/preview`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to parse file');

      setSheets(data.sheets || []);
      setSelectedSheet(data.selectedSheet || '');
      setDetectedColumns(data.detectedColumns || []);
      setColMap(data.columnMapping || {});
      setDistinctNames(data.distinctNames || []);

      const initMap: Record<string, string> = { ...(staffMapOverride || {}) };
      (data.distinctNames || []).forEach((d: DistinctNameRow) => {
        if (!initMap[d.rawName] && d.staffId) {
          initMap[d.rawName] = d.staffId;
        }
      });
      setStaffMapping(initMap);

      setCommittees(
        (data.committees || []).map((c: CommitteePreviewRow) => ({
          ...c,
          selected: c.status === 'ready',
          action: c.status === 'exists' ? 'skip' : undefined
        }))
      );
      setCounts(data.counts || {});
      setPage(1);
      setStep(nextStep || 'map');
    } catch (e: any) {
      setError(e?.message || 'Failed to analyze file.');
    } finally {
      setLoading(false);
    }
  };

  const filteredCommittees = useMemo(() => {
    return committees.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          c.committeeNumber.toLowerCase().includes(q) ||
          c.chairmanName.toLowerCase().includes(q) ||
          c.member1Name.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [committees, statusFilter, search]);

  const pagedCommittees = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredCommittees.slice(start, start + pageSize);
  }, [filteredCommittees, page]);

  const selectedCount = useMemo(
    () => committees.filter((c) => c.selected || (c.status === 'exists' && c.action === 'update')).length,
    [committees]
  );

  const handleConfirm = async () => {
    const toImport = committees.filter(
      (c) => c.selected || (c.status === 'exists' && c.action === 'update')
    );
    if (toImport.length === 0) return;

    setLoading(true);
    setError(null);
    try {
      const token = getStoredToken();
      const res = await fetch(`${baseUrl}/api/committees/import/confirm`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          fileName: file?.name || 'committee_import',
          status: defaultStatus,
          committees: toImport
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Import failed.');
      setResult(data);
      setStep('result');
      onSuccess();
    } catch (e: any) {
      setError(e?.message || 'Import failed.');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-6xl max-h-[90vh] flex flex-col overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="px-6 py-4 bg-[#8B0A2B] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Upload className="w-5 h-5" />
            <div>
              <h3 className="text-base font-bold">Import Committees</h3>
              <p className="text-xs text-white/80">
                Bulk import BEC committees from Excel (.xlsx, .xls) or CSV
              </p>
            </div>
          </div>
          <button onClick={handleClose} className="p-1 rounded-lg hover:bg-white/10">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {step === 'upload' && (
            <div className="space-y-4">
              <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-xl p-8 cursor-pointer hover:border-[#8B0A2B] hover:bg-slate-50 transition">
                <Upload className="w-10 h-10 text-[#8B0A2B] mb-2" />
                <span className="text-sm font-semibold text-slate-800">
                  {file ? file.name : 'Click to choose an Excel or CSV file'}
                </span>
                <span className="text-xs text-slate-500 mt-1">Accepted: .xlsx, .xls, .csv (Max 10 MB)</span>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                  onChange={(e) => {
                    setFile(e.target.files?.[0] || null);
                    setError(null);
                  }}
                />
              </label>
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8B0A2B] hover:underline"
                >
                  <Download className="w-4 h-4" />
                  Download Excel template
                </button>
                <button
                  type="button"
                  disabled={!file || loading}
                  onClick={() => runPreview(undefined, undefined, undefined, 'map')}
                  className="px-5 py-2.5 rounded-lg text-xs font-semibold bg-[#8B0A2B] text-white hover:bg-[#700822] disabled:opacity-50"
                >
                  {loading ? 'Analyzing...' : 'Analyze file'}
                </button>
              </div>
            </div>
          )}

          {step === 'map' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-slate-800">Map Columns</h4>
                {sheets.length > 1 && (
                  <select
                    value={selectedSheet}
                    onChange={(e) => runPreview(e.target.value, undefined, undefined, 'map')}
                    className="border border-slate-300 rounded-md px-2 py-1 text-xs"
                  >
                    {sheets.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                {[
                  { key: 'committeeNumber', label: 'Committee Number *' },
                  { key: 'chairman', label: 'Chairman *' },
                  { key: 'member1', label: 'Member 1 *' },
                  { key: 'member2', label: 'Member 2 *' },
                  { key: 'member3', label: 'Member 3 (Optional)' }
                ].map((f) => (
                  <div key={f.key}>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">{f.label}</label>
                    <select
                      value={colMap[f.key] ?? -1}
                      onChange={(e) => setColMap((prev) => ({ ...prev, [f.key]: Number(e.target.value) }))}
                      className="w-full border border-slate-300 rounded-md px-2 py-1.5 text-xs bg-white"
                    >
                      <option value={-1}>-- Ignore --</option>
                      {detectedColumns.map((col, idx) => (
                        <option key={idx} value={idx}>{col || `Column ${idx + 1}`}</option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setStep('upload')} className="px-4 py-2 rounded-lg text-xs border border-slate-300">
                  Back
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => runPreview(selectedSheet, colMap, staffMapping, 'staff')}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#8B0A2B] text-white"
                >
                  {loading ? 'Loading...' : 'Next: Staff Name Mapping'}
                </button>
              </div>
            </div>
          )}

          {step === 'staff' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-bold text-slate-800">Staff Name Mapping ({distinctNames.length} distinct names)</h4>
                  <p className="text-xs text-slate-500">Confirm Medium/Not found matches before committee preview.</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => window.open('/admin/staff/add', '_blank')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 hover:bg-slate-50"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Add missing staff
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await loadStaff();
                      await runPreview(selectedSheet, colMap, staffMapping, 'staff');
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#8B0A2B] text-[#8B0A2B] hover:bg-[#FFF6E5]"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Re-check
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-xl max-h-[45vh]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-100 sticky top-0">
                    <tr>
                      <th className="p-2 font-semibold">Name in file</th>
                      <th className="p-2 font-semibold text-center w-20">Rows</th>
                      <th className="p-2 font-semibold">Matched Staff</th>
                      <th className="p-2 font-semibold w-28">Confidence</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {distinctNames.map((d) => {
                      const bg =
                        d.confidence === 'Medium'
                          ? 'bg-amber-50'
                          : d.confidence === 'Not found'
                          ? 'bg-red-50'
                          : 'bg-white';
                      return (
                        <tr key={d.rawName} className={bg}>
                          <td className="p-2 font-medium text-slate-800">{d.rawName}</td>
                          <td className="p-2 text-center text-slate-600">{d.count}</td>
                          <td className="p-2">
                            <select
                              value={staffMapping[d.rawName] || 'SKIP'}
                              onChange={(e) =>
                                setStaffMapping((prev) => ({ ...prev, [d.rawName]: e.target.value }))
                              }
                              className="w-full border border-slate-300 rounded px-2 py-1 text-xs bg-white"
                            >
                              <option value="SKIP">-- Skip (leave unresolved) --</option>
                              {staffList.map((st) => (
                                <option key={st._id} value={st._id}>{st.name}</option>
                              ))}
                            </select>
                          </td>
                          <td className="p-2">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                d.confidence === 'High'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : d.confidence === 'Medium'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-red-100 text-red-800'
                              }`}
                            >
                              {d.confidence}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setStep('map')} className="px-4 py-2 rounded-lg text-xs border border-slate-300">
                  Back
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => runPreview(selectedSheet, colMap, staffMapping, 'review')}
                  className="px-5 py-2 rounded-lg text-xs font-semibold bg-[#8B0A2B] text-white"
                >
                  {loading ? 'Applying...' : 'Next: Committee Preview'}
                </button>
              </div>
            </div>
          )}

          {step === 'review' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap gap-2">
                  <span className="px-2.5 py-1 rounded-full bg-slate-100 font-semibold">{counts.totalRows || 0} rows found</span>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-semibold">{counts.ready || 0} ready</span>
                  <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 font-semibold">{counts.attention || 0} need attention</span>
                  <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 font-semibold">{counts.skipped || 0} skipped</span>
                  <span className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 font-semibold">{counts.exists || 0} already exist</span>
                </div>
                <div className="flex items-center gap-2">
                  <span>Default Status:</span>
                  <select
                    value={defaultStatus}
                    onChange={(e) => setDefaultStatus(e.target.value)}
                    className="border border-slate-300 rounded px-2 py-1 text-xs"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                    placeholder="Search committee number..."
                    className="w-full pl-8 pr-3 py-1.5 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => { setStatusFilter(e.target.value as any); setPage(1); }}
                  className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
                >
                  <option value="all">All statuses</option>
                  <option value="ready">Ready</option>
                  <option value="attention">Needs attention</option>
                  <option value="skipped">Skipped</option>
                  <option value="exists">Already exist</option>
                </select>
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-xl max-h-[40vh]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-100 sticky top-0">
                    <tr>
                      <th className="p-2 w-8"></th>
                      <th className="p-2 font-semibold">Committee No</th>
                      <th className="p-2 font-semibold">Chairman</th>
                      <th className="p-2 font-semibold">Member 1</th>
                      <th className="p-2 font-semibold">Member 2</th>
                      <th className="p-2 font-semibold">Member 3</th>
                      <th className="p-2 font-semibold">Status</th>
                      <th className="p-2 font-semibold">Issues</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pagedCommittees.map((c) => (
                      <tr key={c.tempId} className={c.status === 'attention' ? 'bg-amber-50/70' : 'bg-white'}>
                        <td className="p-2 text-center">
                          <input
                            type="checkbox"
                            checked={Boolean(c.selected)}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setCommittees((prev) =>
                                prev.map((r) => (r.tempId === c.tempId ? { ...r, selected: checked } : r))
                              );
                            }}
                          />
                        </td>
                        <td className="p-2 font-medium" title={`Original: ${c.originalNumber}`}>
                          {c.committeeNumber}
                          {c.autoFixed && <span className="ml-1 text-[10px] text-blue-600">(Auto-fixed)</span>}
                        </td>
                        <td className="p-2">{c.chairmanName || '—'}</td>
                        <td className="p-2">{c.member1Name || '—'}</td>
                        <td className="p-2">{c.member2Name || '—'}</td>
                        <td className="p-2">{c.member3Name || '—'}</td>
                        <td className="p-2">
                          {c.status === 'exists' ? (
                            <select
                              value={c.action || 'skip'}
                              onChange={(e) => {
                                const act = e.target.value as 'skip' | 'update';
                                setCommittees((prev) =>
                                  prev.map((r) => (r.tempId === c.tempId ? { ...r, action: act } : r))
                                );
                              }}
                              className="border border-blue-300 bg-blue-50 text-blue-800 rounded px-1.5 py-0.5 text-[11px]"
                            >
                              <option value="skip">Exists (Skip)</option>
                              <option value="update">Exists (Update)</option>
                            </select>
                          ) : (
                            <span className="capitalize">{c.status}</span>
                          )}
                        </td>
                        <td className="p-2 text-[11px] text-amber-800">{c.issues.join(', ') || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between text-xs pt-1">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                    className="px-2.5 py-1 border rounded disabled:opacity-40"
                  >
                    Prev
                  </button>
                  <span>Page {page} of {Math.max(1, Math.ceil(filteredCommittees.length / pageSize))}</span>
                  <button
                    type="button"
                    disabled={page * pageSize >= filteredCommittees.length}
                    onClick={() => setPage((p) => p + 1)}
                    className="px-2.5 py-1 border rounded disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setStep('staff')} className="px-4 py-2 rounded-lg border border-slate-300">
                    Back
                  </button>
                  <button
                    type="button"
                    disabled={selectedCount === 0 || loading}
                    onClick={handleConfirm}
                    className="px-5 py-2 rounded-lg font-semibold bg-[#8B0A2B] text-white disabled:opacity-50"
                  >
                    {loading ? 'Importing...' : `Import ${selectedCount} committees`}
                  </button>
                </div>
              </div>
            </div>
          )}

          {step === 'result' && result && (
            <div className="space-y-4 py-4 text-center">
              <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
              <h4 className="text-base font-bold text-slate-900">Import Complete</h4>
              <div className="flex justify-center gap-3 text-xs">
                <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 font-semibold">Created: {result.created}</span>
                <span className="px-3 py-1 rounded-full bg-blue-50 text-blue-700 font-semibold">Updated: {result.updated}</span>
                <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-700 font-semibold">Skipped: {result.skipped}</span>
                {result.failed.length > 0 && (
                  <span className="px-3 py-1 rounded-full bg-red-50 text-red-700 font-semibold">Failed: {result.failed.length}</span>
                )}
              </div>
              <div className="flex justify-center gap-3">
                {isSuperAdmin && result.importBatchId && result.created > 0 && (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={async () => {
                      setLoading(true);
                      try {
                        const token = getStoredToken();
                        await fetch(`${baseUrl}/api/committees/import/undo`, {
                          method: 'POST',
                          headers: {
                            'Content-Type': 'application/json',
                            ...(token ? { Authorization: `Bearer ${token}` } : {})
                          },
                          body: JSON.stringify({ importBatchId: result.importBatchId })
                        });
                        onSuccess();
                        handleClose();
                      } finally {
                        setLoading(false);
                      }
                    }}
                    className="px-4 py-2 rounded-lg text-xs font-semibold border border-red-300 text-red-700 hover:bg-red-50"
                  >
                    Undo last import
                  </button>
                )}
                <button type="button" onClick={handleClose} className="px-5 py-2 rounded-lg text-xs font-semibold bg-[#8B0A2B] text-white">
                  Done
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
