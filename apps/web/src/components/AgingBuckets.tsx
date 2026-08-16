"use client";

import { pickMoney } from "@/lib/format";
import { useUnit } from "@/lib/unit-context";
import type { AgingBucket, BucketSummary } from "@/lib/types";

const ORDER: AgingBucket[] = ["0-30", "31-60", "61-90", "90+"];

export function AgingBuckets({
  buckets,
  selected,
  onSelect,
}: {
  buckets: Record<string, BucketSummary>;
  selected?: string | null;
  onSelect?: (bucket: AgingBucket) => void;
}) {
  const { unit } = useUnit();
  const max = Math.max(
    1,
    ...ORDER.map((k) => buckets[k]?.outstandingInr ?? 0),
  );

  return (
    <div className="buckets" role="list">
      {ORDER.map((key) => {
        const b = buckets[key];
        const amt = b?.outstandingInr ?? 0;
        const fill = Math.max(8, Math.round((amt / max) * 78));
        const hot = key === "61-90" || key === "90+";
        return (
          <button
            key={key}
            type="button"
            className={`bucket${hot ? " hot" : ""}`}
            role="listitem"
            aria-pressed={selected === key}
            onClick={() => onSelect?.(key)}
          >
            <div className="bucket-tin">
              <div className="bucket-fill" style={{ height: `${fill}%` }} />
              <div className="bucket-label">{key} days</div>
              <div className="bucket-amt">{b ? pickMoney(b.outstanding, unit) : "₹ 0"}</div>
              <div className="muted" style={{ position: "relative", zIndex: 1 }}>
                {b?.count ?? 0} demands
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}
