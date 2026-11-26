import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { SystemUser } from '../utils/types';
import { apiFetch } from '../utils/api';
import { useRolePath } from '../utils/rolePath';
import { useAuth } from '../context/AuthContext';
import { normalizeRole } from '../config/roles';

export function AddEditUserPage() {
  const navigate = useNavigate();
  const { path } = useRolePath();
  const { user: authUser } = useAuth();
  const currentUserRole = normalizeRole(authUser?.role);
  const { id } = useParams();
  const isEdit = !!id;

  const [formData, setFormData] = useState<Partial<SystemUser & { password?: string; epfNumber?: string }>>({
    status: 'Active',
    role: currentUserRole === 'super_admin' ? 'admin' : 'clerk1'
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(isEdit);
  const [fetchError, setFetchError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      if (!isEdit) return;
      setIsLoading(true);
      setFetchError(null);
      try {
        const res = await apiFetch(`/api/users/${id}`);
        if (!res.ok) throw new Error('Failed to fetch user details');
        const data = await res.json();
        const normalized = {
          ...data,
          id: data._id || data.id
        };
        setFormData(normalized);
      } catch (err: any) {
        console.error('Failed to load user details:', err);
        setFetchError(err.message || 'Failed to load user details');
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, [id, isEdit]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    if (errors[name]) {
      setErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[name];
        return newErrors;
      });
    }
  };

  const handleEpfChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 5);
    setFormData(prev => ({
      ...prev,
      epfNumber: digitsOnly
    }));
    if (errors.epfNumber) {
      setErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors.epfNumber;
        return newErrors;
      });
    }
  };

  const validate = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.name) newErrors.name = 'Name is required';
    if (!formData.email) newErrors.email = 'Email is required';
    if (!formData.epfNumber) {
      newErrors.epfNumber = 'EPF Number is required';
    } else if (!/^\d{5}$/.test(formData.epfNumber)) {
      newErrors.epfNumber = 'EPF Number must be exactly 5 numeric digits';
    }
    if (!formData.role) newErrors.role = 'Role is required';
    if (!isEdit && !formData.password) newErrors.password = 'Password is required';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (validate()) {
      (async () => {
        try {
          const url = isEdit ? `/api/users/${id}` : '/api/users';
          const method = isEdit ? 'PUT' : 'POST';
          const body = { ...formData } as any;
          Object.keys(body).forEach(k => body[k] === undefined && delete body[k]);
          const res = await apiFetch(url, {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
          });
          if (!res.ok) {
            const err = await res.json().catch(() => ({ message: 'Failed to save user' }));
            setFetchError(err.message || 'Error: Failed to save user records.');
            return;
          }
          navigate(path('/users'));
        } catch (err) {
          console.error(err);
          setFetchError('Error: Failed to save user records due to network error.');
        }
      })();
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-12 h-full">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <span className="ml-3 text-slate-600 font-medium">Loading user details...</span>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-4 mb-6">
        <button onClick={() => navigate(path('/users'))} className="p-2 bg-white/20 hover:bg-white/30 text-white rounded-full transition-colors">
          <ArrowLeft className="w-5 h-5 text-white" />
        </button>
        <div>
          <h2 className="text-2xl font-bold text-white tracking-tight" style={{ textShadow: '0 1px 6px rgba(0,0,0,0.55)' }}>
            {isEdit ? 'Edit System User' : 'Add New System User'}
          </h2>
          <p className="text-white/80 text-sm mt-0.5" style={{ textShadow: '0 1px 4px rgba(0,0,0,0.4)' }}>
            {isEdit ? `Editing ${formData.name}` : 'Provision a new system user profile'}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 md:p-8">
        {fetchError && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 text-red-600 rounded-lg text-sm">
            {fetchError}
          </div>
        )}
        <div className="space-y-6">
          <Input label="Full Name" name="name" value={formData.name || ''} onChange={handleChange} error={errors.name} placeholder="e.g. John Doe" />

          <Input label="Email Address" name="email" type="email" value={formData.email || ''} onChange={handleChange} error={errors.email} placeholder="e.g. john.doe@tec.gov" />

          <Input
            label="EPF Number (5 digits)"
            name="epfNumber"
            type="text"
            maxLength={5}
            value={formData.epfNumber || ''}
            onChange={handleEpfChange}
            error={errors.epfNumber}
            placeholder="e.g. 12345"
          />

          {/* Role options: super_admin can assign all 7 roles; admin can assign ce_com, clerk1, clerk2, clerk3, user, admin */}
          <Select
            label="Role"
            name="role"
            value={formData.role || (currentUserRole === 'super_admin' ? 'super_admin' : 'clerk1')}
            onChange={handleChange}
            error={errors.role}
            options={currentUserRole === 'super_admin' ? [
              { value: 'super_admin', label: 'Super Admin' },
              { value: 'admin', label: 'Admin' },
              { value: 'ce_com', label: 'CE COM' },
              { value: 'clerk1', label: 'Clerk 1' },
              { value: 'clerk2', label: 'Clerk 2' },
              { value: 'clerk3', label: 'Clerk 3' },
              { value: 'procurement', label: 'Procurement' }
            ] : [
              { value: 'admin', label: 'Admin' },
              { value: 'ce_com', label: 'CE COM' },
              { value: 'clerk1', label: 'Clerk 1' },
              { value: 'clerk2', label: 'Clerk 2' },
              { value: 'clerk3', label: 'Clerk 3' },
              { value: 'procurement', label: 'Procurement' }
            ]}
          />

          {!isEdit && <Input label="Password" name="password" type="password" value={formData.password || ''} onChange={handleChange} error={errors.password} placeholder="Enter password" />}

          <Select label="Status" name="status" value={formData.status || 'Active'} onChange={handleChange} options={[{
            value: 'Active',
            label: 'Active'
          }, {
            value: 'Inactive',
            label: 'Inactive'
          }]} />
        </div>

        <div className="flex items-center justify-end gap-4 mt-8 pt-6 border-t border-slate-100">
          <Button type="button" variant="secondary" onClick={() => navigate(path('/users'))}>
            Cancel
          </Button>
          <Button type="submit" leftIcon={<Save className="w-4 h-4" />}>
            {isEdit ? 'Save Changes' : 'Create User'}
          </Button>
        </div>
      </form>
    </div>
  );
}
