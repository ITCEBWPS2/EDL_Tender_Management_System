import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Edit2,
  Trash2,
  Plus,
  Eye,
  Paperclip,
  Upload,
  FileText,
  Search,
  X
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Select } from '../components/ui/Select';
import { Modal } from '../components/ui/Modal';
import { Record as TmsRecord } from '../utils/types';
import { apiFetch } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { useRolePath, getClerkLevel, isClerkRole } from '../utils/rolePath';
import { useCan } from '../hooks/useCan';
import { normalizeRole } from '../config/roles';
import { MAX_FILE_SIZE_MB } from '../config/upload';
import { FileUpload } from '../components/ui/FileUpload';
import { getPartCompletion, getPartStatusColor, PartStatus } from '../utils/partCompletion';
import { WorkflowStageBadgeComponent } from '../components/shared/WorkflowStepper';
import { formatBondTypeDisplay } from '../utils/bidSecurity';

export function RecordsPage() {
  const navigate = useNavigate();
  const { path } = useRolePath();
  const { user } = useAuth();
  const isClerk1 = getClerkLevel(user?.role) === 1;
  const isClerk3 = getClerkLevel(user?.role) === 3;
  const isClerk = isClerkRole(user?.role);

  const [records, setRecords] = useState<TmsRecord[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [deleteId, setDeleteId] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [showDrafts, setShowDrafts] = useState<boolean>(false);

  // Part completion filters
  const [part1Filter, setPart1Filter] = useState<'all' | PartStatus>('all');
  const [part2Filter, setPart2Filter] = useState<'all' | PartStatus>('all');
  const [part3Filter, setPart3Filter] = useState<'all' | PartStatus>('all');
  const [incompleteOnlyFilter, setIncompleteOnlyFilter] = useState<boolean>(false);

  // Excel Import
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [importResult, setImportResult] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [previewResult, setPreviewResult] = useState<any | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const userCanonicalRole = normalizeRole(user?.role);
  const isProcurementOrUser = userCanonicalRole === 'procurement' || userCanonicalRole === 'user';
  const isAdminOrSuper = userCanonicalRole === 'admin' || userCanonicalRole === 'super_admin';
  const isStandardUser = userCanonicalRole === 'procurement' || userCanonicalRole === 'user';
  const canAdd = useCan('records', 'add');
  const canEdit = useCan('records', 'edit');
  const canDelete = useCan('records', 'delete');

  // ---------------------------------------------------------
  // Load / Reload Records
  // ---------------------------------------------------------

  const reloadRecords = async () => {
    const query = showDrafts ? '?showDrafts=true' : '';
    const res = await apiFetch(`/api/records${query}`);

    if (!res.ok) {
      throw new Error('Failed to refresh records');
    }

    const data = await res.json();

    const mapped = Array.isArray(data)
      ? data.map((r: any) => ({
          ...r,
          id: r._id || r.id
        }))
      : [];

    setRecords(mapped);
  };

  // ---------------------------------------------------------
  // Excel Import
  // ---------------------------------------------------------

  const handleExcelPreview = async () => {
    if (!importFile || !canAdd) return;

    setIsPreviewing(true);
    setPreviewResult(null);
    setPreviewError(null);
    setImportResult(null);
    setImportError(null);

    try {
      const formData = new FormData();
      formData.append('file', importFile);

      const res = await apiFetch('/api/records/preview-excel', {
        method: 'POST',
        body: formData
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(
          data.message || 'Failed to preview Excel file'
        );
      }

      setPreviewResult(data);
    } catch (err: any) {
      console.error('Excel preview failed:', err);

      setPreviewError(
        err.message || 'Failed to preview Excel file'
      );
    } finally {
      setIsPreviewing(false);
    }
  };

  const handleExcelImport = async () => {
    if (!importFile || !canAdd) return;

    setIsImporting(true);
    setImportResult(null);
    setImportError(null);

    try {
      const formData = new FormData();

      // Must match:
      // excelUpload.single('file')
      formData.append('file', importFile);

      const res = await apiFetch('/api/records/import-excel', {
        method: 'POST',
        body: formData
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(
          data.message || 'Failed to import Excel file'
        );
      }

      if (data.created !== undefined) {
        setImportResult(
          `Import completed: ${data.created} created, ${
            data.updated || 0
          } updated, ${data.skipped || 0} skipped.`
        );
      } else {
        setImportResult(
          data.message || 'Excel file imported successfully.'
        );
      }

      // Refresh table after successful import
      await reloadRecords();
    } catch (err: any) {
      console.error('Excel import failed:', err);

      setImportError(
        err.message || 'Failed to import Excel file'
      );
    } finally {
      setIsImporting(false);
    }
  };

  // ---------------------------------------------------------
  // Delete Record
  // ---------------------------------------------------------

  const handleDelete = () => {
    (async () => {
      if (!deleteId) return;

      try {
        const res = await apiFetch(`/api/records/${deleteId}`, {
          method: 'DELETE'
        });

        if (res.ok) {
          setRecords(prev =>
            prev.filter(r => r.id !== deleteId)
          );
        } else {
          const err = await res
            .json()
            .catch(() => ({
              message: 'Failed to delete'
            }));

          alert(
            err.message ||
              'Error: Failed to delete record.'
          );
        }
      } catch (err) {
        console.error(err);

        alert('Error: Failed to delete record.');
      } finally {
        setDeleteId(null);
      }
    })();
  };

  // ---------------------------------------------------------
  // Initial Data Load
  // ---------------------------------------------------------

  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const res = await apiFetch('/api/records');

        if (!res.ok) {
          throw new Error(
            'Failed to fetch records from server'
          );
        }

        const data = await res.json();

        const mapped = Array.isArray(data)
          ? data.map((r: any) => ({
              ...r,
              id: r._id || r.id
            }))
          : [];

        setRecords(mapped);
      } catch (err: any) {
        console.error('Failed to load records', err);

        setError(
          err.message || 'Failed to load tender records'
        );
      } finally {
        setIsLoading(false);
      }

      // Load Categories
      try {
        const res = await apiFetch('/api/categories');

        if (res.ok) {
          const catData = await res.json();

          setCategories(
            Array.isArray(catData) ? catData : []
          );
        }
      } catch (err) {
        console.error(
          'Failed to load categories',
          err
        );
      }
    };

    loadData();
  }, []);

  useEffect(() => {
    reloadRecords().catch(() => {});
  }, [showDrafts]);

  // ---------------------------------------------------------
  // Filters
  // ---------------------------------------------------------

  const filteredRecords = records.filter(record => {
    const isTemporaryDraft = String(record.tenderNumber || '').startsWith('DRAFT-');
    if (!showDrafts && isTemporaryDraft) {
      return false;
    }

    const statusMatch =
      statusFilter === 'All' ||
      record.status === statusFilter;

    // Resolving standard vs plural category naming variations
    // e.g. Material vs Materials
    const recCat = (
      record.category || ''
    ).toLowerCase();

    const filtCat =
      categoryFilter.toLowerCase();

    const categoryMatch =
      categoryFilter === 'All' ||
      recCat.includes(filtCat) ||
      filtCat.includes(recCat);

    const tenderNumber =
      record.tenderNumber || '';

    const searchMatch = tenderNumber
      .toLowerCase()
      .includes(searchTerm.toLowerCase());

    // Part completion filters
    const comp = record.completion || getPartCompletion(record);
    const p1Match = part1Filter === 'all' || comp.part1.status === part1Filter;
    const p2Match = part2Filter === 'all' || comp.part2.status === part2Filter;
    const p3Match = part3Filter === 'all' || comp.part3.status === part3Filter;
    const incompleteMatch = isClerk1 || !incompleteOnlyFilter || !comp.overall.isFullyCompleted;

    return (
      statusMatch &&
      categoryMatch &&
      searchMatch &&
      p1Match &&
      p2Match &&
      p3Match &&
      incompleteMatch
    );
  });

  // Overall Stats across all records (server loaded)
  const partStats = records.reduce((acc, r) => {
    const comp = r.completion || getPartCompletion(r);
    if (comp.overall.isFullyCompleted) acc.fullyCompleted += 1;
    else acc.incomplete += 1;

    // Per part breakdown
    if (comp.part1.status === 'completed') acc.p1Completed += 1;
    else if (comp.part1.status === 'in_progress') acc.p1InProgress += 1;
    else acc.p1NotFilled += 1;

    if (comp.part2.status === 'completed') acc.p2Completed += 1;
    else if (comp.part2.status === 'in_progress') acc.p2InProgress += 1;
    else acc.p2NotFilled += 1;

    if (comp.part3.status === 'completed') acc.p3Completed += 1;
    else if (comp.part3.status === 'in_progress') acc.p3InProgress += 1;
    else acc.p3NotFilled += 1;

    return acc;
  }, {
    fullyCompleted: 0,
    incomplete: 0,
    p1Completed: 0,
    p1InProgress: 0,
    p1NotFilled: 0,
    p2Completed: 0,
    p2InProgress: 0,
    p2NotFilled: 0,
    p3Completed: 0,
    p3InProgress: 0,
    p3NotFilled: 0
  });

  // ---------------------------------------------------------
  // Status Colour
  // ---------------------------------------------------------

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      'Under Evaluation':
        'bg-amber-100 text-amber-800',

      'Doc Review':
        'bg-blue-100 text-blue-800',

      'Negotiate or Clarification':
        'bg-purple-100 text-purple-800',

      'Re-evaluation':
        'bg-orange-100 text-orange-800',

      Reject:
        'bg-red-100 text-red-800',

      Awarded:
        'bg-green-100 text-green-800',

      Cancel:
        'bg-gray-100 text-gray-800',

      Close:
        'bg-slate-100 text-slate-800',

      Retender:
        'bg-yellow-100 text-yellow-800',

      'In PPC':
        'bg-indigo-100 text-indigo-800'
    };

    return (
      colors[status] ||
      'bg-gray-100 text-gray-800'
    );
  };

  // ---------------------------------------------------------
  // Date Formatting
  // ---------------------------------------------------------

  const formatDate = (
    dateStr: string | undefined
  ) => {
    if (!dateStr) return '—';

    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return '—';
      return d
        .toISOString()
        .split('T')[0];
    } catch (e) {
      return typeof dateStr === 'string' && dateStr.trim()
        ? dateStr.slice(0, 10)
        : '—';
    }
  };

  // ---------------------------------------------------------
  // Category Options
  // ---------------------------------------------------------

 const categoryOptions = [
  { value: 'All', label: 'All Categories' },
  ...(categories.length > 0
    ? categories.map(c => ({ value: c.name || c, label: c.name || c }))
    : [
        { value: 'Renting Building', label: 'Renting Building' },
        { value: 'Other', label: 'Other' },
        { value: 'Hiring Vehicle', label: 'Hiring Vehicle' },
        { value: 'Janitorial', label: 'Janitorial' },
        { value: 'Materials', label: 'Materials' },
        { value: 'Civil', label: 'Civil' },
        { value: 'Security', label: 'Security' }
      ])
];

  // ---------------------------------------------------------
  // UI
  // ---------------------------------------------------------

  return (
    <div className="h-[calc(100vh-120px)] flex flex-col gap-3.5">

      {/* Header */}

      <div className="flex-shrink-0 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">

        <div>
          <h2
            className="text-[22px] font-bold text-white tracking-tight leading-tight"
            style={{ textShadow: '0 1px 6px rgba(0,0,0,0.55)' }}
          >
            Records Management
          </h2>

          <p
            className="text-white/70 text-[13px] mt-0.5"
            style={{ textShadow: '0 1px 4px rgba(0,0,0,0.4)' }}
          >
            Manage and track all tender records
          </p>
        </div>

        {canAdd && (
          <div className="flex items-center gap-2">

            {/* Import Excel Button */}

            <Button
              variant="outline"
              onClick={() => {
                setImportFile(null);
                setImportResult(null);
                setImportError(null);
                setIsImportOpen(true);
              }}
              leftIcon={
                <Upload className="w-4 h-4" />
              }
            >
              Import Excel
            </Button>

            {/* Add Record Button */}

            <Button
              onClick={() =>
                navigate(
                  isAdminOrSuper
                    ? '/admin/records/add'
                    : isClerk1
                      ? '/clerk/clerk1/tenders/add'
                      : isClerk3
                        ? '/clerk/clerk3/records/add'
                        : path('/records/add')
                )
              }
              leftIcon={
                <Plus className="w-4 h-4" />
              }
            >
              Add New Record
            </Button>

          </div>
        )}
      </div>

      {/* Stat Chips (Server-wide across all records) */}
      <div className="flex-shrink-0 flex items-center gap-2.5 overflow-x-auto pb-1 text-xs">
        <div className="px-3 py-1.5 rounded-lg bg-white/95 border border-slate-200 shadow-sm flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          <span className="text-slate-600">Fully completed:</span>
          <span className="font-bold text-slate-900">{partStats.fullyCompleted}</span>
        </div>

        <div className="px-3 py-1.5 rounded-lg bg-white/95 border border-slate-200 shadow-sm flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-yellow-500" />
          <span className="text-slate-600">Incomplete:</span>
          <span className="font-bold text-slate-900">{partStats.incomplete}</span>
        </div>

        <div className="h-4 w-px bg-white/30 hidden sm:block" />

        <div className="px-3 py-1.5 rounded-lg bg-white/90 border border-slate-200 shadow-sm flex items-center gap-1.5">
          <span className="text-slate-500 font-medium">Part 1 (Clerk 1):</span>
          <span className="text-emerald-700 font-bold">{partStats.p1Completed} comp</span>
          <span className="text-slate-300">/</span>
          <span className="text-yellow-700 font-bold">{partStats.p1InProgress} prog</span>
          <span className="text-slate-300">/</span>
          <span className="text-yellow-700 font-bold">{partStats.p1NotFilled} empty</span>
        </div>

        <div className="px-3 py-1.5 rounded-lg bg-white/90 border border-slate-200 shadow-sm flex items-center gap-1.5">
          <span className="text-slate-500 font-medium">Part 2 (Clerk 2):</span>
          <span className="text-emerald-700 font-bold">{partStats.p2Completed} comp</span>
          <span className="text-slate-300">/</span>
          <span className="text-yellow-700 font-bold">{partStats.p2InProgress} prog</span>
          <span className="text-slate-300">/</span>
          <span className="text-yellow-700 font-bold">{partStats.p2NotFilled} empty</span>
        </div>

        <div className="px-3 py-1.5 rounded-lg bg-white/90 border border-slate-200 shadow-sm flex items-center gap-1.5">
          <span className="text-slate-500 font-medium">Part 3 (Clerk 3):</span>
          <span className="text-emerald-700 font-bold">{partStats.p3Completed} comp</span>
          <span className="text-slate-300">/</span>
          <span className="text-yellow-700 font-bold">{partStats.p3InProgress} prog</span>
          <span className="text-slate-300">/</span>
          <span className="text-yellow-700 font-bold">{partStats.p3NotFilled} empty</span>
        </div>
      </div>

      {/* Filters Section */}
      <div className="flex-shrink-0 bg-white rounded-xl shadow-sm border border-slate-200 p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-[2fr_1fr_1fr_auto] gap-3 items-center">
          <div className="relative min-w-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              aria-label="Search records"
              placeholder="Search by tender number, description or unit..."
              className="w-full h-10 rounded-[10px] border border-[#D1D5DB] pl-9 pr-8 text-[14px] text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B0A2B] bg-white"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
            />
            {searchTerm && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <Select
            aria-label="Filter by status"
            className={`w-full h-10 rounded-[10px] ${statusFilter !== 'All' ? 'bg-[#8B0A2B]/5' : ''}`}
            options={[
              { value: 'All', label: 'All Status' },
              { value: 'Awarded', label: 'Awarded' },
              { value: 'Cancel', label: 'Cancel' },
              { value: 'Close', label: 'Close' },
              { value: 'Doc Review', label: 'Doc Review' },
              { value: 'Negotiate or Clarification', label: 'Negotiate or Clarification' },
              { value: 'Re-evaluation', label: 'Re-evaluation' },
              { value: 'Reject', label: 'Reject' },
              { value: 'Retender', label: 'Retender' },
              { value: 'Under Evaluation', label: 'Under Evaluation' }
            ]}
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
          />

          <Select
            aria-label="Filter by category"
            className={`w-full h-10 rounded-[10px] ${categoryFilter !== 'All' ? 'bg-[#8B0A2B]/5' : ''}`}
            options={categoryOptions}
            value={categoryFilter}
            onChange={e => setCategoryFilter(e.target.value)}
          />

          <button
            type="button"
            disabled={
              !searchTerm &&
              statusFilter === 'All' &&
              categoryFilter === 'All' &&
              !showDrafts &&
              !incompleteOnlyFilter &&
              part1Filter === 'all' &&
              part2Filter === 'all' &&
              part3Filter === 'all'
            }
            onClick={() => {
              setSearchTerm('');
              setStatusFilter('All');
              setCategoryFilter('All');
              setShowDrafts(false);
              setIncompleteOnlyFilter(false);
              setPart1Filter('all');
              setPart2Filter('all');
              setPart3Filter('all');
            }}
            className="h-10 px-3 rounded-[10px] inline-flex items-center justify-center gap-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:pointer-events-none transition-colors"
          >
            <X className="w-4 h-4" />
            Clear
          </button>
        </div>

        {/* Part Completion Specific Filters */}
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100 text-xs">
          <span className="font-semibold text-slate-500 uppercase tracking-wider text-[11px]">
            Part Filters:
          </span>

          <label className="inline-flex items-center gap-1.5 cursor-pointer bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-md text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors">
            <input
              type="checkbox"
              checked={showDrafts}
              onChange={e => setShowDrafts(e.target.checked)}
              className="rounded border-slate-300 text-[#8B0A2B] focus:ring-[#8B0A2B]"
            />
            <span>Show drafts</span>
          </label>

          {!isClerk1 && (
            <label className="inline-flex items-center gap-1.5 cursor-pointer bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-md text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors">
              <input
                type="checkbox"
                checked={incompleteOnlyFilter}
                onChange={e => setIncompleteOnlyFilter(e.target.checked)}
                className="rounded border-slate-300 text-[#bd5d2a] focus:ring-[#bd5d2a]"
              />
              <span>Incomplete records only</span>
            </label>
          )}

          <div className="flex items-center gap-1.5">
            <span className="text-slate-500">Part 1:</span>
            <select
              value={part1Filter}
              onChange={e => setPart1Filter(e.target.value as any)}
              className="h-7 px-2 text-xs rounded border border-slate-300 bg-white text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#bd5d2a]"
            >
              <option value="all">All</option>
              <option value="completed">Completed</option>
              <option value="in_progress">In Progress</option>
              <option value="not_filled">Not Filled</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-slate-500">Part 2:</span>
            <select
              value={part2Filter}
              onChange={e => setPart2Filter(e.target.value as any)}
              className="h-7 px-2 text-xs rounded border border-slate-300 bg-white text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#bd5d2a]"
            >
              <option value="all">All</option>
              <option value="completed">Completed</option>
              <option value="in_progress">In Progress</option>
              <option value="not_filled">Not Filled</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-slate-500">Part 3:</span>
            <select
              value={part3Filter}
              onChange={e => setPart3Filter(e.target.value as any)}
              className="h-7 px-2 text-xs rounded border border-slate-300 bg-white text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#bd5d2a]"
            >
              <option value="all">All</option>
              <option value="completed">Completed</option>
              <option value="in_progress">In Progress</option>
              <option value="not_filled">Not Filled</option>
            </select>
          </div>

          {(part1Filter !== 'all' || part2Filter !== 'all' || part3Filter !== 'all' || (!isClerk1 && incompleteOnlyFilter)) && (
            <button
              type="button"
              onClick={() => {
                setPart1Filter('all');
                setPart2Filter('all');
                setPart3Filter('all');
                if (!isClerk1) setIncompleteOnlyFilter(false);
              }}
              className="text-[#bd5d2a] hover:underline font-semibold ml-auto"
            >
              Reset Part Filters
            </button>
          )}
        </div>
      </div>

      {/* Main Data Table */}

      <div className="flex-1 min-h-0 bg-white/90 backdrop-blur-sm rounded-xl shadow-lg border border-white/20 overflow-hidden ring-1 ring-slate-200 flex flex-col">

        <div className="flex-1 overflow-auto custom-scrollbar">

          <table className="w-full text-sm text-left min-w-[1800px]">

            <thead className="text-[11px] text-slate-500 uppercase bg-slate-50 border-b border-slate-200 sticky top-0 z-20">

              <tr>

                <th className="px-3 py-2 font-medium whitespace-nowrap">
                  Tender No
                </th>

                <th className="px-3 py-2 font-medium whitespace-nowrap">
                  Stage
                </th>

                <th className="px-3 py-2 font-medium whitespace-nowrap">
                  Unit
                </th>

                <th className="px-3 py-2 font-medium whitespace-nowrap">
                  Part completion
                </th>

                <th className="px-3 py-2 font-medium whitespace-nowrap">
                  Progress
                </th>

                <th className="px-3 py-2 font-medium whitespace-nowrap">
                  Category
                </th>

                <th className="px-3 py-2 font-medium whitespace-nowrap">
                  Description
                </th>

                <th className="px-3 py-2 font-medium whitespace-nowrap">
                  Result/Bid Start
                </th>

                <th className="px-3 py-2 font-medium whitespace-nowrap">
                  Bid Open
                </th>

                <th className="px-3 py-2 font-medium whitespace-nowrap">
                  Bid Close
                </th>

                <th className="px-3 py-2 font-medium whitespace-nowrap">
                  File Sent BEC
                </th>

                <th className="px-3 py-2 font-medium whitespace-nowrap">
                  Bond Number
                </th>

                <th className="px-3 py-2 font-medium whitespace-nowrap">
                  Bank/PIV
                </th>

                <th className="px-3 py-2 font-medium whitespace-nowrap">
                  Status
                </th>

                <th className="px-3 py-2 font-medium whitespace-nowrap">
                  BEC Chairman
                </th>

                <th className="px-3 py-2 font-medium whitespace-nowrap">
                  Awarded To
                </th>

                <th className="px-3 py-2 font-medium whitespace-nowrap">
                  Delay
                </th>

                <th className="px-3 py-2 font-medium whitespace-nowrap sticky right-0 bg-slate-50 z-20 shadow-[-4px_0_12px_-4px_rgba(0,0,0,0.1)]">
                  Actions
                </th>

              </tr>
            </thead>

            <tbody>

              {isLoading ? (

                <tr>
                  <td
                    colSpan={15}
                    className="px-6 py-8 text-center text-slate-500"
                  >

                    <div className="flex items-center justify-center gap-2">

                      <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />

                      <span>
                        Loading records...
                      </span>

                    </div>

                  </td>
                </tr>

              ) : error ? (

                <tr>
                  <td
                    colSpan={15}
                    className="px-6 py-8 text-center text-red-600 bg-red-50/50 font-medium"
                  >
                    {error}
                  </td>
                </tr>

              ) : filteredRecords.length > 0 ? (

                filteredRecords.map(
                  (record, idx) => (

                    <tr
                      key={record.id}
                      className={`border-b border-slate-100 last:border-0 hover:bg-slate-50 transition-colors h-10 ${
                        idx % 2 === 0
                          ? 'bg-white'
                          : 'bg-slate-50/50'
                      }`}
                    >

                      <td className="px-3 py-1.5 font-medium text-slate-900 whitespace-nowrap text-[13px]">
                        {record.tenderNumber}
                      </td>

                      <td className="px-3 py-1.5 whitespace-nowrap">
                        <WorkflowStageBadgeComponent
                          stage={record.workflowStage || (record as any).workflow_stage || 'clerk1_pending'}
                          size="sm"
                        />
                      </td>

                      <td className="px-3 py-1.5 text-slate-700 whitespace-nowrap text-[13px]">
                        {record.relevantTo}
                      </td>

                      <td className="px-3 py-1.5 whitespace-nowrap">
                        {(() => {
                          const comp = record.completion || getPartCompletion(record);
                          const { part1, part2, part3 } = comp;

                          const pillStyle = (s: PartStatus) => {
                            return getPartStatusColor(s).className;
                          };

                          const formatTooltip = (name: string, detail: typeof part1) => {
                            const statusText = detail.status === 'completed' ? 'Completed' : detail.status === 'in_progress' ? 'In progress' : 'Not filled';
                            const missing = detail.missingFields.length > 0 ? `, missing: ${detail.missingFields.join(', ')}` : '';
                            return `${name} (${detail.ownerLabel}): ${statusText}${missing}`;
                          };

                          return (
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold border cursor-help ${pillStyle(part1.status)}`}
                                title={formatTooltip('Part 1', part1)}
                              >
                                P1
                              </span>
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold border cursor-help ${pillStyle(part2.status)}`}
                                title={formatTooltip('Part 2', part2)}
                              >
                                P2
                              </span>
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold border cursor-help ${pillStyle(part3.status)}`}
                                title={formatTooltip('Part 3', part3)}
                              >
                                P3
                              </span>
                            </div>
                          );
                        })()}
                      </td>

                      {/* Progress mini bar column */}
                      <td className="px-3 py-1.5 whitespace-nowrap">
                        {(() => {
                          const comp = record.completion || getPartCompletion(record);
                          const pct = comp.overall.percentage;
                          return (
                            <div className="w-20 space-y-0.5">
                              <div className="flex items-center justify-between text-[10px] font-semibold text-slate-700">
                                <span>{comp.overall.completedParts}/3</span>
                                <span className={pct === 100 ? 'text-emerald-700 font-bold' : 'text-slate-500'}>{pct}%</span>
                              </div>
                              <div className="w-full h-1 bg-slate-100 rounded-full overflow-hidden border border-slate-200/80">
                                <div
                                  className={`h-full rounded-full ${
                                    pct === 100 ? 'bg-emerald-500' : 'bg-yellow-500'
                                  }`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })()}
                      </td>

                      <td className="px-3 py-1.5 text-slate-700 whitespace-nowrap text-[13px]">
                        {record.category}
                      </td>

                      <td className="px-3 py-1.5 text-slate-700 text-[13px]">

                        <span
                          className="block max-w-xs truncate"
                          title={record.description}
                        >
                          {record.description}
                        </span>

                      </td>

                      <td className="px-3 py-1.5 text-slate-700 whitespace-nowrap text-[13px]">
                        {formatDate(
                          record.bidStartDate
                        )}
                      </td>

                      <td className="px-3 py-1.5 text-slate-700 whitespace-nowrap text-[13px]">
                        {formatDate(
                          record.bidOpenDate
                        )}
                      </td>

                      <td className="px-3 py-1.5 text-slate-700 whitespace-nowrap text-[13px]">
                        {formatDate(
                          record.bidClosingDate
                        )}
                      </td>

                      <td className="px-3 py-1.5 text-slate-700 whitespace-nowrap text-[13px]">
                        {formatDate(
                          record.fileSentToTecDate
                        )}
                      </td>

                      <td className="px-3 py-1.5 text-slate-700 whitespace-nowrap text-[13px]">
                        {isStandardUser
                          ? '— (Restricted)'
                          : record.bidBondNumber ? (
                            <div className="flex items-center gap-1.5">
                              <span>{record.bidBondNumber}</span>
                              {record.bidBondVerificationStatus === 'verified' && (
                                <span className="inline-block w-2 h-2 rounded-full bg-emerald-500" title="Bid Bond Verified" />
                              )}
                              {record.bidBondVerificationStatus === 'rejected' && (
                                <span className="inline-block w-2 h-2 rounded-full bg-red-500" title="Bid Bond Rejected" />
                              )}
                              {(!record.bidBondVerificationStatus || record.bidBondVerificationStatus === 'pending') && (
                                <span className="inline-block w-2 h-2 rounded-full bg-amber-400" title="Bid Bond Pending Verification" />
                              )}
                            </div>
                          ) : '-'}
                      </td>

                      <td className="px-3 py-1.5 text-slate-700 whitespace-nowrap text-[13px]">
                        {isStandardUser
                          ? '— (Restricted)'
                          : formatBondTypeDisplay(record.bidBondType, record.bidBondBank) || '-'}
                      </td>

                      <td className="px-3 py-1.5 whitespace-nowrap">

                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${getStatusColor(
                            record.status
                          )}`}
                        >
                          {record.status}
                        </span>

                      </td>

                      <td className="px-3 py-1.5 text-slate-700 whitespace-nowrap text-[13px]">
                        {record.tecChairman}
                      </td>

                      <td className="px-3 py-1.5 text-slate-700 whitespace-nowrap text-[13px]">
                        {record.awardedTo || '-'}
                      </td>

                      <td className="px-3 py-1.5 text-slate-700 whitespace-nowrap text-[13px]">

                        {record.delay !== undefined
                          ? `${record.delay} days`
                          : '-'}

                      </td>

                      <td className="px-3 py-1.5 whitespace-nowrap sticky right-0 z-10 bg-white shadow-[-4px_0_12px_-4px_rgba(0,0,0,0.1)] transition-colors">

                        <div className="flex items-center gap-2">

                          <button
                            onClick={() =>
                              navigate(
                                isAdminOrSuper
                                  ? `/admin/records/${record.id}`
                                  : path(
                                      `/records/view/${record.id}`
                                    )
                              )
                            }
                            className="p-1 text-slate-400 hover:text-[#bd5d2a] transition-colors"
                            title="View Record"
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          <button
                            onClick={() =>
                              navigate(
                                path(
                                  `/records/view/${record.id}`
                                )
                              )
                            }
                            className="p-1 text-slate-400 hover:text-[#bd5d2a] transition-colors relative"
                            title={`Documents (${
                              (
                                record.documents ||
                                []
                              ).length
                            })`}
                          >

                            <Paperclip className="w-4 h-4" />

                            {record.documents &&
                              record.documents
                                .length > 0 && (

                                <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-[#bd5d2a] text-white text-[9px] font-black rounded-full flex items-center justify-center">

                                  {
                                    record
                                      .documents
                                      .length
                                  }

                                </span>

                              )}

                          </button>

                          {canEdit && (

                            <button
                              onClick={() =>
                                navigate(
                                  isAdminOrSuper
                                    ? `/admin/records/${record.id}/edit`
                                    : isClerk1
                                      ? `/clerk/clerk1/tenders/edit/${record.id}`
                                      : isClerk3
                                        ? `/clerk/clerk3/records/add?tenderId=${record.id}`
                                        : path(
                                            `/records/edit/${record.id}`
                                          )
                                )
                              }
                              className="p-1 text-slate-400 hover:text-blue-600 transition-colors"
                              title="Edit"
                            >

                              <Edit2 className="w-4 h-4" />

                            </button>

                          )}


                          {(() => {
                            const isDraftRecord = Boolean(
                              (record as any).isDraft ||
                              (record as any).is_draft ||
                              String(record.tenderNumber || '').startsWith('DRAFT-') ||
                              (record.workflowStage === 'clerk1_pending' && !(record as any).is_submitted)
                            );
                            const canDeleteThis = canDelete;

                            if (!canDeleteThis) return null;

                            return (
                              <button
                                onClick={() =>
                                  setDeleteId(
                                    record.id
                                  )
                                }
                                className="p-1 text-slate-400 hover:text-red-600 transition-colors"
                                title={isDraftRecord ? 'Delete Draft' : 'Delete'}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            );
                          })()}

                        </div>

                      </td>

                    </tr>

                  )
                )

              ) : (

                <tr>

                  <td
                    colSpan={15}
                    className="px-6 py-8 text-center text-slate-500"
                  >
                    No records found.
                  </td>

                </tr>

              )}

            </tbody>

          </table>

        </div>

      </div>

      {/* Excel Import Modal */}

      <Modal
        isOpen={isImportOpen}
        onClose={() => {
          if (!isImporting && !isPreviewing) {
            setIsImportOpen(false);
            setPreviewResult(null);
            setPreviewError(null);
          }
        }}
        title="Import Tender Records from Excel"
        footer={
          <>

            <Button
              variant="ghost"
              onClick={() => {
                setIsImportOpen(false);
                setPreviewResult(null);
                setPreviewError(null);
              }}
              disabled={isImporting || isPreviewing}
            >
              Close
            </Button>

            <Button
              variant="ghost"
              onClick={handleExcelPreview}
              disabled={
                !importFile || isPreviewing || isImporting
              }
            >
              {isPreviewing
                ? 'Previewing...'
                : 'Preview Excel'}
            </Button>

            <Button
              onClick={handleExcelImport}
              disabled={
                !importFile ||
                !previewResult ||
                (previewResult.blockingErrorCount ?? 0) > 0 ||
                isImporting ||
                isPreviewing
              }
              leftIcon={
                <Upload className="w-4 h-4" />
              }
            >
              {isImporting
                ? 'Importing...'
                : 'Import Excel'}
            </Button>

          </>
        }
      >

        <div className="space-y-4">

          <p className="text-sm text-slate-600">
            Select the CEB tender Excel
            workbook. Records will be imported
            from the Pending BEC sheet.
          </p>

          <FileUpload
            id="excel-import-file"
            accept=".xlsx,.xls,.csv"
            allowedExts={['.xlsx', '.xls', '.csv']}
            helperText={`Allowed: Excel (.xlsx, .xls, .csv). Maximum file size: ${MAX_FILE_SIZE_MB} MB.`}
            files={importFile ? [importFile] : []}
            disabled={isImporting || isPreviewing}
            multiple={false}
            onFilesChange={(files) => {
              setImportResult(null);
              setImportError(null);
              setPreviewResult(null);
              setPreviewError(null);
              setImportFile(files[0] || null);
            }}
            onError={(msg) => {
              setImportError(msg);
            }}
          />

          {isPreviewing && (
            <div className="flex items-center gap-2 text-sm text-blue-700">
              <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
              <span>Checking Excel workbook...</span>
            </div>
          )}

          {previewResult && (
            <div
              className={`rounded-md border px-3 py-3 text-sm ${
                (previewResult.blockingErrorCount ?? 0) > 0
                  ? 'border-red-200 bg-red-50 text-red-800'
                  : 'border-green-200 bg-green-50 text-green-800'
              }`}
            >
              <p className="font-semibold">
                {(previewResult.blockingErrorCount ?? 0) > 0
                  ? 'Validation found blocking problems — import is disabled.'
                  : 'Preview successful — safe rows can be imported.'}
              </p>

              <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1">
                <p>Sheet: {previewResult.sheet}</p>

                <p>
                  Header row: {previewResult.headerRow}
                </p>

                <p>
                  Non-blank rows: {previewResult.nonBlankRows}
                </p>

                <p>
                  Valid tender rows:{' '}
                  {previewResult.validTenderRows ?? '-'}
                </p>

                <p>
                  Unique tender numbers:{' '}
                  {previewResult.uniqueTenderNumbers ?? '-'}
                </p>

                <p>
                  Duplicate tender numbers:{' '}
                  {previewResult.duplicateTenderNumbers ?? 0}
                </p>

                <p>
                  Warnings:{' '}
                  {previewResult.warningCount ??
                    previewResult.validationErrorCount ??
                    0}
                </p>

                <p
                  className={
                    (previewResult.blockingErrorCount ?? 0) > 0
                      ? 'font-semibold'
                      : ''
                  }
                >
                  Blocking errors:{' '}
                  {previewResult.blockingErrorCount ?? 0}
                </p>
              </div>

              {(previewResult.errors?.length ?? 0) > 0 && (
                <div className="mt-3 rounded-md border border-red-200 bg-white/70 p-2">

                  <p className="font-semibold mb-1">
                    First warnings / validation issues:
                  </p>

                  <div className="max-h-40 overflow-auto space-y-1 text-xs">

                    {previewResult.errors.map(
                      (item: any, index: number) => (

                        <p
                          key={`${item.row}-${item.field || 'error'}-${index}`}
                        >
                          Row {item.row}
                          {item.field
                            ? ` — ${item.field}`
                            : ''}
                          : {item.message}
                        </p>

                      )
                    )}

                  </div>
                </div>
              )}

              <details className="mt-3">

                <summary className="cursor-pointer font-medium">
                  Detected headers
                </summary>

                <p className="mt-1 break-words text-xs">
                  {previewResult.headers?.join(', ')}
                </p>

              </details>

            </div>
          )}

          {previewError && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
              {previewError}
            </div>
          )}

          {isImporting && (

            <div className="flex items-center gap-2 text-sm text-blue-700">

              <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />

              <span>
                Importing records. Please keep
                this window open...
              </span>

            </div>

          )}

          {importResult && (

            <div className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm font-medium text-green-800">

              {importResult}

            </div>

          )}

          {importError && (

            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700">

              {importError}

            </div>

          )}

        </div>

      </Modal>

      {/* Delete Confirmation Modal */}

      <Modal
        isOpen={!!deleteId}
        onClose={() => setDeleteId(null)}
        title="Delete Record"
        footer={
          <>

            <Button
              variant="ghost"
              onClick={() =>
                setDeleteId(null)
              }
            >
              Cancel
            </Button>

            <Button
              variant="danger"
              onClick={handleDelete}
            >
              Delete Record
            </Button>

          </>
        }
      >

        <p className="text-slate-600">
          Are you sure you want to delete this
          record? This action cannot be undone.
        </p>

      </Modal>

    </div>
  );
}
