import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Edit2, Trash2, AlertTriangle, Filter } from 'lucide-react';
import { DataTable } from '../components/shared/DataTable';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { Staff } from '../utils/types';
import { apiFetch } from '../utils/api';
import { useRolePath } from '../utils/rolePath';
import { useAuth } from '../context/AuthContext';
import { can } from '../utils/permissions';

export function TecStaffPage() {
  const navigate = useNavigate();
  const { path } = useRolePath();
  const { user } = useAuth();
  const [staff, setStaff] = useState<Staff[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [filterMissingEmail, setFilterMissingEmail] = useState(false);

  const userRole = (user?.role || '').toLowerCase();
  const isAdminOrSuper = userRole === 'admin' || userRole === 'super_admin';

  const canAdd = isAdminOrSuper || can('add', user?.role);
  const canEdit = isAdminOrSuper; // Admin and super_admin only for full staff edit
  const canDelete = isAdminOrSuper; // Admin and super_admin only for delete

  const handleDelete = () => {
    (async () => {
      if (!deleteId || !canDelete) return;
      try {
        const res = await apiFetch(`/api/staff/${deleteId}`, {
          method: 'DELETE'
        });
        if (res.ok) {
          setStaff(prev => prev.filter(s => s.id !== deleteId));
        } else {
          const err = await res.json().catch(() => ({ message: 'Failed to remove staff' }));
          alert(err.message || 'Failed to remove staff');
        }
      } catch (err) {
        console.error(err);
        alert('Failed to remove staff');
      } finally {
        setDeleteId(null);
      }
    })();
  };

  useEffect(() => {
    const load = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const res = await apiFetch('/api/staff');
        if (!res.ok) throw new Error('Failed to fetch staff members from server');
        const data = await res.json();
        const mapped = Array.isArray(data) ? data.map((s: any) => ({
          ...s,
          id: s._id || s.id
        })) : [];
        setStaff(mapped);
      } catch (err: any) {
        console.error('Failed to load staff', err);
        setError(err.message || 'Failed to load staff members');
        setStaff([]);
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, []);

  const displayedStaff = useMemo(() => {
    if (!filterMissingEmail) return staff;
    return staff.filter(s => !s.email || !s.email.trim());
  }, [staff, filterMissingEmail]);

  const columns = [
    {
      header: 'Name',
      accessorKey: 'name' as keyof Staff
    },
    {
      header: 'Designation',
      accessorKey: 'designation' as keyof Staff,
      cell: (item: Staff) => item.designation || '-'
    },
    {
      header: 'Email',
      accessorKey: 'email' as keyof Staff,
      cell: (item: Staff) => {
        if (!item.email || !item.email.trim()) {
          return (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-700 border border-amber-200">
              <AlertTriangle className="w-3 h-3 text-amber-500" />
              Missing email
            </span>
          );
        }
        return <span className="font-mono text-xs text-slate-700">{item.email}</span>;
      }
    },
    {
      header: 'Phone',
      accessorKey: 'phone' as keyof Staff,
      cell: (item: Staff) => item.phone || '-'
    },
    {
      header: 'Source / Created by',
      accessorKey: 'source' as keyof Staff,
      cell: (item: Staff) => (
        <span className="text-[11px] px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-mono">
          {item.source || 'system'}{item.createdByRole ? ` (${item.createdByRole})` : ''}
        </span>
      )
    },
    ...(canEdit || canDelete ? [{
      header: 'Actions',
      accessorKey: 'id' as keyof Staff,
      cell: (item: Staff) => (
        <div className="flex items-center gap-2">
          {canEdit && (
            <button
              onClick={() => navigate(path(`/tec-staff/edit/${item.id}`))}
              className="p-1 text-slate-400 hover:text-blue-600 transition-colors"
              title="Edit"
            >
              <Edit2 className="w-4 h-4" />
            </button>
          )}
          {canDelete && (
            <button
              onClick={() => setDeleteId(item.id)}
              className="p-1 text-slate-400 hover:text-red-600 transition-colors"
              title="Delete"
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
      <div className="flex justify-between items-center">
        <div>
          <h2
            className="text-2xl font-bold text-white tracking-tight"
            style={{ textShadow: '0 1px 6px rgba(0,0,0,0.55)' }}
          >
            Staff
          </h2>
          <p
            className="text-white/80 text-sm mt-0.5"
            style={{ textShadow: '0 1px 4px rgba(0,0,0,0.4)' }}
          >
            Manage committee members and staff records
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setFilterMissingEmail(prev => !prev)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition shadow-sm ${
              filterMissingEmail
                ? 'bg-amber-500 text-white border-amber-600'
                : 'bg-white/90 text-slate-700 border-white/60 hover:bg-white'
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            {filterMissingEmail ? 'Showing Missing Email' : 'Filter: Missing Email'}
          </button>

          {canAdd && (
            <Button onClick={() => navigate(path('/tec-staff/add'))} leftIcon={<Plus className="w-4 h-4" />}>
              Add Staff Member
            </Button>
          )}
        </div>
      </div>

      <DataTable
        data={displayedStaff}
        columns={columns}
        searchKey="name"
        searchPlaceholder="Search staff by name..."
        isLoading={isLoading}
        error={error}
        emptyMessage={filterMissingEmail ? 'No staff members with missing emails.' : 'No staff members found.'}
      />

      <Modal
        isOpen={!!deleteId}
        onClose={() => setDeleteId(null)}
        title="Remove Staff Member"
        footer={(
          <>
            <Button variant="ghost" onClick={() => setDeleteId(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleDelete}>
              Remove
            </Button>
          </>
        )}
      >
        <p className="text-slate-600">
          Are you sure you want to remove this staff member?
        </p>
      </Modal>
    </div>
  );
}
