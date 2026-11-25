"use client";

import { MotionConfig } from "framer-motion";
import { createContext, useContext, type ReactNode } from "react";
import { useElderMode } from "./elder-mode-context";
import { cn } from "@/lib/utils";

const PortalSurfaceContext = createContext(false);

export const usePatientPortalSurface = () => useContext(PortalSurfaceContext);

export function PortalFrame({ children }: { children: ReactNode }) {
  const { isElderMode } = useElderMode();

  return (
    <PortalSurfaceContext.Provider value={true}>
    <MotionConfig reducedMotion="user">
      <div className={cn("patient-portal", isElderMode && "elder-mode")} dir="rtl">
        {children}
      </div>
    </MotionConfig>
    </PortalSurfaceContext.Provider>
  );
}
