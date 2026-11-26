import React, { useState } from 'react';
import { RotateCcw, X, AlertCircle } from 'lucide-react';
import { Button } from '../ui/Button';

export interface ReturnNoteModalProps {
  isOpen: boolean;
  tenderNumber?: string;
  mode?: 'return' | 'reopen';
  currentStage?: string;
  isReopen?: boolean;
  isSubmitting?: boolean;
  onConfirm: (note: string) => void;
  onCancel: () => void;
}

export function ReturnNoteModal({
  isOpen,
  tenderNumber = '',
  mode,
  currentStage,
  isReopen = false,
  isSubmitting = false,
  onConfirm,
  onCancel
}: ReturnNoteModalProps) {
  const isActualReopen = mode === 'reopen' || isReopen || currentStage === 'completed';
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!note.trim()) {
      setError('Please provide a reason / note.');
      return;
    }
    setError(null);
    onConfirm(note.trim());
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-[#FFF6E5] rounded-lg text-[#8B0A2B]">
              <RotateCcw className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {isActualReopen ? 'Reopen Tender Record' : 'Return to Previous Clerk'}
              </h3>
              <p className="text-xs text-slate-500">{tenderNumber}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <p className="text-sm text-slate-600">
            {isActualReopen
              ? 'This will move the record back from Completed to Clerk 3 Pending so further updates can be made.'
              : 'This will return the record to the previous clerk. Please explain what needs correction or addition:'}
          </p>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
              Reason / Instructions <span className="text-red-500">*</span>
            </label>
            <textarea
              rows={4}
              value={note}
              onChange={(e) => {
                setNote(e.target.value);
                if (error) setError(null);
              }}
              placeholder="e.g. Please correct the bank name on the Performance Bond..."
              className="w-full rounded-lg border border-slate-300 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#8B0A2B]"
              autoFocus
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={onCancel}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              isLoading={isSubmitting}
              variant="primary"
            >
              {isReopen ? 'Confirm Reopen' : 'Confirm Return'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
