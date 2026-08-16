"use client";

import { createContext, useContext, useMemo, useState } from "react";
import type { InrUnit } from "./format";

type Ctx = {
  unit: InrUnit;
  setUnit: (u: InrUnit) => void;
  toggle: () => void;
};

const UnitCtx = createContext<Ctx | null>(null);

export function UnitProvider({ children }: { children: React.ReactNode }) {
  const [unit, setUnit] = useState<InrUnit>("cr");
  const value = useMemo<Ctx>(
    () => ({
      unit,
      setUnit,
      toggle: () => setUnit((u) => (u === "cr" ? "lakh" : "cr")),
    }),
    [unit],
  );
  return <UnitCtx.Provider value={value}>{children}</UnitCtx.Provider>;
}

export function useUnit() {
  const ctx = useContext(UnitCtx);
  if (!ctx) throw new Error("useUnit must be inside UnitProvider");
  return ctx;
}
