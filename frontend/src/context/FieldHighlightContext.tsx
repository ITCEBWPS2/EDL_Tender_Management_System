import React, { createContext, useContext, useState, useRef, useCallback } from 'react';

interface FieldHighlightContextValue {
  activeField: string | null;
  flashField: string | null;
  focusField: (fieldKey: string) => void;
  blurField: () => void;
  triggerFlash: (fieldKey: string) => void;
  isFieldFlashing: (fieldKey: string) => boolean;
}

const FieldHighlightContext = createContext<FieldHighlightContextValue>({
  activeField: null,
  flashField: null,
  focusField: () => {},
  blurField: () => {},
  triggerFlash: () => {},
  isFieldFlashing: () => false
});

export const useFieldHighlight = () => useContext(FieldHighlightContext);

export const FieldHighlightProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeField, setActiveField] = useState<string | null>(null);
  const [flashField, setFlashField] = useState<string | null>(null);
  const blurTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const focusField = useCallback((fieldKey: string) => {
    if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
    setActiveField(fieldKey);
    const el = document.querySelector(`[data-field="${fieldKey}"]`);
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
    }
  }, []);

  const blurField = useCallback(() => {
    if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
    blurTimerRef.current = setTimeout(() => {
      setActiveField(null);
    }, 1500);
  }, []);

  const triggerFlash = useCallback((fieldKey: string) => {
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    setFlashField(fieldKey);
    flashTimerRef.current = setTimeout(() => {
      setFlashField(null);
    }, 600);
  }, []);

  const isFieldFlashing = useCallback(
      (fieldKey: string) => flashField === fieldKey,
      [flashField]
  );

  return (
      <FieldHighlightContext.Provider
          value={{ activeField, flashField, focusField, blurField, triggerFlash, isFieldFlashing }}
      >
        {children}
      </FieldHighlightContext.Provider>
  );
};