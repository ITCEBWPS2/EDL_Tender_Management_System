import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Textarea } from '../components/ui/Textarea';
import { Department } from '../utils/types';
import { apiFetch } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { useRolePath } from '../utils/rolePath';
import { can } from '../utils/permissions';

export function AddEditDepartmentPage() {
  const navigate = useNavigate();
  const { path } = useRolePath();
  const { user } = useAuth();
  const { id } = useParams();
  const isEdit = !!id;

  const [formData, setFormData] = useState<Partial<Department>>({
    status: 'Active'
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(isEdit);

  const isAuthorized = isEdit ? can('edit', user?.role) : can('add', user?.role);

  // Enforce access guard for this page
  useEffect(() => {
    if (!isAuthorized) {
      alert('Access Denied: You are not authorized to add or edit units. 🛑');
      navigate(path('/departments'));
    }
  }, [isAuthorized, navigate, path]);

  // Load existing unit data if in edit mode
  useEffect(() => {
    if (isEdit && isAuthorized) {
      (async () => {
        setIsLoading(true);
        try {
          const res = await apiFetch(`/api/departments/${id}`);
          if (res.ok) {
            const data = await res.json();
            setFormData({ ...data, id: data._id || data.id });
          } else {
            setErrors({ submit: 'Failed to load unit details from server' });
          }
        } catch (err: any) {
          console.error('Failed to load unit details:', err);
          setErrors({ submit: err.message || 'Failed to load unit details' });
        } finally {
          setIsLoading(false);
        }
      })();
    }
  }, [id, isEdit, isAuthorized]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Validation removed as per user request
    (async () => {
      try {
        const url = isEdit ? `/api/departments/${id}` : '/api/departments';
        const method = isEdit ? 'PUT' : 'POST';
        const res = await apiFetch(url, {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(formData)
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({ message: 'Failed to save unit details' }));
          setErrors({ submit: err.message || 'Error: Failed to save unit details.' });
          return;
        }
        navigate(path('/departments'));
      } catch (err) {
        console.error(err);
        alert('Error: Failed to save unit details.');
      }
    })();
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-12 h-full">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <span className="ml-3 text-slate-600 font-medium">Loading unit details...</span>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto h-[calc(100vh-140px)] flex flex-col">
      <div className="flex-shrink-0 flex items-center gap-4 mb-6">
        <button onClick={() => navigate(path('/departments'))} className="p-2 bg-white/20 hover:bg-white/30 text-white rounded-full transition-colors">
          <ArrowLeft className="w-5 h-5 text-white" />
        </button>
        <div>
          <h2 className="text-2xl font-bold text-white tracking-tight" style={{ textShadow: '0 1px 6px rgba(0,0,0,0.55)' }}>
            {isEdit ? 'Edit Unit' : 'Add New Unit'}
          </h2>
          <p className="text-white/80 text-sm mt-0.5" style={{ textShadow: '0 1px 4px rgba(0,0,0,0.4)' }}>
            {isEdit ? `Editing ${formData.name || 'unit details'}` : 'Create a new organizational unit'}
          </p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar">
        <form id="deptForm" onSubmit={handleSubmit} className="space-y-6 pb-24">
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-8 space-y-6">
            {errors.submit && (
              <div className="p-4 bg-red-50 border border-red-200 text-red-600 rounded-lg text-sm mb-4">
                {errors.submit}
              </div>
            )}

            <div className="flex items-center gap-2 text-[#bd5d2a] mb-2">
              <div className="w-1.5 h-6 bg-[#bd5d2a] rounded-full" />
              <h3 className="font-bold text-lg">Unit Details</h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Input label="Unit Name" name="name" value={formData.name || ''} onChange={handleChange} placeholder="e.g. CECOM" />
              <Input label="Unit Code" name="code" value={formData.code || ''} onChange={handleChange} placeholder="e.g. CECOM" />
            </div>

            <Textarea label="Description" name="description" value={formData.description || ''} onChange={handleChange} placeholder="Detailed description..." rows={3} />
            <Input label="Head of Unit" name="headOfDepartment" value={formData.headOfDepartment || ''} onChange={handleChange} placeholder="e.g. Mr. John Doe" />

            <Select label="Status" name="status" value={formData.status || 'Active'} onChange={handleChange} options={[{
                value: 'Active',
                label: 'Active'
              }, {
                value: 'Inactive',
                label: 'Inactive'
              }]} />
          </div>

          {/* Sticky Actions */}
          <div className="sticky bottom-0 z-30 mt-8 flex items-center justify-end gap-4 bg-white/95 backdrop-blur-md rounded-xl shadow-lg border border-slate-200 p-6 ring-1 ring-slate-100">
            <Button type="button" variant="secondary" onClick={() => navigate(path('/departments'))}>
              Cancel
            </Button>
            <Button type="submit" leftIcon={<Save className="w-4 h-4" />}>
              Save Unit
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
