import React, { useState, useEffect } from 'react';
import { ChevronDown, ChevronRight, Save } from 'lucide-react';

export interface AccordionPanelConfig {
  id: string;
  title: string;
  summary?: string;
  status?: 'ok' | 'warning' | 'error';
  icon?: React.ReactNode;
  visible?: boolean;
  content: React.ReactNode;
}

interface SheetDetailsAccordionProps {
  sheetType: string;
  panels: AccordionPanelConfig[];
  hasUnsavedChanges?: boolean;
  isSaving?: boolean;
  onSave?: () => void;
}

export const SheetDetailsAccordion: React.FC<SheetDetailsAccordionProps> = ({
  sheetType,
  panels,
  hasUnsavedChanges = false,
  isSaving = false,
  onSave
}) => {
  const storageKey = `sheetDetailsPanel:${sheetType || 'default'}`;
  const visiblePanels = panels.filter((p) => p.visible !== false);

  const [openId, setOpenId] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved && visiblePanels.some((p) => p.id === saved)) return saved;
    } catch {
      // ignore
    }
    return visiblePanels[0]?.id || '';
  });

  const [expandAll, setExpandAll] = useState(false);

  useEffect(() => {
    if (!expandAll && openId) {
      try {
        localStorage.setItem(storageKey, openId);
      } catch {
        // ignore
      }
    }
  }, [openId, expandAll, storageKey]);

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 flex flex-col max-h-[calc(100vh-140px)] overflow-hidden">
      {/* Sticky Mini Header */}
      <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2 sticky top-0 z-10">
        <div className="flex items-center gap-2">
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
              hasUnsavedChanges
                ? 'bg-amber-100 text-amber-800'
                : 'bg-emerald-100 text-emerald-800'
            }`}
          >
            {hasUnsavedChanges ? 'Unsaved changes' : 'Saved'}
          </span>
          <button
            type="button"
            onClick={() => setExpandAll((e) => !e)}
            className="text-[11px] font-semibold text-slate-600 hover:text-[#8B0A2B] underline"
          >
            {expandAll ? 'Collapse all' : 'Expand all'}
          </button>
        </div>
        {onSave && (
          <button
            type="button"
            disabled={isSaving}
            onClick={onSave}
            className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-semibold bg-[#8B0A2B] text-white hover:bg-[#700822] disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            {isSaving ? 'Saving...' : 'Save'}
          </button>
        )}
      </div>

      {/* Scrollable Panels */}
      <div className="overflow-y-auto divide-y divide-slate-200 flex-1">
        {visiblePanels.map((panel) => {
          const isOpen = expandAll || openId === panel.id;
          const dotColor =
            panel.status === 'error'
              ? 'bg-red-500'
              : panel.status === 'warning'
              ? 'bg-amber-400'
              : 'bg-emerald-500';

          return (
            <div key={panel.id}>
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => {
                  if (expandAll) setExpandAll(false);
                  setOpenId(isOpen && !expandAll ? '' : panel.id);
                }}
                className="w-full min-h-[48px] px-4 py-2 flex items-center justify-between gap-2 text-left hover:bg-slate-50 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8B0A2B]"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {panel.icon && <span className="text-[#8B0A2B] flex-shrink-0">{panel.icon}</span>}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-800 truncate">{panel.title}</span>
                      <span className={`w-2 h-2 rounded-full flex-shrink-0 ${dotColor}`} />
                    </div>
                    {!isOpen && panel.summary && (
                      <p className="text-[11px] text-slate-500 truncate">{panel.summary}</p>
                    )}
                  </div>
                </div>
                {isOpen ? (
                  <ChevronDown className="w-4 h-4 text-slate-400 flex-shrink-0" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-slate-400 flex-shrink-0" />
                )}
              </button>
              {isOpen && <div className="px-4 pb-4 pt-1">{panel.content}</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
};
