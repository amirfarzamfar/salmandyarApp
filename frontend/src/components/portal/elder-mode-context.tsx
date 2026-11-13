"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

interface ElderModeContextValue {
  isElderMode: boolean;
  setIsElderMode: (value: boolean | ((prev: boolean) => boolean)) => void;
  toggleElderMode: () => void;
}

const ElderModeContext = createContext<ElderModeContextValue | undefined>(undefined);

const STORAGE_KEY = "salmandyar-elder-mode";

export function ElderModeProvider({ children }: { children: ReactNode }) {
  const [isElderMode, setIsElderModeState] = useState<boolean>(false);

  // Load from localStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored === "true") {
        setIsElderModeState(true);
      }
    } catch {
      // ignore
    }
  }, []);

  const setIsElderMode = (value: boolean | ((prev: boolean) => boolean)) => {
    setIsElderModeState((prev) => {
      const next = typeof value === "function" ? value(prev) : value;
      try {
        localStorage.setItem(STORAGE_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const toggleElderMode = () => setIsElderMode((prev) => !prev);

  return (
    <ElderModeContext.Provider value={{ isElderMode, setIsElderMode, toggleElderMode }}>
      {children}
    </ElderModeContext.Provider>
  );
}

export function useElderMode() {
  const ctx = useContext(ElderModeContext);
  if (!ctx) {
    throw new Error("useElderMode must be used within ElderModeProvider");
  }
  return ctx;
}
