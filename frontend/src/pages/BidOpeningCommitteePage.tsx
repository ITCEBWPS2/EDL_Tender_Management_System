import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Edit2, Trash2, Power, RefreshCw, Upload } from 'lucide-react';
import { ImportCommitteesModal } from '../components/committees/ImportCommitteesModal';
import { DataTable } from '../components/shared/DataTable';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { Select } from '../components/ui/Select';
import { BidOpeningCommittee } from '../utils/types';
import { apiFetch } from '../utils/api';
import { useRolePath } from '../utils/rolePath';
import { useAuth } from '../context/AuthContext';
import { can } from '../utils/permissions';

export function BidOpeningCommitteePage() {
  const navigate = useNavigate();
  const { path } = useRolePath();
  const { user } = useAuth();
  const [committees, setCommittees] = useState<BidOpeningCommittee[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [deactivateId, setDeactivateId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState('All');
  const [creatorFilter, setCreatorFilter] = useState('All');
  const [isActionLoading, setIsActionLoading] = useState(false);

  const canAdd = can('add', user?.role);
  const canEdit = can('edit', user?.role);
  const canDelete = can('delete', user?.role);

  const loadCommittees = async (showLoading = true) => {
    if (showLoading) setIsLoading(true);
    setError(null);
    try {
      // Use /api/committees/admin for Admin to get full details including Inactive
      const endpoint = user?.role?.toLowerCase().includes('admin')
        ? '/api/committees/admin'
        : '/api/committees';

      const res = await apiFetch(endpoint);
      if (!res.ok) throw new Error('Failed to fetch committees from server');
      const data = await res.json();
      const mapped = Array.isArray(data) ? data.map((d: any) => ({
        ...d,
        id: d._id || d.id,
        appointedDate: d.appointedDate ? String(d.appointedDate).slice(0, 10) : ''
      })) : [];
      setCommittees(mapped);
    } catch (err: any) {
      console.warn('Failed to load committees from API', err);
      setError(err.message || 'Failed to load committees');
      setCommittees([]);
    } finally {
      if (showLoading) setIsLoading(false);
    }
  };

  useEffect(() => {
    loadCommittees(true);

    // Poll every 30 seconds for automatic updates
    const interval = setInterval(() => {
      loadCommittees(false);
    }, 30000);

    return () => clearInterval(interval);
  }, []);

  const handleDelete = async () => {
    if (!deleteId || !canDelete) return;
    setIsActionLoading(true);
    try {
      const res = await apiFetch(`/api/committees/${deleteId}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        setCommittees(prev => prev.filter(c => c.id !== deleteId));
      } else {
        const err = await res.json().catch(() => ({ message: 'Failed to delete' }));
        alert(err.message || 'Failed to delete committee');
      }
    } catch (err) {
      console.error(err);
      alert('Failed to delete committee');
    } finally {
      setIsActionLoading(false);
      setDeleteId(null);
    }
  };

  const handleToggleDeactivate = async () => {
    if (!deactivateId || !canEdit) return;
    setIsActionLoading(true);
    try {
      const target = committees.find(c => c.id === deactivateId);
      const newStatus = target?.status === 'Active' ? 'Inactive' : 'Active';

      const res = await apiFetch(`/api/committees/${deactivateId}/deactivate`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus })
      });

      if (res.ok) {
        const updated = await res.json();
        setCommittees(prev => prev.map(c => c.id === deactivateId ? { ...c, status: updated.status } : c));
      } else {
        const err = await res.json().catch(() => ({ message: 'Failed to update status' }));
        alert(err.message || 'Failed to update committee status');
      }
    } catch (err) {
      console.error(err);
      alert('Failed to change committee status');
    } finally {
      setIsActionLoading(false);
      setDeactivateId(null);
    }
  };

  const filteredCommittees = committees.filter(committee => {
    const matchesStatus = statusFilter === 'All' || committee.status === statusFilter;
    const creator = (committee.createdByName || 'Admin').toLowerCase();
    const matchesCreator = creatorFilter === 'All' ||
      (creatorFilter === 'Clerk' && creator.includes('clerk')) ||
      (creatorFilter === 'Admin' && (creator.includes('admin') || !creator));
    return matchesStatus && matchesCreator;
  });

  const columns = [
    {
      header: 'Committee Number',
      accessorKey: 'committeeNumber' as keyof BidOpeningCommittee
    },
    {
      header: 'Chairman',
      accessorKey: ((item: BidOpeningCommittee) => item.chairman || item.member1 || '—') as any
    },
    {
      header: 'Member 1',
      accessorKey: 'member2' as keyof BidOpeningCommittee
    },
    {
      header: 'Member 2',
      accessorKey: 'member3' as keyof BidOpeningCommittee
    },
    {
      header: 'Member 3',
      accessorKey: ((item: BidOpeningCommittee) => item.member4 || '—') as any
    },
    {
      header: 'Created Date',
      accessorKey: ((item: BidOpeningCommittee) => {
        if (!item.createdAt && !item.appointedDate) return '—';
        const raw = item.createdAt || item.appointedDate;
        return String(raw).slice(0, 10);
      }) as any
    },
    {
      header: 'Status',
      accessorKey: 'status' as keyof BidOpeningCommittee,
      cell: (item: BidOpeningCommittee) => {
        const isActive = item.status === 'Active';
        return (
          <span
            className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${
              isActive
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-slate-100 text-slate-600 border border-slate-200'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full mr-1.5 ${isActive ? 'bg-emerald-500' : 'bg-slate-400'}`} />
            {item.status || 'Active'}
          </span>
        );
      }
    },
    ...(canEdit || canDelete ? [{
      header: 'Actions',
      accessorKey: 'id' as keyof BidOpeningCommittee,
      cell: (item: BidOpeningCommittee) => (
        <div className="flex items-center gap-2">
          {canEdit && (
            <>
              <button
                onClick={() => navigate(path(`/bid-opening/edit/${item.id}`))}
                className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
                title="Edit Committee"
              >
                <Edit2 className="w-4 h-4" />
              </button>
              <button
                onClick={() => setDeactivateId(item.id)}
                className={`p-1.5 rounded transition-colors ${
                  item.status === 'Active'
                    ? 'text-slate-500 hover:text-amber-600 hover:bg-amber-50'
                    : 'text-slate-500 hover:text-emerald-600 hover:bg-emerald-50'
                }`}
                title={item.status === 'Active' ? 'Deactivate Committee' : 'Activate Committee'}
              >
                <Power className="w-4 h-4" />
              </button>
            </>
          )}
          {canDelete && (
            <button
              onClick={() => setDeleteId(item.id)}
              className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
              title="Delete Committee"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      )
    }] : [])
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2
            className="text-2xl font-bold text-white tracking-tight"
            style={{ textShadow: '0 1px 6px rgba(0,0,0,0.55)' }}
          >
            BEC Committee
          </h2>
          <p
            className="text-white/80 text-sm mt-0.5"
            style={{ textShadow: '0 1px 4px rgba(0,0,0,0.4)' }}
          >
            Manage BEC committee members and appointments
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          {canAdd && (
            <Button
              variant="outline"
              className="bg-white/90 text-slate-700 hover:bg-white"
              onClick={() => setImportOpen(true)}
              leftIcon={<Upload className="w-4 h-4" />}
            >
              Import Committees
            </Button>
          )}
          <Button
            variant="outline"
            className="bg-white/90 text-slate-700 hover:bg-white"
            onClick={() => loadCommittees(true)}
            leftIcon={<RefreshCw className="w-4 h-4" />}
          >
            Refresh
          </Button>
          {canAdd && (
            <Button onClick={() => navigate(path('/bid-opening/add'))} leftIcon={<Plus className="w-4 h-4" />}>
              Add New Committee
            </Button>
          )}
        </div>
      </div>

      <DataTable
        pageSizeKey="committees"
        data={filteredCommittees}
        columns={columns}
        searchKey="committeeNumber"
        searchPlaceholder="Search by committee number..."
        isLoading={isLoading}
        error={error}
        emptyMessage="No committees found."
        filters={
          <div className="flex items-center gap-2 flex-wrap">
            <Select
              className="w-32"
              options={[
                { value: 'All', label: 'All Status' },
                { value: 'Active', label: 'Active' },
                { value: 'Inactive', label: 'Inactive' }
              ]}
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
            />
            <Select
              className="w-36"
              options={[
                { value: 'All', label: 'All Creators' },
                { value: 'Clerk', label: 'Clerks' },
                { value: 'Admin', label: 'Admins' }
              ]}
              value={creatorFilter}
              onChange={e => setCreatorFilter(e.target.value)}
            />
          </div>
        }
      />

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={!!deleteId}
        onClose={() => setDeleteId(null)}
        title="Delete Committee"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteId(null)}>
              Cancel
            </Button>
            <Button variant="danger" isLoading={isActionLoading} onClick={handleDelete}>
              Delete Committee
            </Button>
          </>
        }
      >
        <p className="text-slate-600">
          Are you sure you want to delete this committee? This action cannot be undone.
        </p>
      </Modal>

      {/* Deactivate / Activate Toggle Modal */}
      <Modal
        isOpen={!!deactivateId}
        onClose={() => setDeactivateId(null)}
        title={committees.find(c => c.id === deactivateId)?.status === 'Active' ? 'Deactivate Committee' : 'Activate Committee'}
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeactivateId(null)}>
              Cancel
            </Button>
            <Button
              variant={committees.find(c => c.id === deactivateId)?.status === 'Active' ? 'danger' : 'primary'}
              isLoading={isActionLoading}
              onClick={handleToggleDeactivate}
            >
              {committees.find(c => c.id === deactivateId)?.status === 'Active' ? 'Deactivate' : 'Activate'}
            </Button>
          </>
        }
      >
        <p className="text-slate-600">
          {committees.find(c => c.id === deactivateId)?.status === 'Active'
            ? 'Deactivating this committee will remove it from Clerk 1 new tender selection dropdowns. Existing tenders using this committee will not be affected.'
            : 'Activating this committee will make it available for selection in Clerk 1 tender forms.'}
        </p>
      </Modal>
      <ImportCommitteesModal
        isOpen={importOpen}
        onClose={() => setImportOpen(false)}
        onSuccess={() => loadCommittees(true)}
      />
    </div>
  );
}
