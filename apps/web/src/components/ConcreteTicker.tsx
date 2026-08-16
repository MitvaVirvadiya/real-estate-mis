"use client";

import { pickMoney, type Money } from "@/lib/format";
import { useUnit } from "@/lib/unit-context";

export function ConcreteTicker({
  label,
  money,
  aside,
}: {
  label: string;
  money: Money;
  aside?: React.ReactNode;
}) {
  const { unit, setUnit } = useUnit();
  return (
    <section className="ticker" aria-label={label}>
      <div>
        <div className="ticker-label">{label}</div>
        <div className="ticker-value" aria-live="polite">
          {pickMoney(money, unit === "auto" ? "cr" : unit)}
        </div>
      </div>
      <div className="ticker-meta">
        <div className="unit-toggle" role="group" aria-label="Indian unit">
          <button type="button" aria-pressed={unit === "cr"} onClick={() => setUnit("cr")}>
            Cr
          </button>
          <button type="button" aria-pressed={unit === "lakh"} onClick={() => setUnit("lakh")}>
            Lakh
          </button>
        </div>
        {aside}
      </div>
    </section>
  );
}
