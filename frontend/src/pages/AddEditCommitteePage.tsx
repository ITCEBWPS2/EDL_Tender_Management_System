import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save, Plus, X } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { DatePicker } from '../components/ui/DatePicker';
import { BidOpeningCommittee, TecStaff } from '../utils/types';
import { apiFetch } from '../utils/api';
import { useRolePath } from '../utils/rolePath';
import { useAuth } from '../context/AuthContext';
import { can } from '../utils/permissions';

export function AddEditCommitteePage() {
  const navigate = useNavigate();
  const { path } = useRolePath();
  const { user } = useAuth();
  const { id } = useParams();
  const isEdit = !!id;

  const isAuthorized = isEdit ? can('edit', user?.role) : can('add', user?.role);

  useEffect(() => {
    if (!isAuthorized) {
      alert('Access Denied: You are not authorized to add or edit committees. 🛑');
      navigate(path('/bid-opening'));
    }
  }, [isAuthorized, navigate, path]);

  const [formData, setFormData] = useState<Partial<BidOpeningCommittee>>({
    status: 'Active',
    additionalMembers: []
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(isEdit);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const [staffList, setStaffList] = useState<TecStaff[]>([]);
  const [newMember, setNewMember] = useState('');

  useEffect(() => {
    const loadStaff = async () => {
      try {
        const res = await apiFetch('/api/staff');
        if (res.ok) setStaffList(await res.json());
      } catch (err) {
        console.error('Failed to load TEC staff:', err);
      }
    };

    const loadCommittee = async () => {
      if (!isEdit) return;
      setIsLoading(true);
      setFetchError(null);
      try {
        const res = await apiFetch(`/api/committees/${id}`);
        if (!res.ok) throw new Error('Failed to fetch committee details');
        const data = await res.json();
        setFormData({
          ...data,
          id: data._id || data.id,
          appointedDate: data.appointedDate ? String(data.appointedDate).slice(0, 10) : ''
        });
      } catch (err: any) {
        console.error('Failed to load committee:', err);
        setFetchError(err.message || 'Failed to load committee details');
      } finally {
        setIsLoading(false);
      }
    };

    loadStaff();
    loadCommittee();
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

  const handleAddMember = () => {
    if (!newMember) return;
    const current = formData.additionalMembers || [];
    if (!current.includes(newMember)) {
      setFormData(prev => ({
        ...prev,
        additionalMembers: [...current, newMember]
      }));
    }
    setNewMember('');
  };

  const handleRemoveMember = (memberToRemove: string) => {
    setFormData(prev => ({
      ...prev,
      additionalMembers: (prev.additionalMembers || []).filter(m => m !== memberToRemove)
    }));
  };

  const validate = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.committeeNumber) newErrors.committeeNumber = 'Committee Number is required';
    if (!formData.member1) newErrors.member1 = 'Chairman is required';
    if (!formData.member2) newErrors.member2 = 'Member 1 is required';
    if (!formData.member3) newErrors.member3 = 'Member 2 is required';
    if (formData.appointedDate && formData.appointedDate.trim() !== '') {
      const d = new Date(formData.appointedDate);
      if (isNaN(d.getTime())) {
        newErrors.appointedDate = 'Invalid date format';
      }
    }
    // No two positions can share the same person
    const filled = [
      formData.member1,
      formData.member2,
      formData.member3,
      formData.member4
    ].filter(Boolean);
    const hasDuplicate = filled.length !== new Set(filled).size;
    if (hasDuplicate) {
      newErrors.member4 = 'The same person cannot be selected in more than one position';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    (async () => {
      try {
        const url = isEdit ? `/api/committees/${id}` : '/api/committees';
        const method = isEdit ? 'PUT' : 'POST';
        const payload = {
          ...formData,
          appointedDate: formData.appointedDate && formData.appointedDate.trim() !== '' ? formData.appointedDate : null
        };
        const res = await apiFetch(url, {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });

        if (!res.ok) {
          const err = await res.json().catch(() => ({ message: 'Failed to save committee' }));
          setFetchError(err.message || 'Failed to save committee details');
          return;
        }
        navigate(path('/bid-opening'));
      } catch (err) {
        console.error(err);
        setFetchError('Failed to save committee details due to network error');
      }
    })();
  };

  const staffOptions = [
    { value: '', label: 'Select Staff Member' },
    ...(staffList.map(s => ({
      value: s.name,
      label: `${s.name}${s.designation ? ` (${s.designation})` : ''}`
    })))
  ];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-12 h-full">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <span className="ml-3 text-slate-600 font-medium">Loading committee details...</span>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-4 mb-6">
        <button onClick={() => navigate(path('/bid-opening'))} className="p-2 bg-white/20 hover:bg-white/30 text-white rounded-full transition-colors">
          <ArrowLeft className="w-5 h-5 text-white" />
        </button>
        <div>
          <h2 className="text-2xl font-bold text-white tracking-tight" style={{ textShadow: '0 1px 6px rgba(0,0,0,0.55)' }}>
            {isEdit ? 'Edit Committee' : 'Add New Committee'}
          </h2>
          <p className="text-white/80 text-sm mt-0.5" style={{ textShadow: '0 1px 4px rgba(0,0,0,0.4)' }}>
            {isEdit ? `Editing ${formData.committeeNumber || 'committee'}` : 'Create a new bid opening committee'}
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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Input label="Committee Number" name="committeeNumber" value={formData.committeeNumber || ''} onChange={handleChange} error={errors.committeeNumber} placeholder="e.g. BEC/2023/001" />

            <DatePicker label="Appointed Date (Optional)" name="appointedDate" value={formData.appointedDate || ''} onChange={handleChange} error={errors.appointedDate} />
          </div>

          <div className="border-t border-slate-100 pt-6">
            <h3 className="text-sm font-semibold text-slate-900 mb-4">
              Committee Members
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Select label="Chairman *" name="member1" value={formData.member1 || ''} onChange={handleChange} error={errors.member1} options={staffOptions} />

              <Select label="Member 1 *" name="member2" value={formData.member2 || ''} onChange={handleChange} error={errors.member2} options={staffOptions} />

              <Select label="Member 2 *" name="member3" value={formData.member3 || ''} onChange={handleChange} error={errors.member3} options={staffOptions} />

              <Select label="Member 3 (Optional)" name="member4" value={formData.member4 || ''} onChange={handleChange} error={errors.member4} options={[
                { value: '', label: 'None (leave empty)' },
                ...(staffList.map(s => ({
                  value: s.name,
                  label: `${s.name}${s.designation ? ` (${s.designation})` : ''}`
                })))
              ]} />
            </div>
          </div>

          <div className="border-t border-slate-100 pt-6">
            <label className="block text-sm font-semibold text-slate-900 mb-1">
              Additional Members (Optional)
            </label>
            <p className="text-xs text-slate-500 mb-4">
              Select and add any supplementary bid evaluation committee members.
            </p>

            <div className="flex gap-2 mb-4">
              <select className="flex-1 h-10 rounded-md border border-slate-300 px-3 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none" value={newMember} onChange={e => setNewMember(e.target.value)}>
                <option value="">Select a member to add</option>
                {staffOptions.filter(o => o.value !== '').map(option => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <Button type="button" onClick={handleAddMember} disabled={!newMember} leftIcon={<Plus className="w-4 h-4" />}>
                Add
              </Button>
            </div>

            {formData.additionalMembers && formData.additionalMembers.length > 0 && (
              <div className="space-y-2">
                {formData.additionalMembers.map((member, index) => (
                  <div key={index} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-200">
                    <span className="text-sm text-slate-700">{member}</span>
                    <button type="button" onClick={() => handleRemoveMember(member)} className="p-1 text-slate-400 hover:text-red-600 transition-colors">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <Select label="Status" name="status" value={formData.status || 'Active'} onChange={handleChange} options={[{
            value: 'Active',
            label: 'Active'
          }, {
            value: 'Inactive',
            label: 'Inactive'
          }]} />
        </div>

        <div className="flex items-center justify-end gap-4 mt-8 pt-6 border-t border-slate-100">
          <Button type="button" variant="secondary" onClick={() => navigate(path('/bid-opening'))}>
            Cancel
          </Button>
          <Button type="submit" leftIcon={<Save className="w-4 h-4" />}>
            {isEdit ? 'Save Changes' : 'Create Committee'}
          </Button>
        </div>
      </form>
    </div>
  );
}
