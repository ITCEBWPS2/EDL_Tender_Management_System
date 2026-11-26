import { useState } from 'react';
import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Edit2, Trash2, KeyRound, CheckCircle2 } from 'lucide-react';
import { DataTable } from '../components/shared/DataTable';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { Select } from '../components/ui/Select';
import { SystemUser } from '../utils/types';
import { apiFetch } from '../utils/api';
import { useRolePath } from '../utils/rolePath';
import { useAuth } from '../context/AuthContext';
import { normalizeRole, getRoleBadgeLabel } from '../config/roles';

export function UserManagementPage() {
  const navigate = useNavigate();
  const { path } = useRolePath();
  const { user: authUser } = useAuth();
  const isSuperAdmin = normalizeRole(authUser?.role) === 'super_admin';

  const [users, setUsers] = useState<SystemUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState('All');
  const [roleFilter, setRoleFilter] = useState('All');

  // Reset Password State
  const [resetTargetUser, setResetTargetUser] = useState<SystemUser | null>(null);
  const [resetSuccessData, setResetSuccessData] = useState<{ user: SystemUser; temporaryPassword: string } | null>(null);
  const [isResetting, setIsResetting] = useState(false);

  const handleDelete = () => {
    (async () => {
      if (!deleteId) return;
      try {
        const res = await apiFetch(`/api/users/${deleteId}`, {
          method: 'DELETE'
        });
        if (res.ok) {
          setUsers(prev => prev.filter(u => u.id !== deleteId));
        } else {
          const err = await res.json().catch(() => ({ message: 'Failed to delete' }));
          alert(err.message || 'Error: Failed to delete user record.');
        }
      } catch (err) {
        console.error(err);
        alert('Error: Failed to delete user record.');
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
        const res = await apiFetch('/api/users');
        if (!res.ok) throw new Error('Failed to fetch users from server');
        const data = await res.json();

        const mapped = Array.isArray(data) ? data.map((u: any) => ({
          ...u,
          id: u._id || u.id,
          lastLogin: u.lastLogin ? String(u.lastLogin).slice(0, 19).replace('T', ' ') : '',
          createdDate: u.createdAt ? String(u.createdAt).slice(0, 10) : ''
        })) : [];

        setUsers(mapped);
      } catch (err: any) {
        console.error('Failed to load users:', err);
        setError(err.message || 'Failed to load users');
        setUsers([]);
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, []);

  const filteredUsers = users.filter(user => {
    const statusMatch = statusFilter === 'All' || user.status === statusFilter;
    const userCanonicalRole = normalizeRole(user.role);
    const roleMatch = roleFilter === 'All' || userCanonicalRole === roleFilter || user.role === roleFilter;
    return statusMatch && roleMatch;
  });

  const handleResetPassword = async () => {
    if (!resetTargetUser) return;
    setIsResetting(true);
    try {
      const res = await apiFetch(`/api/users/${resetTargetUser.id}/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: 'Demo@1234' })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setResetSuccessData({
          user: resetTargetUser,
          temporaryPassword: data.temporaryPassword || 'Demo@1234'
        });
        setResetTargetUser(null);
      } else {
        alert(data.message || 'Failed to reset user password.');
      }
    } catch (err) {
      console.error(err);
      alert('Error: Failed to reset password due to network error.');
    } finally {
      setIsResetting(false);
    }
  };

  const getRoleBadgeClasses = (role: string) => {
    const canonical = normalizeRole(role);
    switch (canonical) {
      case 'super_admin':
        return 'bg-purple-100 text-purple-800 border-purple-200';
      case 'admin':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'ce_com':
        return 'bg-indigo-100 text-indigo-800 border-indigo-200';
      case 'clerk1':
        return 'bg-amber-100 text-amber-800 border-amber-200';
      case 'clerk2':
        return 'bg-orange-100 text-orange-800 border-orange-200';
      case 'clerk3':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'procurement':
      case 'user':
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  const columns = [{
    header: 'Name',
    accessorKey: 'name' as keyof SystemUser
  }, {
    header: 'Email',
    accessorKey: 'email' as keyof SystemUser
  }, {
    header: 'EPF Number',
    accessorKey: 'epfNumber' as unknown as keyof SystemUser
  }, {
    header: 'Role',
    accessorKey: 'role' as keyof SystemUser,
    cell: (item: SystemUser) => (
      <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getRoleBadgeClasses(item.role)}`}>
        {getRoleBadgeLabel(item.role)}
      </span>
    )
  }, {
    header: 'Status',
    accessorKey: 'status' as keyof SystemUser,
    cell: (item: SystemUser) => {
      const colors = {
        Active: 'bg-green-100 text-green-800',
        Inactive: 'bg-gray-100 text-gray-800'
      };
      return <span className={`px-2 py-1 rounded-full text-xs font-medium ${colors[item.status as keyof typeof colors] || 'bg-gray-100 text-gray-800'}`}>
            {item.status}
          </span>;
    }
  }, {
    header: 'Last Login',
    accessorKey: 'lastLogin' as keyof SystemUser
  }, {
    header: 'Actions',
    accessorKey: 'id' as keyof SystemUser,
    cell: (item: SystemUser) => {
      const targetIsSuperAdmin = normalizeRole(item.role) === 'super_admin';
      const canManageTarget = isSuperAdmin || !targetIsSuperAdmin;

      return (
        <div className="flex items-center gap-2">
          {canManageTarget ? (
            <>
              <button
                onClick={() => setResetTargetUser(item)}
                className="p-1 text-slate-400 hover:text-amber-600 transition-colors"
                title="Reset Password to Demo"
              >
                <KeyRound className="w-4 h-4" />
              </button>
              <button onClick={() => navigate(path(`/users/edit/${item.id}`))} className="p-1 text-slate-400 hover:text-blue-600 transition-colors" title="Edit">
                <Edit2 className="w-4 h-4" />
              </button>
              <button onClick={() => setDeleteId(item.id)} className="p-1 text-slate-400 hover:text-red-600 transition-colors" title="Delete">
                <Trash2 className="w-4 h-4" />
              </button>
            </>
          ) : (
            <span className="text-xs text-slate-400 italic">Protected</span>
          )}
        </div>
      );
    }
  }];

  return <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2
            className="text-2xl font-bold text-white tracking-tight"
            style={{ textShadow: '0 1px 6px rgba(0,0,0,0.55)' }}
          >
            User Management
          </h2>
          <p
            className="text-white/80 text-sm mt-0.5"
            style={{ textShadow: '0 1px 4px rgba(0,0,0,0.4)' }}
          >
            Manage system users and access control
          </p>
        </div>
        <Button onClick={() => navigate(path('/users/add'))} leftIcon={<Plus className="w-4 h-4" />}>
          Add New System User
        </Button>
      </div>

      <DataTable data={filteredUsers} columns={columns} searchKey="name" searchPlaceholder="Search by name..." isLoading={isLoading} error={error} emptyMessage="No users found." filters={<div className="flex gap-2">
            {/*Role options updated to CECOM and Clerk for accurate data filtering */}
            <Select className="w-44" options={[
              { value: 'All', label: 'All Roles' },
              { value: 'super_admin', label: 'Super Admin' },
              { value: 'admin', label: 'Admin' },
              { value: 'ce_com', label: 'CE COM' },
              { value: 'clerk1', label: 'Clerk 1' },
              { value: 'clerk2', label: 'Clerk 2' },
              { value: 'clerk3', label: 'Clerk 3' },
              { value: 'procurement', label: 'Procurement' }
            ]} value={roleFilter} onChange={e => setRoleFilter(e.target.value)} />

            <Select className="w-32" options={[{
              value: 'All',
              label: 'All Status'
            }, {
              value: 'Active',
              label: 'Active'
            }, {
              value: 'Inactive',
              label: 'Inactive'
            }]} value={statusFilter} onChange={e => setStatusFilter(e.target.value)} />
          </div>} />

      {/* Delete User Modal */}
      <Modal isOpen={!!deleteId} onClose={() => setDeleteId(null)} title="Delete User" footer={<>
            <Button variant="ghost" onClick={() => setDeleteId(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleDelete}>
              Delete User
            </Button>
          </>}>
        <p className="text-slate-600">
          Are you sure you want to delete this user? This action cannot be undone.
        </p>
      </Modal>

      {/* Confirm Password Reset Modal */}
      <Modal
        isOpen={!!resetTargetUser}
        onClose={() => setResetTargetUser(null)}
        title="Reset Password to Demo Password"
        footer={<>
          <Button variant="ghost" onClick={() => setResetTargetUser(null)} disabled={isResetting}>
            Cancel
          </Button>
          <Button onClick={handleResetPassword} isLoading={isResetting}>
            Confirm Reset
          </Button>
        </>}
      >
        <div className="space-y-3">
          <p className="text-slate-600">
            Are you sure you want to reset the password for <strong className="text-slate-800">{resetTargetUser?.name}</strong> ({resetTargetUser?.email})?
          </p>
          <div className="p-3 bg-amber-50 rounded-lg border border-amber-200 text-xs text-amber-800">
            A temporary demo password (<code className="font-mono font-bold bg-white px-1.5 py-0.5 rounded border border-amber-300">Demo@1234</code>) will be set and the user will be forced to change it upon their next login.
          </div>
        </div>
      </Modal>

      {/* Reset Success Modal (Shows password once) */}
      <Modal
        isOpen={!!resetSuccessData}
        onClose={() => setResetSuccessData(null)}
        title="Temporary Password Generated"
        footer={<Button onClick={() => setResetSuccessData(null)}>Done</Button>}
      >
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-green-700 font-semibold text-sm">
            <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
            <span>Password successfully reset for {resetSuccessData?.user?.name}!</span>
          </div>
          <p className="text-xs text-slate-500">
            Please share the following temporary demo password with the user. They will be required to change it on login:
          </p>
          <div className="p-3 bg-slate-100 rounded-lg border border-slate-200 flex items-center justify-between">
            <span className="text-xs text-slate-500 font-medium">Temporary Password:</span>
            <code className="text-sm font-mono font-bold text-slate-900 bg-white px-2.5 py-1 rounded border border-slate-300 select-all">
              {resetSuccessData?.temporaryPassword}
            </code>
          </div>
        </div>
      </Modal>
    </div>;
}
