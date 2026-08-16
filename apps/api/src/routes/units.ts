import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db/client.ts";
import { bookings, units } from "../db/schema.ts";
import { moneyPayload } from "../services/inr.ts";
import { findProject, jsonError, todayIso } from "./helpers.ts";

export const unitRoutes = new Hono();

unitRoutes.get("/projects/:id/units", async (c) => {
  const project = await findProject(c.req.param("id"));
  if (!project) return jsonError("Project not found", 404);
  const rows = await db.select().from(units).where(eq(units.projectId, project.id));
  const bookingRows = await db.select().from(bookings).where(eq(bookings.projectId, project.id));
  const byUnit = new Map(bookingRows.filter((b) => b.status === "active").map((b) => [b.unitId, b]));
  return c.json({
    units: rows
      .sort((a, b) => a.unitNo.localeCompare(b.unitNo, "en", { numeric: true }))
      .map((u) => ({
        ...u,
        listPrice: moneyPayload(u.listPriceInr),
        booking: byUnit.get(u.id)
          ? {
              ...byUnit.get(u.id),
              agreementValue: moneyPayload(byUnit.get(u.id)!.agreementValueInr),
            }
          : null,
      })),
  });
});

unitRoutes.post("/projects/:id/units", async (c) => {
  const project = await findProject(c.req.param("id"));
  if (!project) return jsonError("Project not found", 404);
  const body = z
    .object({
      towerId: z.string(),
      unitNo: z.string(),
      typology: z.string(),
      carpetSqft: z.number().int().positive(),
      saleableSqft: z.number().int().positive(),
      floor: z.number().int().nonnegative(),
      facing: z.string(),
      listPriceInr: z.number().positive(),
      status: z.string().optional(),
    })
    .safeParse(await c.req.json());
  if (!body.success) return jsonError("Invalid unit");
  const [unit] = await db
    .insert(units)
    .values({
      id: crypto.randomUUID(),
      projectId: project.id,
      ...body.data,
      status: body.data.status ?? "unsold",
    })
    .returning();
  return c.json({ unit }, 201);
});

unitRoutes.patch("/units/:id", async (c) => {
  const body = z
    .object({
      listPriceInr: z.number().positive().optional(),
      status: z.string().optional(),
      typology: z.string().optional(),
    })
    .safeParse(await c.req.json());
  if (!body.success) return jsonError("Invalid update");
  const [unit] = await db.update(units).set(body.data).where(eq(units.id, c.req.param("id"))).returning();
  if (!unit) return jsonError("Unit not found", 404);
  return c.json({ unit });
});

unitRoutes.get("/projects/:id/bookings", async (c) => {
  const project = await findProject(c.req.param("id"));
  if (!project) return jsonError("Project not found", 404);
  const rows = await db.select().from(bookings).where(eq(bookings.projectId, project.id));
  return c.json({
    bookings: rows.map((b) => ({ ...b, agreementValue: moneyPayload(b.agreementValueInr) })),
  });
});

unitRoutes.post("/projects/:id/bookings", async (c) => {
  const project = await findProject(c.req.param("id"));
  if (!project) return jsonError("Project not found", 404);
  const body = z
    .object({
      unitId: z.string(),
      buyerName: z.string().min(2),
      buyerPhone: z.string().optional(),
      agreementValueInr: z.number().positive(),
      bookingAmountInr: z.number().nonnegative(),
      brokerName: z.string().optional(),
      bookedOn: z.string().optional(),
    })
    .safeParse(await c.req.json());
  if (!body.success) return jsonError("Invalid booking");

  const [unit] = await db.select().from(units).where(eq(units.id, body.data.unitId));
  if (!unit || unit.projectId !== project.id) return jsonError("Unit not on this project", 404);
  if (unit.status === "booked" || unit.status === "registered") {
    return jsonError("Unit is already booked");
  }

  const bookingId = crypto.randomUUID();
  const bookedOn = body.data.bookedOn ?? todayIso();
  const [booking] = await db
    .insert(bookings)
    .values({
      id: bookingId,
      projectId: project.id,
      unitId: unit.id,
      buyerName: body.data.buyerName,
      buyerPhone: body.data.buyerPhone,
      bookedOn,
      agreementValueInr: body.data.agreementValueInr,
      bookingAmountInr: body.data.bookingAmountInr,
      brokerName: body.data.brokerName,
      status: "active",
    })
    .returning();

  await db.update(units).set({ status: "booked" }).where(eq(units.id, unit.id));
  return c.json({ booking }, 201);
});

unitRoutes.post("/bookings/:id/cancel", async (c) => {
  const [booking] = await db.select().from(bookings).where(eq(bookings.id, c.req.param("id")));
  if (!booking) return jsonError("Booking not found", 404);
  await db.update(bookings).set({ status: "cancelled" }).where(eq(bookings.id, booking.id));
  await db.update(units).set({ status: "unsold" }).where(eq(units.id, booking.unitId));
  return c.json({ ok: true });
});
