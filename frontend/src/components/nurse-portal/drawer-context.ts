"use client";

import { createContext, useContext } from "react";

type NurseDrawerContextValue = {
  open: () => void;
};

export const NurseDrawerContext = createContext<NurseDrawerContextValue>({
  open: () => {},
});

export function useNurseDrawer() {
  return useContext(NurseDrawerContext);
}
