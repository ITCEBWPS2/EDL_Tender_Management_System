import React from 'react';
import { Save } from 'lucide-react';
import { Select } from '../ui/Select';
import { Input } from '../ui/Input';
import { Textarea } from '../ui/Textarea';
import { Button } from '../ui/Button';

export interface FormStatusRemarkSectionProps {
  status: string;
  onStatusChange: (value: string) => void;
  statusOptions: Array<{ value: string; label: string }>;
  statusDisabled?: boolean;
  statusError?: string;

  remark: string;
  onRemarkChange: (value: string) => void;
  remarkDisabled?: boolean;
  remarkError?: string;
  remarkPlaceholder?: string;

  finalRemark?: string;
  onFinalRemarkChange?: (value: string) => void;
  finalRemarkDisabled?: boolean;
  finalRemarkError?: string;
  finalRemarkPlaceholder?: string;

  // If true, renders the Final Remark card as well
  showFinalRemark?: boolean;
}

export const FormStatusRemarkSection: React.FC<FormStatusRemarkSectionProps> = ({
  status,
  onStatusChange,
  statusOptions,
  statusDisabled = false,
  statusError,
  remark,
  onRemarkChange,
  remarkDisabled = false,
  remarkError,
  remarkPlaceholder = 'Type a remark...',
  finalRemark = '',
  onFinalRemarkChange,
  finalRemarkDisabled = false,
  finalRemarkError,
  finalRemarkPlaceholder = 'Final remarks and additional notes...',
  showFinalRemark = true
}) => {
  return (
    <div className="space-y-6">
      {/* 1. STATUS + REMARK CARD (one white rounded card, two-column grid) */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 md:p-8 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* LEFT: Status (Dropdown) */}
          <Select
            label="Status"
            name="status"
            value={status}
            onChange={(e) => onStatusChange(e.target.value)}
            options={statusOptions}
            disabled={statusDisabled}
            error={statusError}
          />

          {/* RIGHT: Remark (Type-in Input) */}
          <Input
            label="Remark"
            name="remark"
            placeholder={remarkPlaceholder}
            value={remark}
            onChange={(e) => onRemarkChange(e.target.value)}
            disabled={remarkDisabled}
            error={remarkError}
          />
        </div>
      </div>

      {/* 2. FINAL REMARK CARD (separate white rounded card below) */}
      {showFinalRemark && onFinalRemarkChange && (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 md:p-8">
          <Textarea
            label="Final Remark"
            name="finalRemark"
            value={finalRemark}
            onChange={(e) => onFinalRemarkChange(e.target.value)}
            placeholder={finalRemarkPlaceholder}
            rows={4}
            disabled={finalRemarkDisabled}
            error={finalRemarkError}
          />
        </div>
      )}
    </div>
  );
};

export interface FormActionBarProps {
  onCancel: () => void;
  cancelLabel?: string;
  cancelDisabled?: boolean;

  submitLabel?: string;
  isSubmitting?: boolean;
  submitDisabled?: boolean;
  formId?: string;
  onSubmit?: (e?: React.FormEvent) => void;

  // Workflow submit button
  workflowSubmitLabel?: string;
  onWorkflowSubmit?: () => void;
  isWorkflowSubmitting?: boolean;
  workflowSubmitDisabled?: boolean;

  // Status message on the left (e.g., "All changes saved or up-to-date")
  statusText?: React.ReactNode;
  isDirty?: boolean;

  // Custom secondary/middle action (e.g., "Save This Part")
  secondaryAction?: {
    label: string;
    onClick: () => void;
    disabled?: boolean;
    isLoading?: boolean;
    variant?: 'secondary' | 'outline' | 'ghost';
  };

  // Additional custom actions or view-mode edit buttons
  extraActions?: React.ReactNode;
  hideSubmit?: boolean;
}

export const FormActionBar: React.FC<FormActionBarProps> = ({
  onCancel,
  cancelLabel = 'Cancel',
  cancelDisabled = false,
  submitLabel = 'Save Record',
  isSubmitting = false,
  submitDisabled = false,
  formId,
  onSubmit,
  workflowSubmitLabel,
  onWorkflowSubmit,
  isWorkflowSubmitting = false,
  workflowSubmitDisabled = false,
  statusText,
  isDirty,
  secondaryAction,
  extraActions,
  hideSubmit = false
}) => {
  return (
    <div
      className="sticky bottom-4 z-40 flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl shadow-md border border-slate-200 px-6 py-3.5 bg-white"
    >
      {/* Left: Status text */}
      <div className="text-xs text-slate-500">
        {statusText !== undefined ? (
          statusText
        ) : isDirty !== undefined ? (
          isDirty ? (
            <span className="text-amber-700 font-semibold flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
              Unsaved changes
            </span>
          ) : (
            <span>All changes saved or up-to-date</span>
          )
        ) : null}
      </div>

      {/* Right: Actions */}
      <div className="flex flex-wrap items-center justify-end gap-3">
        <Button
          type="button"
          variant="secondary"
          onClick={onCancel}
          disabled={cancelDisabled || isSubmitting || isWorkflowSubmitting}
        >
          {cancelLabel}
        </Button>

        {secondaryAction && (
          <Button
            type="button"
            variant={secondaryAction.variant || 'outline'}
            onClick={secondaryAction.onClick}
            isLoading={secondaryAction.isLoading}
            disabled={secondaryAction.disabled || isSubmitting || isWorkflowSubmitting}
          >
            {secondaryAction.label}
          </Button>
        )}

        {!hideSubmit && (
          <Button
            type="submit"
            form={formId}
            onClick={onSubmit}
            isLoading={isSubmitting}
            disabled={submitDisabled || isSubmitting || isWorkflowSubmitting}
            leftIcon={<Save className="w-4 h-4" />}
          >
            {submitLabel}
          </Button>
        )}

        {workflowSubmitLabel && onWorkflowSubmit && (
          <Button
            type="button"
            onClick={onWorkflowSubmit}
            isLoading={isWorkflowSubmitting}
            disabled={workflowSubmitDisabled || isSubmitting || isWorkflowSubmitting}
            className="bg-gradient-to-r from-[#8B0A2B] to-[#A50D32] hover:from-[#A50D32] hover:to-[#B8143C] text-white font-bold shadow-md"
          >
            {workflowSubmitLabel}
          </Button>
        )}

        {extraActions}
      </div>
    </div>
  );
};

