import { eq } from "drizzle-orm";
import { db } from "../db/client.ts";
import { bookings, cashflows, collections, units } from "../db/schema.ts";
import { loadAgingRows, summarizeAging } from "./aging.ts";

export async function projectEconomics(projectId: string) {
  const unitRows = await db.select().from(units).where(eq(units.projectId, projectId));
  const bookingRows = await db.select().from(bookings).where(eq(bookings.projectId, projectId));
  const collectionRows = await db.select().from(collections).where(eq(collections.projectId, projectId));
  const flowRows = await db.select().from(cashflows).where(eq(cashflows.projectId, projectId));
  const aging = summarizeAging(await loadAgingRows(projectId));

  const activeBookings = bookingRows.filter((b) => b.status === "active");
  const soldUnitIds = new Set(activeBookings.map((b) => b.unitId));
  const unsold = unitRows.filter((u) => !soldUnitIds.has(u.id) && u.status !== "cancelled");

  const listGdv = unitRows.reduce((s, u) => s + u.listPriceInr, 0);
  const soldValue = activeBookings.reduce((s, b) => s + b.agreementValueInr, 0);
  const unsoldInventory = unsold.reduce((s, u) => s + u.listPriceInr, 0);
  const collected = collectionRows.reduce((s, c) => s + c.paidAmountInr, 0);
  const demanded = collectionRows.reduce((s, c) => s + c.dueAmountInr, 0);
  const receivable = Math.max(0, demanded - collected);

  const remainingCost = flowRows
    .filter((f) => f.kind === "outflow" && !f.isActual)
    .reduce((s, f) => s + f.amountInr, 0);
  const spent = flowRows
    .filter((f) => f.kind === "outflow" && f.isActual)
    .reduce((s, f) => s + f.amountInr, 0);

  const enterpriseValue = collected + receivable + unsoldInventory - remainingCost;

  const soldCount = soldUnitIds.size;
  const totalUnits = unitRows.length;
  const soldPct = totalUnits ? soldCount / totalUnits : 0;

  return {
    totalUnits,
    soldCount,
    unsoldCount: unsold.length,
    soldPct,
    listGdv,
    soldValue,
    unsoldInventory,
    collected,
    demanded,
    receivable,
    remainingCost,
    spent,
    enterpriseValue,
    overdueInr: aging.overdueInr,
    aging,
  };
}

export async function evTrend(projectId?: string, months = 14) {
  const rows = projectId
    ? await db.select().from(cashflows).where(eq(cashflows.projectId, projectId))
    : await db.select().from(cashflows);

  const today = new Date();
  const points: { period: string; evInr: number; inflowInr: number; outflowInr: number; netInr: number }[] = [];

  const economics = projectId
    ? await projectEconomics(projectId)
    : null;

  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - i, 1));
    const period = d.toISOString().slice(0, 10);
    const cutoff = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))
      .toISOString()
      .slice(0, 10);

    const monthRows = rows.filter((r) => r.period >= period && r.period < cutoff);
    const inflowInr = monthRows.filter((r) => r.kind === "inflow").reduce((s, r) => s + r.amountInr, 0);
    const outflowInr = monthRows.filter((r) => r.kind === "outflow").reduce((s, r) => s + r.amountInr, 0);

    const actualToDate = rows.filter((r) => r.isActual && r.period < cutoff);
    const collectedToDate = actualToDate.filter((r) => r.kind === "inflow").reduce((s, r) => s + r.amountInr, 0);
    const remaining = rows
      .filter((r) => r.kind === "outflow" && r.period >= cutoff)
      .reduce((s, r) => s + r.amountInr, 0);

    const inventory = economics ? economics.unsoldInventory : 0;
    const receivable = economics ? economics.receivable : 0;
    const evInr = collectedToDate + receivable + inventory - remaining;

    points.push({
      period,
      evInr,
      inflowInr,
      outflowInr,
      netInr: inflowInr - outflowInr,
    });
  }

  return points;
}
