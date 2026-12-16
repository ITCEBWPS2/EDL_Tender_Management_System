import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save, Plus, X } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Textarea } from '../components/ui/Textarea';
import { Bidder } from '../utils/types';
import { apiFetch } from '../utils/api';
import { useRolePath } from '../utils/rolePath';

const BOOK_CATEGORIES: { code: string; name: string }[] = [
  { code: 'M-01', name: 'MCCB, MCB, ELCB, RCCB, Cutouts, Fuse Links & Bus Bars' },
  { code: 'M-02', name: 'Line Hardware Items' },
  { code: 'M-03', name: 'Electrical Fittings, Street Lamps & Appliances' },
  { code: 'M-04', name: 'Electrical Safety Equipment, Tools & Instruments' },
  { code: 'M-05', name: 'Insulated Copper & Al Cables, Conductors & Binding Wires' },
  { code: 'M-06', name: 'Jointing Kits, Tapes, Bitumen Compound & Solder' },
  { code: 'M-07', name: 'Meter Boxes, Meter Boards & Enclosures' },
  { code: 'M-08', name: 'Stationery' },
  { code: 'M-09', name: 'Supply Tyres & Tubes for Motor Vehicle' },
  { code: 'M-10', name: 'Computers, Printers & Network Accessories' },
  { code: 'M-11', name: 'CCTV, Finger Scanner, Digital Screen & IT Devices' },
  { code: 'S-01', name: 'Man Power Services (Security, Janitorial, Meter Reading)' },
  { code: 'S-02', name: 'Repairing and Servicing of Motor Vehicle' },
  { code: 'S-03', name: 'Printing' },
  { code: 'S-04', name: 'Transport of Poles, Transformers & Materials' },
  { code: 'S-05', name: 'Construction of Civil Works' },
  { code: 'S-06', name: 'Service for Building Repairs and Renovations' },
  { code: 'S-07', name: 'Autocad drafting Services' },
  { code: 'S-08', name: 'Architectural Consultancy & Draughtsman Services' },
  { code: '', name: 'R.C. Poles' },
  { code: '', name: 'Pre-stressed Concrete Poles' },
  { code: '', name: 'Spun Poles' },
  { code: '', name: 'Service Connections' },
  { code: '', name: 'Construction & Maintenance of Electricity Distribution Lines & Sub - Stations' },
  { code: '', name: 'Way leave Clearance MV/LV Distribution Lines' },
  { code: '', name: 'Laying & Maintenance of Electricity Underground Cables (33kv/11kv & LT)' },
  { code: '', name: 'Disconnection and Reconnection Activities of Service Connection' }
];

const AREA_OPTIONS = [
  'Sri Jayawardenepura',
  'Homagama',
  'Horana',
  'Bandaragama',
  'Avissawella'
];

export function AddEditBidderPage() {
  const navigate = useNavigate();
  const { path } = useRolePath();
  const { id } = useParams();
  const isEdit = !!id;

  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [emailsInput, setEmailsInput] = useState('');
  const [phonesInput, setPhonesInput] = useState('');
  const [fax, setFax] = useState('');
  const [registrationNo, setRegistrationNo] = useState('');
  const [notes, setNotes] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<{ code: string; name: string }[]>([]);
  const [selectedAreas, setSelectedAreas] = useState<string[]>([]);
  const [customCat, setCustomCat] = useState('');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(isEdit);
  const [fetchError, setFetchError] = useState<string | null>(null);

  useEffect(() => {
    if (isEdit) {
      (async () => {
        setIsLoading(true);
        setFetchError(null);
        try {
          const res = await apiFetch(`/api/bidders/${id}`);
          if (!res.ok) throw new Error('Failed to fetch supplier details');
          const data: Bidder = await res.json();
          setName(data.name || '');
          setAddress(data.address || '');
          const allEmails = Array.from(
            new Set([data.email, ...(data.emails || []), ...(data.additionalEmails || [])].filter(Boolean))
          );
          setEmailsInput(allEmails.join(', '));
          const allPhones = Array.from(
            new Set([data.contact, data.phone, ...(data.phones || []), ...(data.additionalPhones || [])].filter(Boolean))
          );
          setPhonesInput(allPhones.join(', '));
          setFax(data.fax || '');
          setRegistrationNo(data.registrationNo || '');
          setNotes(data.notes || '');
          setSelectedCategories(Array.isArray(data.categories) ? data.categories : []);
          setSelectedAreas(Array.isArray(data.areas) ? data.areas : []);
        } catch (err: any) {
          console.error('Failed to load supplier', err);
          setFetchError(err.message || 'Failed to load supplier details');
        } finally {
          setIsLoading(false);
        }
      })();
    }
  }, [id, isEdit]);

  const validate = () => {
    const newErrors: Record<string, string> = {};
    const cleanName = name.trim();
    if (!cleanName) {
      newErrors.name = 'Company name is required';
    } else if (/@/.test(cleanName)) {
      newErrors.name = 'Company name cannot be an email address';
    } else if (/^[\d\s\-()+]+$/.test(cleanName)) {
      newErrors.name = 'Company name cannot be only digits or a phone number';
    }

    const emailList = emailsInput
      .split(/[,;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    for (const em of emailList) {
      if (!/^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/.test(em)) {
        newErrors.emails = `Invalid email format: ${em}`;
        break;
      }
    }

    const phoneList = phonesInput
      .split(/[,;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    for (const ph of phoneList) {
      const compact = ph.replace(/[\s\-().]/g, '');
      if (!/^(\+94\d{9}|0094\d{9}|0\d{9}|\+\d{7,15})$/.test(compact)) {
        newErrors.phones = `Invalid phone format "${ph}". Use +94771234567 or 0771234567`;
        break;
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const toggleCategory = (cat: { code: string; name: string }) => {
    const exists = selectedCategories.some(
      (c) => (cat.code ? c.code === cat.code : c.name.toLowerCase() === cat.name.toLowerCase())
    );
    if (exists) {
      setSelectedCategories((prev) =>
        prev.filter((c) => !(cat.code ? c.code === cat.code : c.name.toLowerCase() === cat.name.toLowerCase()))
      );
    } else {
      setSelectedCategories((prev) => [...prev, cat]);
    }
  };

  const handleAddCustomCategory = () => {
    const val = customCat.trim();
    if (!val) return;
    const match = val.match(/^([A-Za-z]-?\d{1,2})\s*[-:]?\s*(.+)$/);
    const cat = match
      ? { code: match[1].toUpperCase(), name: match[2].trim() }
      : { code: '', name: val };
    if (!selectedCategories.some((c) => c.code === cat.code && c.name === cat.name)) {
      setSelectedCategories((prev) => [...prev, cat]);
    }
    setCustomCat('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    (async () => {
      try {
        const emails = emailsInput
          .split(/[,;\n]+/)
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean);
        const phones = phonesInput
          .split(/[,;\n]+/)
          .map((s) => s.trim())
          .filter(Boolean);

        const payload = {
          name: name.trim(),
          address: address.trim(),
          email: emails[0] || '',
          emails,
          additionalEmails: emails.slice(1),
          contact: phones[0] || '',
          phone: phones[0] || '',
          phones,
          additionalPhones: phones.slice(1),
          fax: fax.trim(),
          registrationNo: registrationNo.trim(),
          notes: notes.trim(),
          categories: selectedCategories,
          areas: selectedAreas
        };

        const url = isEdit ? `/api/bidders/${id}` : '/api/bidders';
        const method = isEdit ? 'PUT' : 'POST';
        const res = await apiFetch(url, {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({ message: 'Failed to save' }));
          setErrors({ submit: err.message || 'Failed to save supplier' });
          return;
        }
        navigate(path('/bidders'));
      } catch (err) {
        console.error(err);
        setErrors({ submit: 'Failed to save supplier due to a network error' });
      }
    })();
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-12 h-full">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#8B0A2B]"></div>
        <span className="ml-3 text-slate-600 font-medium">Loading supplier details...</span>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto h-[calc(100vh-140px)] flex flex-col">
      <div className="flex-shrink-0 flex items-center gap-4 mb-5">
        <button
          onClick={() => navigate(path('/bidders'))}
          className="p-2 bg-white/20 hover:bg-white/30 text-white rounded-full transition-colors"
        >
          <ArrowLeft className="w-5 h-5 text-white" />
        </button>
        <div>
          <h2
            className="text-2xl font-bold text-white tracking-tight"
            style={{ textShadow: '0 1px 6px rgba(0,0,0,0.55)' }}
          >
            {isEdit ? 'Edit Supplier' : 'Add New Supplier'}
          </h2>
          <p
            className="text-white/80 text-sm mt-0.5"
            style={{ textShadow: '0 1px 4px rgba(0,0,0,0.4)' }}
          >
            {isEdit ? `Editing ${name}` : 'Create a new supplier / bidder'}
          </p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar">
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 md:p-8 space-y-5"
        >
          {(fetchError || errors.submit) && (
            <div className="p-4 bg-red-50 border border-red-200 text-red-600 rounded-lg text-sm">
              {fetchError || errors.submit}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Company Name"
              name="name"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (errors.name) setErrors((p) => ({ ...p, name: '' }));
              }}
              error={errors.name}
              placeholder="e.g. Marlbo Trading Company"
              required
            />
            <Input
              label="Registration No (Optional)"
              name="registrationNo"
              value={registrationNo}
              onChange={(e) => setRegistrationNo(e.target.value)}
              placeholder="e.g. WPSII-2026-02"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Email Address(es) — separate multiple with commas"
              name="emails"
              value={emailsInput}
              onChange={(e) => {
                setEmailsInput(e.target.value);
                if (errors.emails) setErrors((p) => ({ ...p, emails: '' }));
              }}
              error={errors.emails}
              placeholder="e.g. info@company.lk, sales@company.lk"
            />
            <Input
              label="Contact Number(s) (+94 or 077/011) — separate with commas"
              name="phones"
              value={phonesInput}
              onChange={(e) => {
                setPhonesInput(e.target.value);
                if (errors.phones) setErrors((p) => ({ ...p, phones: '' }));
              }}
              error={errors.phones}
              placeholder="e.g. +94112576999, +94770188626"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Textarea
              label="Address"
              name="address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="No. 24, Abdul Gaffoor Mw, Colombo 03"
              rows={2}
            />
            <div className="space-y-4">
              <Input
                label="Fax Number (Optional)"
                name="fax"
                value={fax}
                onChange={(e) => setFax(e.target.value)}
                placeholder="e.g. +94112577872"
              />
              <Input
                label="Notes (Optional)"
                name="notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Any remarks or email notes"
              />
            </div>
          </div>

          {/* Categories Multi-Select */}
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <label className="text-sm font-semibold text-slate-700">
                Registered Categories ({selectedCategories.length} selected)
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={customCat}
                  onChange={(e) => setCustomCat(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCustomCategory();
                    }
                  }}
                  placeholder="Add custom category (e.g. M-12 Solar)..."
                  className="px-2.5 py-1 text-xs border border-slate-300 rounded-md w-60"
                />
                <button
                  type="button"
                  onClick={handleAddCustomCategory}
                  className="px-2.5 py-1 text-xs font-semibold rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>
              </div>
            </div>

            {selectedCategories.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pb-1">
                {selectedCategories.map((c, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-[#8B0A2B] text-xs font-semibold"
                  >
                    {c.code ? `${c.code}: ${c.name}` : c.name}
                    <button
                      type="button"
                      onClick={() => toggleCategory(c)}
                      className="hover:text-red-900"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 max-h-48 overflow-y-auto p-2.5 bg-slate-50 rounded-lg border border-slate-200">
              {BOOK_CATEGORIES.map((cat, idx) => {
                const checked = selectedCategories.some((c) =>
                  cat.code ? c.code === cat.code : c.name.toLowerCase() === cat.name.toLowerCase()
                );
                return (
                  <label
                    key={idx}
                    className={`flex items-start gap-2 p-1.5 rounded text-xs cursor-pointer transition ${
                      checked ? 'bg-white border border-rose-200 font-medium text-slate-900' : 'hover:bg-white/70 text-slate-700'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleCategory(cat)}
                      className="mt-0.5 accent-[#8B0A2B]"
                    />
                    <span className="leading-tight">
                      {cat.code ? <strong>{cat.code}: </strong> : null}
                      {cat.name}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Areas Multi-Select */}
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <label className="text-sm font-semibold text-slate-700">
              Areas (for Contractor / Service categories)
            </label>
            <div className="flex flex-wrap gap-2">
              {AREA_OPTIONS.map((area) => {
                const checked = selectedAreas.includes(area);
                return (
                  <label
                    key={area}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs cursor-pointer transition ${
                      checked
                        ? 'bg-rose-50 border-[#8B0A2B] text-[#8B0A2B] font-semibold'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setSelectedAreas((prev) =>
                          prev.includes(area) ? prev.filter((a) => a !== area) : [...prev, area]
                        )
                      }
                      className="accent-[#8B0A2B]"
                    />
                    {area}
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-end gap-4 pt-5 border-t border-slate-100">
            <Button type="button" variant="secondary" onClick={() => navigate(path('/bidders'))}>
              Cancel
            </Button>
            <Button type="submit" leftIcon={<Save className="w-4 h-4" />}>
              {isEdit ? 'Save Changes' : 'Create Supplier'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
