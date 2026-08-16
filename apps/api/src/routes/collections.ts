import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db/client.ts";
import { cashflows, collections } from "../db/schema.ts";
import { loadAgingRows, summarizeAging } from "../services/aging.ts";
import { moneyPayload } from "../services/inr.ts";
import { findProject, jsonError, todayIso } from "./helpers.ts";

export const collectionRoutes = new Hono();

collectionRoutes.get("/projects/:id/collections", async (c) => {
  const project = await findProject(c.req.param("id"));
  if (!project) return jsonError("Project not found", 404);
  const rows = await loadAgingRows(project.id);
  return c.json({
    collections: rows.map((r) => ({
      ...r,
      dueAmount: moneyPayload(r.dueAmountInr),
      paidAmount: moneyPayload(r.paidAmountInr),
      outstanding: moneyPayload(r.outstandingInr),
    })),
  });
});

collectionRoutes.post("/projects/:id/collections", async (c) => {
  const project = await findProject(c.req.param("id"));
  if (!project) return jsonError("Project not found", 404);
  const body = z
    .object({
      bookingId: z.string(),
      milestoneName: z.string(),
      dueDate: z.string(),
      dueAmountInr: z.number().positive(),
      demandNote: z.string().optional(),
    })
    .safeParse(await c.req.json());
  if (!body.success) return jsonError("Invalid demand");
  const [row] = await db
    .insert(collections)
    .values({
      id: crypto.randomUUID(),
      projectId: project.id,
      bookingId: body.data.bookingId,
      milestoneName: body.data.milestoneName,
      dueDate: body.data.dueDate,
      dueAmountInr: body.data.dueAmountInr,
      paidAmountInr: 0,
      demandNote: body.data.demandNote,
      status: "pending",
    })
    .returning();
  return c.json({ collection: row }, 201);
});

collectionRoutes.post("/collections/:id/pay", async (c) => {
  const body = z
    .object({
      amountInr: z.number().positive().optional(),
      paidOn: z.string().optional(),
    })
    .safeParse(await c.req.json().catch(() => ({})));
  if (!body.success) return jsonError("Invalid payment");

  const [row] = await db.select().from(collections).where(eq(collections.id, c.req.param("id")));
  if (!row) return jsonError("Demand not found", 404);

  const outstanding = Math.max(0, row.dueAmountInr - row.paidAmountInr);
  const pay = Math.min(body.data.amountInr ?? outstanding, outstanding);
  const paidAmountInr = row.paidAmountInr + pay;
  const paidOn = body.data.paidOn ?? todayIso();
  const status = paidAmountInr >= row.dueAmountInr ? "paid" : "partial";

  const [updated] = await db
    .update(collections)
    .set({ paidAmountInr, paidOn, status })
    .where(eq(collections.id, row.id))
    .returning();

  if (pay > 0) {
    await db.insert(cashflows).values({
      id: crypto.randomUUID(),
      projectId: row.projectId,
      period: paidOn.slice(0, 8) + "01",
      kind: "inflow",
      category: "collection",
      amountInr: pay,
      note: `Receipt · ${row.milestoneName}`,
      isActual: true,
    });
  }

  return c.json({ collection: updated, paidInr: pay });
});

collectionRoutes.post("/projects/:id/collections/burst", async (c) => {
  const project = await findProject(c.req.param("id"));
  if (!project) return jsonError("Project not found", 404);
  const body = z
    .object({
      buckets: z.array(z.enum(["0-30", "31-60", "61-90", "90+", "current"])).optional(),
      maxInr: z.number().positive().optional(),
    })
    .safeParse(await c.req.json().catch(() => ({})));
  if (!body.success) return jsonError("Invalid burst");

  const rows = await loadAgingRows(project.id);
  const wanted = new Set(body.data.buckets ?? ["0-30", "31-60"]);
  let remaining = body.data.maxInr ?? Number.POSITIVE_INFINITY;
  const paid: string[] = [];
  let total = 0;
  const today = todayIso();

  for (const row of rows) {
    if (row.outstandingInr <= 0) continue;
    if (!wanted.has(row.bucket as "0-30")) continue;
    const pay = Math.min(row.outstandingInr, remaining);
    if (pay <= 0) break;
    const newPaid = row.paidAmountInr + pay;
    await db
      .update(collections)
      .set({
        paidAmountInr: newPaid,
        paidOn: today,
        status: newPaid >= row.dueAmountInr ? "paid" : "partial",
      })
      .where(eq(collections.id, row.collectionId));
    remaining -= pay;
    total += pay;
    paid.push(row.collectionId);
  }

  if (total > 0) {
    await db.insert(cashflows).values({
      id: crypto.randomUUID(),
      projectId: project.id,
      period: today.slice(0, 8) + "01",
      kind: "inflow",
      category: "collection",
      amountInr: total,
      note: "Collections burst from site office",
      isActual: true,
    });
  }

  const after = summarizeAging(await loadAgingRows(project.id));
  return c.json({
    paidCount: paid.length,
    paidInr: total,
    paid: moneyPayload(total),
    aging: after,
  });
});

collectionRoutes.get("/projects/:id/aging", async (c) => {
  const project = await findProject(c.req.param("id"));
  if (!project) return jsonError("Project not found", 404);
  const rows = await loadAgingRows(project.id);
  const summary = summarizeAging(rows);
  const bucket = c.req.query("bucket");
  const filtered = bucket ? rows.filter((r) => r.bucket === bucket) : rows;
  return c.json({
    projectId: project.id,
    summary: {
      ...summary,
      overdue: moneyPayload(summary.overdueInr),
      buckets: Object.fromEntries(
        Object.entries(summary.buckets).map(([k, v]) => [
          k,
          { ...v, outstanding: moneyPayload(v.outstandingInr) },
        ]),
      ),
    },
    rows: filtered.map((r) => ({
      ...r,
      dueAmount: moneyPayload(r.dueAmountInr),
      outstanding: moneyPayload(r.outstandingInr),
    })),
  });
});

collectionRoutes.get("/aging", async (c) => {
  const rows = await loadAgingRows();
  const summary = summarizeAging(rows);
  const projectIds = [...new Set(rows.map((r) => r.projectId))];
  const projectRows = projectIds.length
    ? await db.select().from((await import("../db/schema.ts")).projects)
    : [];
  const byId = new Map(projectRows.map((p) => [p.id, p]));

  return c.json({
    summary: {
      ...summary,
      overdue: moneyPayload(summary.overdueInr),
      buckets: Object.fromEntries(
        Object.entries(summary.buckets).map(([k, v]) => [
          k,
          { ...v, outstanding: moneyPayload(v.outstandingInr) },
        ]),
      ),
    },
    rows: rows.map((r) => ({
      ...r,
      projectName: byId.get(r.projectId)?.name ?? r.projectId,
      city: byId.get(r.projectId)?.city ?? "",
      dueAmount: moneyPayload(r.dueAmountInr),
      outstanding: moneyPayload(r.outstandingInr),
    })),
  });
});
