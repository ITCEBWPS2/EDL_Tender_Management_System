import React, { useRef } from 'react';

export interface PillTabItem {
  key: string;
  label: string;
  icon?: React.ReactNode;
  badge?: number | string | null;
}

export interface PillTabsProps {
  tabs: PillTabItem[];
  activeKey: string;
  onChange: (key: string) => void;
  className?: string;
  tabClassName?: string;
}

export function PillTabs({
  tabs,
  activeKey,
  onChange,
  className = '',
  tabClassName = ''
}: PillTabsProps) {
  const tabListRef = useRef<HTMLDivElement>(null);

  const handleKeyDown = (e: React.KeyboardEvent, currentIndex: number) => {
    let nextIndex = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      nextIndex = (currentIndex + 1) % tabs.length;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    } else if (e.key === 'Home') {
      e.preventDefault();
      nextIndex = 0;
    } else if (e.key === 'End') {
      e.preventDefault();
      nextIndex = tabs.length - 1;
    }

    if (nextIndex >= 0) {
      const nextTab = tabs[nextIndex];
      onChange(nextTab.key);
      const buttons = tabListRef.current?.querySelectorAll<HTMLButtonElement>('button[role="tab"]');
      buttons?.[nextIndex]?.focus();
    }
  };

  return (
    <div
      ref={tabListRef}
      role="tablist"
      aria-orientation="horizontal"
      className={`bg-white rounded-2xl shadow-sm border border-slate-200/90 p-2.5 sm:p-3 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden ${className}`}
    >
      <div className="flex items-center gap-2 whitespace-nowrap min-w-max">
        {tabs.map((tab, idx) => {
          const isActive = activeKey === tab.key;
          const hasBadge = tab.badge !== undefined && tab.badge !== null && tab.badge !== '' && tab.badge !== 0;

          return (
            <button
              key={tab.key}
              role="tab"
              type="button"
              id={`pill-tab-${tab.key}`}
              aria-selected={isActive}
              aria-controls={`pill-tabpanel-${tab.key}`}
              tabIndex={isActive ? 0 : -1}
              onClick={() => onChange(tab.key)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              className={`flex items-center gap-2 h-10 px-4 sm:px-5 rounded-xl text-sm font-bold transition-all select-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#F5B700] focus:ring-offset-1 ${
                isActive
                  ? 'bg-gradient-to-r from-[#8B0A2B] to-[#A50D32] text-white shadow-md shadow-[#8B0A2B]/20'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 active:bg-slate-200/60'
              } ${tabClassName}`}
            >
              {tab.icon && (
                <span className={`shrink-0 ${isActive ? 'text-white' : 'text-slate-500'}`}>
                  {tab.icon}
                </span>
              )}

              <span>{tab.label}</span>

              {hasBadge && (
                <span
                  className={`px-2 py-0.5 rounded-full text-xs font-bold transition-colors ${
                    isActive
                      ? 'bg-white text-[#8B0A2B] shadow-xs'
                      : 'bg-[#FFF1C2] text-[#7A5600] border border-[#FFE08A]'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default PillTabs;
