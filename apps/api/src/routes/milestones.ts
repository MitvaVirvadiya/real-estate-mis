import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db/client.ts";
import { milestones, towers } from "../db/schema.ts";
import { findProject, jsonError, todayIso } from "./helpers.ts";

export const milestoneRoutes = new Hono();

export function constructionPct(
  rows: { status: string; percentWeight: number }[],
): number {
  const total = rows.reduce((s, m) => s + m.percentWeight, 0) || 1;
  const done = rows
    .filter((m) => m.status === "complete")
    .reduce((s, m) => s + m.percentWeight, 0);
  const wip = rows
    .filter((m) => m.status === "in_progress")
    .reduce((s, m) => s + m.percentWeight * 0.5, 0);
  return Math.round(((done + wip) / total) * 1000) / 10;
}

milestoneRoutes.get("/projects/:id/milestones", async (c) => {
  const project = await findProject(c.req.param("id"));
  if (!project) return jsonError("Project not found", 404);
  const rows = await db.select().from(milestones).where(eq(milestones.projectId, project.id));
  const towerRows = await db.select().from(towers).where(eq(towers.projectId, project.id));
  rows.sort((a, b) => a.sortOrder - b.sortOrder);
  return c.json({
    milestones: rows,
    towers: towerRows,
    percentComplete: constructionPct(rows),
  });
});

milestoneRoutes.post("/projects/:id/milestones", async (c) => {
  const project = await findProject(c.req.param("id"));
  if (!project) return jsonError("Project not found", 404);
  const body = z
    .object({
      name: z.string(),
      plannedDate: z.string(),
      percentWeight: z.number().int().positive().optional(),
      towerId: z.string().nullable().optional(),
      status: z.string().optional(),
      sortOrder: z.number().int().optional(),
    })
    .safeParse(await c.req.json());
  if (!body.success) return jsonError("Invalid milestone");
  const [row] = await db
    .insert(milestones)
    .values({
      id: crypto.randomUUID(),
      projectId: project.id,
      name: body.data.name,
      plannedDate: body.data.plannedDate,
      percentWeight: body.data.percentWeight ?? 10,
      towerId: body.data.towerId ?? null,
      status: body.data.status ?? "upcoming",
      sortOrder: body.data.sortOrder ?? 0,
    })
    .returning();
  return c.json({ milestone: row }, 201);
});

milestoneRoutes.post("/milestones/:id/complete", async (c) => {
  const [row] = await db.select().from(milestones).where(eq(milestones.id, c.req.param("id")));
  if (!row) return jsonError("Milestone not found", 404);
  const body = z
    .object({ actualDate: z.string().optional() })
    .safeParse(await c.req.json().catch(() => ({})));
  const [updated] = await db
    .update(milestones)
    .set({
      status: "complete",
      actualDate: body.success ? (body.data.actualDate ?? todayIso()) : todayIso(),
    })
    .where(eq(milestones.id, row.id))
    .returning();

  const siblings = await db.select().from(milestones).where(eq(milestones.projectId, row.projectId));
  return c.json({
    milestone: updated,
    percentComplete: constructionPct(siblings.map((m) => (m.id === updated.id ? updated : m))),
  });
});

milestoneRoutes.get("/construction", async (c) => {
  const rows = await db.select().from(milestones);
  const { projects } = await import("../db/schema.ts");
  const projectRows = await db.select().from(projects);
  const grouped = projectRows.map((p) => {
    const list = rows.filter((m) => m.projectId === p.id).sort((a, b) => a.sortOrder - b.sortOrder);
    return {
      project: p,
      milestones: list,
      percentComplete: constructionPct(list),
    };
  });
  return c.json({ sites: grouped });
});
