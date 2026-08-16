"use client";

import { Group } from "@visx/group";
import { scaleLinear, scalePoint } from "@visx/scale";
import { LinePath, AreaClosed } from "@visx/shape";
import { AxisBottom, AxisLeft } from "@visx/axis";
import { GridRows } from "@visx/grid";
import { curveMonotoneX } from "@visx/curve";
import { ParentSize } from "@visx/responsive";
import { formatInr } from "@/lib/format";
import { useUnit } from "@/lib/unit-context";

type Point = { period: string; evInr: number };

function Chart({ width, height, points }: { width: number; height: number; points: Point[] }) {
  const { unit } = useUnit();
  const margin = { top: 12, right: 12, bottom: 28, left: 64 };
  const innerW = Math.max(10, width - margin.left - margin.right);
  const innerH = Math.max(10, height - margin.top - margin.bottom);
  const x = scalePoint({
    domain: points.map((p) => p.period.slice(0, 7)),
    range: [0, innerW],
    padding: 0.2,
  });
  const max = Math.max(...points.map((p) => p.evInr), 1);
  const y = scaleLinear({ domain: [0, max * 1.08], range: [innerH, 0], nice: true });

  return (
    <svg width={width} height={height} role="img" aria-label="Enterprise value trend">
      <rect width={width} height={height} fill="#eef6f4" />
      <Group left={margin.left} top={margin.top}>
        <GridRows scale={y} width={innerW} stroke="rgba(94,200,229,0.25)" numTicks={4} />
        <AreaClosed
          data={points}
          x={(d) => x(d.period.slice(0, 7)) ?? 0}
          y={(d) => y(d.evInr)}
          yScale={y}
          curve={curveMonotoneX}
          fill="rgba(94,200,229,0.18)"
        />
        <LinePath
          data={points}
          x={(d) => x(d.period.slice(0, 7)) ?? 0}
          y={(d) => y(d.evInr)}
          curve={curveMonotoneX}
          stroke="#157a94"
          strokeWidth={2}
        />
        <AxisBottom
          top={innerH}
          scale={x}
          stroke="#0b1f33"
          tickStroke="#0b1f33"
          tickLabelProps={() => ({ fill: "#5a6b78", fontSize: 10, textAnchor: "middle" })}
          tickFormat={(d) => String(d).slice(5)}
        />
        <AxisLeft
          scale={y}
          stroke="#0b1f33"
          tickStroke="#0b1f33"
          numTicks={4}
          tickFormat={(v) => formatInr(Number(v), unit === "lakh" ? "lakh" : "cr")}
          tickLabelProps={() => ({ fill: "#5a6b78", fontSize: 10, textAnchor: "end", dx: -4 })}
        />
      </Group>
    </svg>
  );
}

export function EvChart({ points }: { points: Point[] }) {
  if (points.length === 0) return <p className="muted">No enterprise-value series yet.</p>;
  return (
    <div className="chart-frame" style={{ height: 240 }}>
      <ParentSize>
        {({ width, height }) =>
          width > 0 ? <Chart width={width} height={height} points={points} /> : null
        }
      </ParentSize>
    </div>
  );
}
