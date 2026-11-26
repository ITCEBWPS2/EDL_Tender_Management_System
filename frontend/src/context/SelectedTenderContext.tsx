import React, { createContext, useContext, useState, useCallback } from 'react';
import { Record as TmsRecord } from '../utils/types';
import { apiFetch } from '../utils/api';

interface SelectedTenderContextType {
  selectedTender: TmsRecord | null;
  setSelectedTender: (tender: TmsRecord | null | ((prev: TmsRecord | null) => TmsRecord | null)) => void;
  selectTenderById: (id: string) => Promise<TmsRecord | null>;
  clearSelectedTender: () => void;
  isLoadingTender: boolean;
  tenderError: string | null;
}

const STORAGE_KEY = 'ceb_tms_selected_tender';

const SelectedTenderContext = createContext<SelectedTenderContextType | undefined>(undefined);

export function SelectedTenderProvider({ children }: { children: React.ReactNode }) {
  const [selectedTender, setSelectedTenderState] = useState<TmsRecord | null>(() => {
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY) || localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch (err) {
      console.error('Failed to parse saved tender:', err);
      return null;
    }
  });

  const [isLoadingTender, setIsLoadingTender] = useState(false);
  const [tenderError, setTenderError] = useState<string | null>(null);

  const setSelectedTender = useCallback((tender: TmsRecord | null | ((prev: TmsRecord | null) => TmsRecord | null)) => {
    setSelectedTenderState((current) => {
      const nextTender = typeof tender === 'function' ? tender(current) : tender;
      try {
        if (nextTender) {
          const str = JSON.stringify(nextTender);
          sessionStorage.setItem(STORAGE_KEY, str);
          localStorage.setItem(STORAGE_KEY, str);
        } else {
          sessionStorage.removeItem(STORAGE_KEY);
          localStorage.removeItem(STORAGE_KEY);
        }
      } catch (err) {
        console.error('Failed to persist selected tender:', err);
      }
      return nextTender;
    });
    setTenderError(null);
  }, []);

  const clearSelectedTender = useCallback(() => {
    try {
      sessionStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(STORAGE_KEY);
    } catch (err) {
      console.error('Failed to clear storage:', err);
    }
    setSelectedTenderState(null);
    setTenderError(null);
  }, []);

  const selectTenderById = useCallback(async (id: string): Promise<TmsRecord | null> => {
    if (!id) return null;
    setIsLoadingTender(true);
    setTenderError(null);
    try {
      const res = await apiFetch(`/api/records/${id}`);
      if (!res.ok) {
        throw new Error('Failed to load selected tender data');
      }
      const data: TmsRecord = await res.json();
      setSelectedTender(data);
      return data;
    } catch (err: any) {
      console.error('Error in selectTenderById:', err);
      setTenderError(err?.message || 'Failed to load tender');
      return null;
    } finally {
      setIsLoadingTender(false);
    }
  }, [setSelectedTender]);

  return (
    <SelectedTenderContext.Provider
      value={{
        selectedTender,
        setSelectedTender,
        selectTenderById,
        clearSelectedTender,
        isLoadingTender,
        tenderError
      }}
    >
      {children}
    </SelectedTenderContext.Provider>
  );
}

export function useSelectedTender() {
  const context = useContext(SelectedTenderContext);
  if (!context) {
    throw new Error('useSelectedTender must be used within a SelectedTenderProvider');
  }
  return context;
}
