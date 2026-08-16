import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db/client.ts";
import { projects, towers } from "../db/schema.ts";
import { projectEconomics } from "../services/ev.ts";
import { moneyPayload } from "../services/inr.ts";
import { findProject, jsonError } from "./helpers.ts";

const createSchema = z.object({
  name: z.string().min(2),
  city: z.string().min(2),
  locality: z.string().min(2),
  code: z.string().min(3).max(24),
  promoter: z.string().optional(),
  status: z.enum(["planning", "construction", "handover", "completed"]).optional(),
  landAreaSqft: z.number().int().nonnegative().optional(),
  saleableSqft: z.number().int().nonnegative().optional(),
  launchDate: z.string(),
  expectedCompletion: z.string(),
  reraId: z.string().optional(),
  notes: z.string().optional(),
});

const updateSchema = createSchema.partial();

export const projectRoutes = new Hono();

projectRoutes.get("/projects", async (c) => {
  const rows = await db.select().from(projects);
  const payload = await Promise.all(
    rows.map(async (p) => {
      const eco = await projectEconomics(p.id);
      return {
        ...p,
        ...eco,
        enterpriseValue: moneyPayload(eco.enterpriseValue),
        collected: moneyPayload(eco.collected),
        overdue: moneyPayload(eco.overdueInr),
        unsoldInventory: moneyPayload(eco.unsoldInventory),
      };
    }),
  );
  payload.sort((a, b) => a.city.localeCompare(b.city));
  return c.json({ projects: payload });
});

projectRoutes.post("/projects", async (c) => {
  const body = createSchema.safeParse(await c.req.json());
  if (!body.success) return jsonError(body.error.issues[0]?.message ?? "Invalid project");
  const id = crypto.randomUUID();
  const now = new Date();
  const [created] = await db
    .insert(projects)
    .values({
      id,
      ...body.data,
      promoter: body.data.promoter ?? "Kalyani Estates",
      status: body.data.status ?? "planning",
      landAreaSqft: body.data.landAreaSqft ?? 0,
      saleableSqft: body.data.saleableSqft ?? 0,
      updatedAt: now,
    })
    .returning();
  return c.json({ project: created }, 201);
});

projectRoutes.get("/projects/:id", async (c) => {
  const project = await findProject(c.req.param("id"));
  if (!project) return jsonError("Project not found", 404);
  const eco = await projectEconomics(project.id);
  const towerRows = await db.select().from(towers).where(eq(towers.projectId, project.id));
  return c.json({
    project: {
      ...project,
      ...eco,
      towers: towerRows,
      enterpriseValue: moneyPayload(eco.enterpriseValue),
      collected: moneyPayload(eco.collected),
      overdue: moneyPayload(eco.overdueInr),
      unsoldInventory: moneyPayload(eco.unsoldInventory),
      soldValue: moneyPayload(eco.soldValue),
      remainingCost: moneyPayload(eco.remainingCost),
      listGdv: moneyPayload(eco.listGdv),
      receivable: moneyPayload(eco.receivable),
    },
  });
});

projectRoutes.patch("/projects/:id", async (c) => {
  const project = await findProject(c.req.param("id"));
  if (!project) return jsonError("Project not found", 404);
  const body = updateSchema.safeParse(await c.req.json());
  if (!body.success) return jsonError(body.error.issues[0]?.message ?? "Invalid update");
  const [updated] = await db
    .update(projects)
    .set({ ...body.data, updatedAt: new Date() })
    .where(eq(projects.id, project.id))
    .returning();
  return c.json({ project: updated });
});

projectRoutes.delete("/projects/:id", async (c) => {
  const project = await findProject(c.req.param("id"));
  if (!project) return jsonError("Project not found", 404);
  await db.delete(projects).where(eq(projects.id, project.id));
  return c.json({ ok: true });
});

projectRoutes.post("/projects/:id/towers", async (c) => {
  const project = await findProject(c.req.param("id"));
  if (!project) return jsonError("Project not found", 404);
  const body = z
    .object({
      name: z.string().min(1),
      floors: z.number().int().positive(),
      unitsPlanned: z.number().int().positive(),
      status: z.string().optional(),
    })
    .safeParse(await c.req.json());
  if (!body.success) return jsonError("Invalid tower");
  const [tower] = await db
    .insert(towers)
    .values({
      id: crypto.randomUUID(),
      projectId: project.id,
      name: body.data.name,
      floors: body.data.floors,
      unitsPlanned: body.data.unitsPlanned,
      status: body.data.status ?? "structure",
    })
    .returning();
  return c.json({ tower }, 201);
});
