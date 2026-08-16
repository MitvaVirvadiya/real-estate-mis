import { Hono } from "hono";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db/client.ts";
import { cashflows, irrRuns } from "../db/schema.ts";
import { evTrend } from "../services/ev.ts";
import { moneyPayload } from "../services/inr.ts";
import { solveIrr, toMonthlySeries, withForecastInflows } from "../services/irr.ts";
import { findProject, jsonError } from "./helpers.ts";
import { bookings, units } from "../db/schema.ts";
import { loadAgingRows } from "../services/aging.ts";

export const cashflowRoutes = new Hono();

cashflowRoutes.get("/projects/:id/cashflows", async (c) => {
  const project = await findProject(c.req.param("id"));
  if (!project) return jsonError("Project not found", 404);
  const rows = await db.select().from(cashflows).where(eq(cashflows.projectId, project.id));
  rows.sort((a, b) => a.period.localeCompare(b.period));
  return c.json({
    cashflows: rows.map((r) => ({ ...r, amount: moneyPayload(r.amountInr) })),
  });
});

cashflowRoutes.post("/projects/:id/cashflows", async (c) => {
  const project = await findProject(c.req.param("id"));
  if (!project) return jsonError("Project not found", 404);
  const body = z
    .object({
      period: z.string(),
      kind: z.enum(["inflow", "outflow"]),
      category: z.string(),
      amountInr: z.number().positive(),
      note: z.string().optional(),
      isActual: z.boolean().optional(),
    })
    .safeParse(await c.req.json());
  if (!body.success) return jsonError("Invalid cashflow");
  const [row] = await db
    .insert(cashflows)
    .values({
      id: crypto.randomUUID(),
      projectId: project.id,
      ...body.data,
      isActual: body.data.isActual ?? true,
    })
    .returning();
  return c.json({ cashflow: row }, 201);
});

async function projectFlowRows(projectId: string | null) {
  const rows = projectId
    ? await db.select().from(cashflows).where(eq(cashflows.projectId, projectId))
    : await db.select().from(cashflows);

  const aging = await loadAgingRows(projectId ?? undefined);
  const outstanding = aging
    .filter((r) => !projectId || r.projectId === projectId)
    .map((r) => ({ dueDate: r.dueDate, outstandingInr: r.outstandingInr }));

  const unitRows = projectId
    ? await db.select().from(units).where(eq(units.projectId, projectId))
    : await db.select().from(units);
  const bookingRows = projectId
    ? await db.select().from(bookings).where(eq(bookings.projectId, projectId))
    : await db.select().from(bookings);
  const sold = new Set(bookingRows.filter((b) => b.status === "active").map((b) => b.unitId));
  const unsoldInr = unitRows.filter((u) => !sold.has(u.id)).reduce((s, u) => s + u.listPriceInr, 0);

  return withForecastInflows(rows, outstanding, unsoldInr);
}

async function persistIrr(projectId: string | null) {
  const rows = await projectFlowRows(projectId);
  const series = toMonthlySeries(rows);
  const result = solveIrr(series);
  const [saved] = await db
    .insert(irrRuns)
    .values({
      id: crypto.randomUUID(),
      projectId,
      monthlyRate: result.monthlyRate,
      annualRate: result.annualRate,
      npvInr: result.npvInr,
      horizonMonths: result.horizonMonths,
      assumptionNote:
        "Newton–Raphson on monthly NPV. Annual = (1+r_m)^12 − 1. Forecast outflows stay in the series until collected cash is booked as actual inflows.",
      cashflowSnapshot: result.series,
    })
    .returning();
  return { result, saved };
}

cashflowRoutes.get("/projects/:id/irr", async (c) => {
  const project = await findProject(c.req.param("id"));
  if (!project) return jsonError("Project not found", 404);
  const [latest] = await db
    .select()
    .from(irrRuns)
    .where(eq(irrRuns.projectId, project.id))
    .orderBy(desc(irrRuns.ranAt))
    .limit(1);
  const rows = await projectFlowRows(project.id);
  const live = solveIrr(toMonthlySeries(rows));
  return c.json({
    live: {
      ...live,
      annualPct: Number((live.annualRate * 100).toFixed(2)),
      monthlyPct: Number((live.monthlyRate * 100).toFixed(3)),
      npv: moneyPayload(Math.round(live.npvInr)),
    },
    lastRun: latest ?? null,
    formula: {
      npv: "Σ CF_t / (1+r)^t = 0",
      solver: "Newton–Raphson",
      annualize: "(1 + r_monthly)^12 − 1",
    },
  });
});

cashflowRoutes.post("/projects/:id/irr/recalc", async (c) => {
  const project = await findProject(c.req.param("id"));
  if (!project) return jsonError("Project not found", 404);
  const { result, saved } = await persistIrr(project.id);
  return c.json({
    run: saved,
    annualPct: Number((result.annualRate * 100).toFixed(2)),
    monthlyPct: Number((result.monthlyRate * 100).toFixed(3)),
    converged: result.converged,
    npv: moneyPayload(Math.round(result.npvInr)),
  });
});

cashflowRoutes.get("/irr", async (c) => {
  const { result, saved } = await persistIrr(null);
  return c.json({
    run: saved,
    annualPct: Number((result.annualRate * 100).toFixed(2)),
    monthlyPct: Number((result.monthlyRate * 100).toFixed(3)),
    converged: result.converged,
    npv: moneyPayload(Math.round(result.npvInr)),
  });
});

cashflowRoutes.get("/projects/:id/ev-trend", async (c) => {
  const project = await findProject(c.req.param("id"));
  if (!project) return jsonError("Project not found", 404);
  const points = await evTrend(project.id);
  return c.json({
    points: points.map((p) => ({
      ...p,
      ev: moneyPayload(p.evInr),
      inflow: moneyPayload(p.inflowInr),
      outflow: moneyPayload(p.outflowInr),
    })),
  });
});
