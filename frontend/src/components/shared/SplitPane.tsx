import React, { useState, useRef, useEffect } from 'react';

interface SplitPaneProps {
  storageKey?: string;
  defaultLeftPct?: number;
  left: React.ReactNode;
  right: React.ReactNode;
}

export const SplitPane: React.FC<SplitPaneProps> = ({
  storageKey = 'openingSheetSplitPct',
  defaultLeftPct = 40,
  left,
  right
}) => {
  const [leftPct, setLeftPct] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(storageKey));
      if (saved >= 30 && saved <= 70) return saved;
    } catch {
      // ignore
    }
    return defaultLeftPct;
  });

  const [mobileTab, setMobileTab] = useState<'edit' | 'preview'>('edit');
  const [isNarrow, setIsNarrow] = useState<boolean>(
    typeof window !== 'undefined' ? window.innerWidth < 1100 : false
  );

  const containerRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  useEffect(() => {
    const onResize = () => setIsNarrow(window.innerWidth < 1100);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (!draggingRef.current || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const pct = ((e.clientX - rect.left) / rect.width) * 100;
      const clamped = Math.min(70, Math.max(30, pct));
      setLeftPct(clamped);
      try {
        localStorage.setItem(storageKey, String(Math.round(clamped)));
      } catch {
        // ignore
      }
    };
    const onMouseUp = () => {
      draggingRef.current = false;
    };
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [storageKey]);

  if (isNarrow) {
    return (
      <div className="space-y-3">
        <div className="flex gap-2 bg-white/10 p-1 rounded-lg w-fit">
          <button
            type="button"
            onClick={() => setMobileTab('edit')}
            className={`px-4 py-1.5 rounded-md text-xs font-bold ${
              mobileTab === 'edit' ? 'bg-white text-[#8B0A2B]' : 'text-white'
            }`}
          >
            Edit
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('preview')}
            className={`px-4 py-1.5 rounded-md text-xs font-bold ${
              mobileTab === 'preview' ? 'bg-white text-[#8B0A2B]' : 'text-white'
            }`}
          >
            Preview
          </button>
        </div>
        <div>{mobileTab === 'edit' ? left : right}</div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="flex w-full overflow-hidden"
      style={{ height: 'calc(100vh - 130px)' }}
    >
      <div style={{ width: `${leftPct}%` }} className="h-full overflow-y-auto pr-2">
        {left}
      </div>
      <div
        onMouseDown={() => {
          draggingRef.current = true;
        }}
        className="w-2 cursor-col-resize flex items-center justify-center group flex-shrink-0"
        title="Drag to resize"
      >
        <div className="w-1 h-12 rounded-full bg-white/30 group-hover:bg-[#F5B700] transition-colors" />
      </div>
      <div style={{ width: `${100 - leftPct}%` }} className="h-full overflow-y-auto pl-2">
        {right}
      </div>
    </div>
  );
};
