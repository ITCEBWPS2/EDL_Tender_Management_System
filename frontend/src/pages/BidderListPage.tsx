import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Edit2, Trash2, Upload, Wrench, Search, X } from 'lucide-react';
import { ImportSuppliersModal } from '../components/bidders/ImportSuppliersModal';
import { RepairDuplicatesModal } from '../components/bidders/RepairDuplicatesModal';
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
  const [repairOpen, setRepairOpen] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [areaFilter, setAreaFilter] = useState('');

  const roleLower = String(user?.role || '').toLowerCase();
  const canManageImport = roleLower === 'super_admin' || roleLower === 'admin';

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
          setBidders((prev) => prev.filter((b) => b.id !== deleteId));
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
      const mapped = Array.isArray(data)
        ? data.map((b: any) => ({ ...b, id: b._id || b.id }))
        : [];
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

  const categoryOptions = useMemo(() => {
    const map = new Map<string, string>();
    bidders.forEach((b) => {
      (b.categories || []).forEach((c) => {
        const key = c.code || c.name;
        if (key && !map.has(key)) {
          map.set(key, c.code ? `${c.code} - ${c.name}` : c.name);
        }
      });
    });
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [bidders]);

  const areaOptions = useMemo(() => {
    const set = new Set<string>();
    bidders.forEach((b) => {
      (b.areas || []).forEach((a) => {
        if (a) set.add(a);
      });
    });
    return Array.from(set).sort();
  }, [bidders]);

  const filteredBidders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bidders.filter((b) => {
      if (categoryFilter) {
        const hasCat = (b.categories || []).some(
          (c) => (c.code || c.name) === categoryFilter
        );
        if (!hasCat) return false;
      }
      if (areaFilter) {
        const hasArea = (b.areas || []).some((a) => a === areaFilter);
        if (!hasArea) return false;
      }
      if (!q) return true;

      const allEmails = [b.email, ...(b.emails || []), ...(b.additionalEmails || [])]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      const allPhones = [b.contact, b.phone, ...(b.phones || []), ...(b.additionalPhones || [])]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      const catText = (b.categories || [])
        .map((c) => `${c.code} ${c.name}`)
        .join(' ')
        .toLowerCase();
      const areaText = (b.areas || []).join(' ').toLowerCase();

      return (
        (b.name || '').toLowerCase().includes(q) ||
        allEmails.includes(q) ||
        allPhones.includes(q) ||
        (b.address || '').toLowerCase().includes(q) ||
        catText.includes(q) ||
        areaText.includes(q)
      );
    });
  }, [bidders, searchQuery, categoryFilter, areaFilter]);

  const columns = [
    {
      header: 'Company Name',
      accessorKey: 'name' as keyof Bidder,
      cell: (item: Bidder) => (
        <div className="min-w-[160px]">
          <div className="font-medium text-slate-900">{item.name}</div>
          {item.areas && item.areas.length > 0 && (
            <div className="text-[11px] text-slate-500 mt-0.5 truncate" title={item.areas.join(', ')}>
              Areas: {item.areas.join(', ')}
            </div>
          )}
        </div>
      )
    },
    {
      header: 'Email',
      accessorKey: 'email' as keyof Bidder,
      cell: (item: Bidder) => {
        const all = Array.from(
          new Set([item.email, ...(item.emails || []), ...(item.additionalEmails || [])].filter(Boolean))
        );
        const primary = all[0] || '';
        const extra = all.slice(1);
        return (
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-slate-700">{primary || <span className="text-slate-400">—</span>}</span>
            {extra.length > 0 && (
              <span
                title={extra.join(', ')}
                className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700 text-[10px] font-semibold cursor-help"
              >
                +{extra.length}
              </span>
            )}
          </div>
        );
      }
    },
    {
      header: 'Contact No',
      accessorKey: 'contact' as keyof Bidder,
      cell: (item: Bidder) => {
        const all = Array.from(
          new Set(
            [item.contact, item.phone, ...(item.phones || []), ...(item.additionalPhones || [])].filter(
              Boolean
            )
          )
        );
        const primary = all[0] || '';
        const extra = all.slice(1);
        return (
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="text-slate-700">{primary || <span className="text-slate-400">—</span>}</span>
            {extra.length > 0 && (
              <span
                title={extra.join(', ')}
                className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700 text-[10px] font-semibold cursor-help"
              >
                +{extra.length}
              </span>
            )}
          </div>
        );
      }
    },
    {
      header: 'Address',
      accessorKey: 'address' as keyof Bidder,
      cell: (item: Bidder) => (
        <span className="text-slate-600 line-clamp-2 max-w-[260px]" title={item.address || ''}>
          {item.address || <span className="text-slate-400">—</span>}
        </span>
      )
    },
    {
      header: 'Category',
      accessorKey: (item: Bidder) =>
        (item.categories || []).map((c) => c.code || c.name).join(', '),
      cell: (item: Bidder) => {
        const cats = item.categories || [];
        if (cats.length === 0) return <span className="text-slate-400">—</span>;
        const visible = cats.slice(0, 2);
        const rest = cats.slice(2);
        return (
          <div className="flex items-center gap-1 flex-wrap max-w-[190px]">
            {visible.map((c, idx) => (
              <span
                key={idx}
                title={c.code ? `${c.code}: ${c.name}` : c.name}
                className="px-1.5 py-0.5 rounded bg-rose-50 border border-rose-200 text-[#8B0A2B] text-[10px] font-semibold truncate max-w-[110px]"
              >
                {c.code || c.name}
              </span>
            ))}
            {rest.length > 0 && (
              <span
                title={cats.map((c) => (c.code ? `${c.code}: ${c.name}` : c.name)).join(' | ')}
                className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700 text-[10px] font-semibold cursor-help"
              >
                +{rest.length}
              </span>
            )}
          </div>
        );
      }
    },
    ...(canEdit || canDelete
      ? [
          {
            header: 'Actions',
            accessorKey: 'id' as keyof Bidder,
            cell: (item: Bidder) => (
              <div className="flex items-center gap-2">
                {canEdit && (
                  <button
                    onClick={() => navigate(path(`/bidders/edit/${item.id}`))}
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
          }
        ]
      : [])
  ];

  const filtersNode = (
    <div className="flex flex-wrap items-center gap-2 w-full">
      <div className="relative flex-1 min-w-[240px]">
        <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search name, email, phone, address, category..."
          className="pl-9 pr-8 h-[40px] w-full rounded-md border border-slate-300 text-[13px] focus:ring-2 focus:ring-[#8B0A2B] focus:border-transparent outline-none"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="absolute right-2.5 top-3 text-slate-400 hover:text-slate-600"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <select
        value={categoryFilter}
        onChange={(e) => setCategoryFilter(e.target.value)}
        className="h-[40px] px-3 rounded-md border border-slate-300 text-[13px] bg-white max-w-[230px] focus:ring-2 focus:ring-[#8B0A2B] outline-none"
      >
        <option value="">All Categories</option>
        {categoryOptions.map(([key, label]) => (
          <option key={key} value={key}>
            {label}
          </option>
        ))}
      </select>

      {areaOptions.length > 0 && (
        <select
          value={areaFilter}
          onChange={(e) => setAreaFilter(e.target.value)}
          className="h-[40px] px-3 rounded-md border border-slate-300 text-[13px] bg-white max-w-[180px] focus:ring-2 focus:ring-[#8B0A2B] outline-none"
        >
          <option value="">All Areas</option>
          {areaOptions.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
      )}

      {(searchQuery || categoryFilter || areaFilter) && (
        <button
          type="button"
          onClick={() => {
            setSearchQuery('');
            setCategoryFilter('');
            setAreaFilter('');
          }}
          className="h-[40px] px-3 rounded-md border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          Clear filters
        </button>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-3">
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
        <div className="flex items-center gap-2.5 flex-wrap">
          {canManageImport && (
            <Button
              variant="outline"
              onClick={() => setRepairOpen(true)}
              leftIcon={<Wrench className="w-4 h-4" />}
            >
              Repair &amp; Merge
            </Button>
          )}
          {canManageImport && (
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

      <DataTable
        data={filteredBidders}
        columns={columns}
        filters={filtersNode}
        isLoading={isLoading}
        error={error}
        emptyMessage="No suppliers found."
      />

      <ImportSuppliersModal
        isOpen={importOpen}
        onClose={() => setImportOpen(false)}
        onSuccess={loadBidders}
      />

      <RepairDuplicatesModal
        isOpen={repairOpen}
        onClose={() => setRepairOpen(false)}
        onSuccess={loadBidders}
      />

      <Modal
        isOpen={!!deleteId}
        onClose={() => setDeleteId(null)}
        title="Remove Supplier"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteId(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleDelete}>
              Remove
            </Button>
          </>
        }
      >
        <p className="text-slate-600">Are you sure you want to remove this supplier?</p>
      </Modal>
    </div>
  );
}
