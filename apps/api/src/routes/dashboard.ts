import { Hono } from "hono";
import { desc } from "drizzle-orm";
import { db } from "../db/client.ts";
import { irrRuns, projects } from "../db/schema.ts";
import { loadAgingRows, summarizeAging } from "../services/aging.ts";
import { evTrend, projectEconomics } from "../services/ev.ts";
import { moneyPayload } from "../services/inr.ts";
import { constructionPct } from "./milestones.ts";
import { milestones } from "../db/schema.ts";

export const dashboardRoutes = new Hono();

dashboardRoutes.get("/dashboard", async (c) => {
  const projectRows = await db.select().from(projects);
  const agingRows = await loadAgingRows();
  const aging = summarizeAging(agingRows);
  const ev = await evTrend(undefined, 14);
  const [latestIrr] = await db.select().from(irrRuns).orderBy(desc(irrRuns.ranAt)).limit(1);
  const allMilestones = await db.select().from(milestones);

  const sites = await Promise.all(
    projectRows.map(async (p) => {
      const eco = await projectEconomics(p.id);
      const siteMs = allMilestones.filter((m) => m.projectId === p.id);
      return {
        ...p,
        ...eco,
        percentComplete: constructionPct(siteMs),
        enterpriseValueInr: eco.enterpriseValue,
        collectedInr: eco.collected,
        enterpriseValue: moneyPayload(eco.enterpriseValue),
        collected: moneyPayload(eco.collected),
        overdue: moneyPayload(eco.overdueInr),
        unsoldInventory: moneyPayload(eco.unsoldInventory),
      };
    }),
  );

  sites.sort((a, b) => b.enterpriseValueInr - a.enterpriseValueInr);

  const portfolioEv = sites.reduce((s, p) => s + p.enterpriseValueInr, 0);
  const portfolioCollected = sites.reduce((s, p) => s + p.collectedInr, 0);
  const portfolioSold = sites.reduce((s, p) => s + p.soldCount, 0);
  const portfolioUnits = sites.reduce((s, p) => s + p.totalUnits, 0);

  return c.json({
    identity: {
      name: "CYANOTYPE",
      promoter: "Kalyani Estates",
      desk: "Site office · monsoon ledger",
    },
    ticker: {
      label: "Portfolio enterprise value",
      ...moneyPayload(portfolioEv),
    },
    totals: {
      projects: sites.length,
      units: portfolioUnits,
      sold: portfolioSold,
      soldPct: portfolioUnits ? portfolioSold / portfolioUnits : 0,
      collected: moneyPayload(portfolioCollected),
      overdue: moneyPayload(aging.overdueInr),
    },
    aging: {
      ...aging,
      overdue: moneyPayload(aging.overdueInr),
      buckets: Object.fromEntries(
        Object.entries(aging.buckets).map(([k, v]) => [
          k,
          { ...v, outstanding: moneyPayload(v.outstandingInr) },
        ]),
      ),
    },
    evTrend: ev.map((p) => ({ ...p, ev: moneyPayload(p.evInr) })),
    sites,
    lastIrr: latestIrr
      ? {
          annualPct: Number((latestIrr.annualRate * 100).toFixed(2)),
          ranAt: latestIrr.ranAt,
          projectId: latestIrr.projectId,
        }
      : null,
  });
});
