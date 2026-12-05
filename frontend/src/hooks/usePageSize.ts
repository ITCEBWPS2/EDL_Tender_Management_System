import { useState, useEffect, useCallback, RefObject } from 'react';

export type PageSizeOption = 'auto' | 10 | 25 | 50 | 100;

export function usePageSize(
  tableKey: string,
  containerRef: RefObject<HTMLDivElement | null>
) {
  const storageKey = `pageSize:${tableKey}`;

  const [option, setOptionState] = useState<PageSizeOption>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved === '10' || saved === '25' || saved === '50' || saved === '100') {
        return Number(saved) as PageSizeOption;
      }
    } catch {
      // ignore storage errors
    }
    return 'auto';
  });

  const [autoSize, setAutoSize] = useState<number>(15);

  const measureAuto = useCallback(() => {
    const el = containerRef.current;
    if (!el || typeof window === 'undefined') return;
    const rect = el.getBoundingClientRect();
    const availableHeight = window.innerHeight - rect.top - 24;
    const thead = el.querySelector('thead');
    const headerH = thead ? thead.getBoundingClientRect().height : 44;
    const footerH = 56;
    const firstRow = el.querySelector('tbody tr');
    const rowH = firstRow ? Math.max(36, firstRow.getBoundingClientRect().height) : 56;
    const fit = Math.floor((availableHeight - headerH - footerH) / rowH);
    setAutoSize(Math.min(100, Math.max(10, fit || 10)));
  }, [containerRef]);

  useEffect(() => {
    if (option !== 'auto') return;
    measureAuto();
    let timer: ReturnType<typeof setTimeout>;
    const onResize = () => {
      clearTimeout(timer);
      timer = setTimeout(measureAuto, 200);
    };
    window.addEventListener('resize', onResize);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', onResize);
    };
  }, [option, measureAuto]);

  const setOption = useCallback(
    (next: PageSizeOption) => {
      setOptionState(next);
      try {
        localStorage.setItem(storageKey, String(next));
      } catch {
        // ignore storage errors
      }
    },
    [storageKey]
  );

  const pageSize = option === 'auto' ? autoSize : option;

  return { option, setOption, pageSize };
}
