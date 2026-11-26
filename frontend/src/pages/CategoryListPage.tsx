import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Edit2, Trash2 } from 'lucide-react';
import { DataTable } from '../components/shared/DataTable';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { Select } from '../components/ui/Select';
import { CategoryItem } from '../utils/types';
import { apiFetch } from '../utils/api';
import { useRolePath } from '../utils/rolePath';
import { useAuth } from '../context/AuthContext';
import { can } from '../utils/permissions';

export function CategoryListPage() {
  const navigate = useNavigate();
  const { path } = useRolePath();
  const { user } = useAuth();
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState('All');

  const canAdd = can('add', user?.role);
  const canEdit = can('edit', user?.role);
  const canDelete = can('delete', user?.role);

  const handleDelete = () => {
    (async () => {
      if (!deleteId || !canDelete) return;
      try {
        const res = await apiFetch(`/api/categories/${deleteId}`, {
          method: 'DELETE'
        });
        if (res.ok) {
          setCategories(prev => prev.filter(c => c.id !== deleteId));
        } else {
          const err = await res.json().catch(() => ({ message: 'Failed to delete' }));
          alert(err.message || 'Failed to delete category');
        }
      } catch (err) {
        console.error(err);
        alert('Failed to delete category');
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
        const res = await apiFetch('/api/categories');
        if (!res.ok) throw new Error('Failed to fetch categories from server');
        const data = await res.json();
        const mapped = Array.isArray(data) ? data.map((c: any) => ({
          ...c,
          id: c._id || c.id,
          createdDate: c.createdAt ? String(c.createdAt).slice(0, 10) : ''
        })) : [];
        setCategories(mapped);
      } catch (err: any) {
        console.error('Failed to load categories', err);
        setError(err.message || 'Failed to load categories');
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, []);
  const filteredCategories = categories.filter(category => {
    return statusFilter === 'All' || category.status === statusFilter;
  });
  const columns = [{
    header: 'Category Name',
    accessorKey: 'name' as keyof CategoryItem
  }, {
    header: 'Description',
    accessorKey: 'description' as keyof CategoryItem,
    cell: (item: CategoryItem) => <span className="block max-w-md truncate" title={item.description}>
          {item.description}
        </span>
  }, {
    header: 'Status',
    accessorKey: 'status' as keyof CategoryItem,
    cell: (item: CategoryItem) => {
      const colors = {
        Active: 'bg-green-100 text-green-800',
        Inactive: 'bg-gray-100 text-gray-800'
      };
      return <span className={`px-2 py-1 rounded-full text-xs font-medium ${colors[item.status]}`}>
            {item.status}
          </span>;
    }
  }, {
    header: 'Created Date',
    accessorKey: 'createdDate' as keyof CategoryItem
  }, ...(canEdit || canDelete ? [{
    header: 'Actions',
    accessorKey: 'id' as keyof CategoryItem,
    cell: (item: CategoryItem) => <div className="flex items-center gap-2">
      {canEdit && (
        <button onClick={() => navigate(path(`/categories/edit/${item.id}`))} className="p-1 text-slate-400 hover:text-blue-600 transition-colors" title="Edit">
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
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2
            className="text-2xl font-bold text-white tracking-tight"
            style={{ textShadow: '0 1px 6px rgba(0,0,0,0.55)' }}
          >
            Category Management
          </h2>
          <p
            className="text-white/80 text-sm mt-0.5"
            style={{ textShadow: '0 1px 4px rgba(0,0,0,0.4)' }}
          >
            Manage tender categories and classifications
          </p>
        </div>
        {canAdd && (
          <Button onClick={() => navigate(path('/categories/add'))} leftIcon={<Plus className="w-4 h-4" />}>
            Add New Category
          </Button>
        )}
      </div>

      <DataTable data={filteredCategories} columns={columns} searchKey="name" searchPlaceholder="Search by category name..." isLoading={isLoading} error={error} emptyMessage="No categories found." filters={<Select className="w-32" options={[{
      value: 'All',
      label: 'All Status'
    }, {
      value: 'Active',
      label: 'Active'
    }, {
      value: 'Inactive',
      label: 'Inactive'
    }]} value={statusFilter} onChange={e => setStatusFilter(e.target.value)} />} />

      <Modal isOpen={!!deleteId} onClose={() => setDeleteId(null)} title="Delete Category" footer={<>
            <Button variant="ghost" onClick={() => setDeleteId(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleDelete}>
              Delete Category
            </Button>
          </>}>
        <p className="text-slate-600">
          Are you sure you want to delete this category? This action cannot be
          undone.
        </p>
      </Modal>
    </div>;
}
