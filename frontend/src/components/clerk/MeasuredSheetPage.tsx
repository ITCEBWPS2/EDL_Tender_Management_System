import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  MIN_FIT_SCALE,
  MM_TO_PX,
  computeMeasuredRowHeightPx,
  getTemplateRowBounds
} from '../../config/sheetLayout';

interface MeasuredSheetPageProps {
  sheetType: string;
  rowCount?: number;
  printableWidthPx?: number;
  printableHeightPx?: number;
  zoomScale?: number;
  recomputeKey?: string;
  onOverflowChange?: (overflowing: boolean) => void;
  onScaleChange?: (scale: number) => void;
  onFitMetricsChange?: (metrics: { fitScale: number; maxRowsAtScale1: number; rowHeightMm: number }) => void;
  children: React.ReactNode;
}

export const MeasuredSheetPage: React.FC<MeasuredSheetPageProps> = ({
  sheetType,
  rowCount,
  printableWidthPx = 1078.5,
  printableHeightPx = 749.7,
  zoomScale = 1,
  recomputeKey = '',
  onOverflowChange,
  onScaleChange,
  onFitMetricsChange,
  children
}) => {
  const outerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [fitScale, setFitScale] = useState<number>(1);
  const fitScaleRef = useRef<number>(1);
  const lastOverflowRef = useRef<boolean>(false);
  const lastScaleEmittedRef = useRef<number>(1);
  const lastMaxRowsRef = useRef<number>(0);
  const debounceTimerRef = useRef<number | null>(null);
  const isMeasuringRef = useRef<boolean>(false);

  const bounds = getTemplateRowBounds(sheetType);
  const effectiveRowCount = Math.max(1, rowCount || bounds.defaultRowsPerPage);

  const measureAndFit = () => {
    const el = contentRef.current;
    if (!el || isMeasuringRef.current) return;
    isMeasuringRef.current = true;

    try {
      // 1. Temporarily clear transform/width/height/minHeight so measurements use natural unscaled content pixels
      const prevTransform = el.style.transform;
      const prevWidth = el.style.width;
      const prevHeight = el.style.height;
      const prevMinHeight = el.style.minHeight;
      const innerFlexEl = el.firstElementChild as HTMLElement | null;
      const prevInnerH = innerFlexEl ? innerFlexEl.style.height : '';
      const prevInnerMinH = innerFlexEl ? innerFlexEl.style.minHeight : '';

      el.style.transform = 'none';
      el.style.width = `${printableWidthPx}px`;
      el.style.minHeight = '0';
      el.style.height = 'auto';
      if (innerFlexEl) {
        innerFlexEl.style.height = 'auto';
        innerFlexEl.style.minHeight = '0';
      }

      // 2. Compact long descriptions (max 3 lines at base pt, else step down to >= 9pt)
      const descEls = el.querySelectorAll<HTMLElement>('[data-sheet-desc]');
      descEls.forEach((descEl) => {
        const basePt = Number(descEl.dataset.basePt || 10.5);
        descEl.style.lineHeight = '1.15';
        let currentPt = basePt;
        descEl.style.fontSize = `${currentPt}pt`;

        const computed = window.getComputedStyle(descEl);
        const fontPx = parseFloat(computed.fontSize) || (currentPt * 96) / 72;
        const lhPx = parseFloat(computed.lineHeight) || fontPx * 1.15;

        while (descEl.scrollHeight > lhPx * 3.25 && currentPt > 9) {
          currentPt = Math.max(9, currentPt - 0.5);
          descEl.style.fontSize = `${currentPt}pt`;
        }
      });

      // 2b. Shrink dense item cells (e.g. IT item descriptions: base ~8.5pt down to 6.5pt)
      const shrinkCells = el.querySelectorAll<HTMLElement>('[data-shrink-cell]');
      shrinkCells.forEach((cellEl) => {
        const basePt = Number(cellEl.dataset.basePt || 8.5);
        const minPt = Number(cellEl.dataset.minPt || 6.5);
        const maxLines = Number(cellEl.dataset.maxLines || 3.25);
        cellEl.style.lineHeight = '1.15';
        let currentPt = basePt;
        cellEl.style.fontSize = `${currentPt}pt`;

        const computed = window.getComputedStyle(cellEl);
        const fontPx = parseFloat(computed.fontSize) || (currentPt * 96) / 72;
        const lhPx = parseFloat(computed.lineHeight) || fontPx * 1.15;

        while (cellEl.scrollHeight > lhPx * maxLines && currentPt > minPt) {
          currentPt = Math.max(minPt, currentPt - 0.5);
          cellEl.style.fontSize = `${currentPt}pt`;
        }
      });

      // 3. Measure real rendered heights of header, table head, and footer
      const headerEl = el.querySelector<HTMLElement>('[data-sheet-header]');
      const tableHeadEl = el.querySelector<HTMLElement>('[data-sheet-table-head], table thead');
      const footerEl = el.querySelector<HTMLElement>('[data-sheet-footer]');

      const headerH = headerEl ? headerEl.getBoundingClientRect().height || headerEl.offsetHeight : 0;
      const tableHeadH = tableHeadEl ? tableHeadEl.getBoundingClientRect().height || tableHeadEl.offsetHeight : 0;
      const footerH = footerEl ? footerEl.getBoundingClientRect().height || footerEl.offsetHeight : 0;
      const gapPx = Math.round(4 * MM_TO_PX); // ~15px (4mm) breathing room

      // 4. Shrink rows FIRST before applying uniform scale
      const minPx = bounds.minMm * MM_TO_PX;
      const maxPx = bounds.maxMm * MM_TO_PX;
      const availableForRows = Math.max(0, printableHeightPx - headerH - tableHeadH - footerH - gapPx);
      const maxRowsAtScale1 = minPx > 0 ? Math.max(1, Math.floor(availableForRows / minPx)) : 14;
      const measuredRowH = computeMeasuredRowHeightPx({
        printableHeightPx,
        headerH,
        tableHeadH,
        footerH,
        gapPx,
        rowCount: effectiveRowCount,
        minPx,
        maxPx
      });

      el.style.setProperty('--sheet-row-h', `${measuredRowH.toFixed(1)}px`);
      el.style.setProperty('--bidder-block-height', `${(measuredRowH / MM_TO_PX).toFixed(2)}mm`);

      // Force synchronous layout flush so block td heights reflect the computed row height
      void el.offsetHeight;

      // 4b. Fit long bidder name/address cells inside their full merged block height (shrink down to 6.5pt)
      const bidderShrinkCells = el.querySelectorAll<HTMLElement>('[data-shrink-bidder-cell]');
      bidderShrinkCells.forEach((cellEl) => {
        const basePt = Number(cellEl.dataset.basePt || 9);
        const minPt = Number(cellEl.dataset.minPt || 6.5);
        let currentPt = basePt;
        cellEl.style.fontSize = `${currentPt}pt`;
        const hostTd = cellEl.closest('td');
        const maxH = hostTd ? Math.max(20, hostTd.clientHeight - 4) : 0;
        if (maxH > 0) {
          while (cellEl.scrollHeight > maxH && currentPt > minPt) {
            currentPt = Math.max(minPt, currentPt - 0.5);
            cellEl.style.fontSize = `${currentPt}pt`;
          }
        }
      });

      // Second check on dense item cells against actual measured row height
      shrinkCells.forEach((cellEl) => {
        const minPt = Number(cellEl.dataset.minPt || 6.5);
        let currentPt = parseFloat(cellEl.style.fontSize) || Number(cellEl.dataset.basePt || 8.5);
        const hostTd = cellEl.closest('td');
        const maxH = hostTd ? Math.max(16, hostTd.clientHeight - 4) : 0;
        if (maxH > 0) {
          while (cellEl.scrollHeight > maxH && currentPt > minPt) {
            currentPt = Math.max(minPt, currentPt - 0.5);
            cellEl.style.fontSize = `${currentPt}pt`;
          }
        }
      });

      void el.offsetHeight;

      const sw = el.scrollWidth || printableWidthPx;
      const sh = el.scrollHeight || printableHeightPx;

      const rawScale = Math.min(
        printableWidthPx / Math.max(1, sw),
        printableHeightPx / Math.max(1, sh),
        1
      );

      const nextScale = rawScale < 0.996 ? Math.max(MIN_FIT_SCALE, Number(rawScale.toFixed(3))) : 1;
      const isOverflow = rawScale < MIN_FIT_SCALE - 0.002;

      if (innerFlexEl) {
        innerFlexEl.style.height = prevInnerH;
        innerFlexEl.style.minHeight = prevInnerMinH;
      }

      if (Math.abs(nextScale - fitScaleRef.current) > 0.002) {
        fitScaleRef.current = nextScale;
        setFitScale(nextScale);
      } else {
        // Restore inline transform/width/height/minHeight when React state did not change
        el.style.transform = prevTransform;
        el.style.width = prevWidth;
        el.style.height = prevHeight;
        el.style.minHeight = prevMinHeight;
      }

      if (
        Math.abs(nextScale - lastScaleEmittedRef.current) > 0.002 ||
        maxRowsAtScale1 !== lastMaxRowsRef.current
      ) {
        lastScaleEmittedRef.current = nextScale;
        lastMaxRowsRef.current = maxRowsAtScale1;
        onScaleChange?.(nextScale);
        onFitMetricsChange?.({
          fitScale: nextScale,
          maxRowsAtScale1,
          rowHeightMm: Number((measuredRowH / MM_TO_PX).toFixed(2))
        });
      }

      if (isOverflow !== lastOverflowRef.current) {
        lastOverflowRef.current = isOverflow;
      }
      onOverflowChange?.(isOverflow);
    } finally {
      isMeasuringRef.current = false;
    }
  };

  // Immediate layout pass after structural/template/page dimension changes
  useLayoutEffect(() => {
    measureAndFit();
    // Re-measure after fonts finish loading
    let cancelled = false;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) measureAndFit();
      }).catch(() => {});
    }
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheetType, effectiveRowCount, printableWidthPx, printableHeightPx, zoomScale]);

  // Debounced (100ms) re-measure on description / bidder / column / official changes
  useEffect(() => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = window.setTimeout(() => {
      measureAndFit();
    }, 100);
    return () => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recomputeKey]);

  // Observe content/outer resizes and window resizes
  useEffect(() => {
    const outer = outerRef.current;
    const content = contentRef.current;
    if (!outer || !content) return;

    const handleResize = () => {
      measureAndFit();
    };

    const ro = new ResizeObserver(handleResize);
    ro.observe(outer);
    window.addEventListener('resize', handleResize);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', handleResize);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheetType, effectiveRowCount, printableWidthPx, printableHeightPx]);

  return (
    <div ref={outerRef} className="measured-sheet-outer w-full h-full relative">
      <div
        ref={contentRef}
        className="measured-sheet-content flex flex-col h-full"
        data-fit-scale={fitScale}
        style={{
          width: fitScale < 1 ? `${(100 / fitScale).toFixed(2)}%` : '100%',
          minHeight: fitScale < 1 ? `${(100 / fitScale).toFixed(2)}%` : '100%',
          height: fitScale < 1 ? 'auto' : '100%',
          transform: fitScale < 1 ? `scale(${fitScale})` : 'none',
          transformOrigin: 'top left'
        }}
      >
        {children}
      </div>
    </div>
  );
};
