"use client";

import { Group } from "@visx/group";
import { scaleBand, scaleLinear } from "@visx/scale";
import { Bar } from "@visx/shape";
import { AxisBottom, AxisLeft } from "@visx/axis";
import { ParentSize } from "@visx/responsive";
import { formatInr } from "@/lib/format";
import { useUnit } from "@/lib/unit-context";
import type { Cashflow } from "@/lib/types";

function monthNet(rows: Cashflow[]) {
  const map = new Map<string, { in: number; out: number }>();
  for (const r of rows) {
    const k = r.period.slice(0, 7);
    const cur = map.get(k) ?? { in: 0, out: 0 };
    if (r.kind === "inflow") cur.in += r.amountInr;
    else cur.out += r.amountInr;
    map.set(k, cur);
  }
  return [...map.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-14)
    .map(([period, v]) => ({ period, ...v }));
}

function Chart({ width, height, data }: { width: number; height: number; data: ReturnType<typeof monthNet> }) {
  const { unit } = useUnit();
  const margin = { top: 12, right: 8, bottom: 28, left: 64 };
  const innerW = Math.max(10, width - margin.left - margin.right);
  const innerH = Math.max(10, height - margin.top - margin.bottom);
  const x = scaleBand({ domain: data.map((d) => d.period), range: [0, innerW], padding: 0.28 });
  const max = Math.max(...data.flatMap((d) => [d.in, d.out]), 1);
  const y = scaleLinear({ domain: [0, max], range: [innerH, 0], nice: true });
  const bw = x.bandwidth();

  return (
    <svg width={width} height={height} role="img" aria-label="Monthly cash in versus out">
      <rect width={width} height={height} fill="#eef6f4" />
      <Group left={margin.left} top={margin.top}>
        {data.map((d) => {
          const left = x(d.period) ?? 0;
          return (
            <Group key={d.period}>
              <Bar x={left} y={y(d.in)} width={bw / 2} height={innerH - y(d.in)} fill="#5ec8e5" />
              <Bar
                x={left + bw / 2}
                y={y(d.out)}
                width={bw / 2}
                height={innerH - y(d.out)}
                fill="#e7d7b1"
              />
            </Group>
          );
        })}
        <AxisBottom
          top={innerH}
          scale={x}
          stroke="#0b1f33"
          tickStroke="#0b1f33"
          tickFormat={(d) => String(d).slice(5)}
          tickLabelProps={() => ({ fill: "#5a6b78", fontSize: 10, textAnchor: "middle" })}
        />
        <AxisLeft
          scale={y}
          numTicks={4}
          stroke="#0b1f33"
          tickStroke="#0b1f33"
          tickFormat={(v) => formatInr(Number(v), unit === "lakh" ? "lakh" : "cr")}
          tickLabelProps={() => ({ fill: "#5a6b78", fontSize: 10, textAnchor: "end", dx: -4 })}
        />
      </Group>
    </svg>
  );
}

export function CashflowChart({ rows }: { rows: Cashflow[] }) {
  const data = monthNet(rows);
  if (data.length === 0) return <p className="muted">No cash movements on this site yet.</p>;
  return (
    <div className="chart-frame" style={{ height: 240 }}>
      <ParentSize>
        {({ width, height }) => (width > 0 ? <Chart width={width} height={height} data={data} /> : null)}
      </ParentSize>
    </div>
  );
}
