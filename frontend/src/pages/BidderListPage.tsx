import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Edit2, Trash2, Upload } from 'lucide-react';
import { ImportSuppliersModal } from '../components/bidders/ImportSuppliersModal';
import { DataTable } from '../components/shared/DataTable';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { Bidder } from '../utils/types';
import { apiFetch } from '../utils/api';
import { useRolePath } from '../utils/rolePath';
import { useAuth } from '../context/AuthContext';
import { can } from '../utils/permissions';

export function BidderListPage() {
  const navigate = useNavigate();
  const { path } = useRolePath();
  const { user } = useAuth();
  const [bidders, setBidders] = useState<Bidder[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const isSuperAdmin = user?.role === 'super_admin';

  const canAdd = can('add', user?.role);
  const canEdit = can('edit', user?.role);
  const canDelete = can('delete', user?.role);

  const handleDelete = () => {
    (async () => {
      if (!deleteId || !canDelete) return;
      try {
        const res = await apiFetch(`/api/bidders/${deleteId}`, {
          method: 'DELETE'
        });
        if (res.ok) {
          setBidders(prev => prev.filter(b => b.id !== deleteId));
        } else {
          const err = await res.json().catch(() => ({ message: 'Failed to delete' }));
          alert(err.message || 'Failed to delete supplier');
        }
      } catch (err) {
        console.error(err);
        alert('Failed to delete supplier');
      } finally {
        setDeleteId(null);
      }
    })();
  };

  const loadBidders = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await apiFetch('/api/bidders');
      if (!res.ok) throw new Error('Failed to fetch suppliers from server');
      const data = await res.json();
      const mapped = Array.isArray(data) ? data.map((b: any) => ({ ...b, id: b._id || b.id })) : [];
      setBidders(mapped);
    } catch (err: any) {
      console.error('Failed to load supplier', err);
      setError(err.message || 'Failed to load suppliers');
      setBidders([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBidders();
  }, [loadBidders]);
  const columns = [{
    header: 'Company Name',
    accessorKey: 'name' as keyof Bidder
  }, {
    header: 'Email',
    accessorKey: 'email' as keyof Bidder
  }, {
    header: 'Contact No',
    accessorKey: 'contact' as keyof Bidder
  }, {
    header: 'Address',
    accessorKey: 'address' as keyof Bidder
  }, ...(canEdit || canDelete ? [{
    header: 'Actions',
    accessorKey: 'id' as keyof Bidder,
    cell: (item: Bidder) => <div className="flex items-center gap-2">
      {canEdit && (
        <button onClick={() => navigate(path(`/bidders/edit/${item.id}`))} className="p-1 text-slate-400 hover:text-blue-600 transition-colors" title="Edit">
          <Edit2 className="w-4 h-4" />
        </button>
      )}
      {canDelete && (
        <button onClick={() => setDeleteId(item.id)} className="p-1 text-slate-400 hover:text-red-600 transition-colors" title="Delete">
          <Trash2 className="w-4 h-4" />
        </button>
      )}
    </div>
  }] : [])];
  return <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2
            className="text-2xl font-bold text-white tracking-tight"
            style={{ textShadow: '0 1px 6px rgba(0,0,0,0.55)' }}
          >
            Registered suppliers (bidder)
          </h2>
          <p
            className="text-white/80 text-sm mt-0.5"
            style={{ textShadow: '0 1px 4px rgba(0,0,0,0.4)' }}
          >
            Manage supplier (bidder) information
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          {isSuperAdmin && (
            <Button
              variant="outline"
              onClick={() => setImportOpen(true)}
              leftIcon={<Upload className="w-4 h-4" />}
            >
              Import Suppliers
            </Button>
          )}
          {canAdd && (
            <Button onClick={() => navigate(path('/bidders/add'))} leftIcon={<Plus className="w-4 h-4" />}>
              Add supplier
            </Button>
          )}
        </div>
      </div>

      <DataTable pageSizeKey="bidders" data={bidders} columns={columns} searchKey="name" searchPlaceholder="Search suppliers..." isLoading={isLoading} error={error} emptyMessage="No suppliers found." />

      <ImportSuppliersModal
        isOpen={importOpen}
        onClose={() => setImportOpen(false)}
        onSuccess={loadBidders}
      />

      <Modal isOpen={!!deleteId} onClose={() => setDeleteId(null)} title="Remove Supplier" footer={<>
            <Button variant="ghost" onClick={() => setDeleteId(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleDelete}>
              Remove
            </Button>
          </>}>
        <p className="text-slate-600">
          Are you sure you want to remove this supplier?
        </p>
      </Modal>
    </div>;
}
