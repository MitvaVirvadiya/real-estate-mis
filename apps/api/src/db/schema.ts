import { relations } from "drizzle-orm";
import {
  bigint,
  boolean,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const projects = pgTable("projects", {
  id: text("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  city: text("city").notNull(),
  locality: text("locality").notNull(),
  promoter: text("promoter").notNull().default("Kalyani Estates"),
  status: text("status").notNull().default("construction"),
  landAreaSqft: integer("land_area_sqft").notNull().default(0),
  saleableSqft: integer("saleable_sqft").notNull().default(0),
  launchDate: date("launch_date").notNull(),
  expectedCompletion: date("expected_completion").notNull(),
  reraId: text("rera_id"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const towers = pgTable(
  "towers",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    floors: integer("floors").notNull(),
    unitsPlanned: integer("units_planned").notNull(),
    status: text("status").notNull().default("structure"),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [index("towers_project_idx").on(t.projectId)],
);

export const units = pgTable(
  "units",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
    towerId: text("tower_id").notNull().references(() => towers.id, { onDelete: "cascade" }),
    unitNo: text("unit_no").notNull(),
    typology: text("typology").notNull(),
    carpetSqft: integer("carpet_sqft").notNull(),
    saleableSqft: integer("saleable_sqft").notNull(),
    floor: integer("floor").notNull(),
    facing: text("facing").notNull(),
    listPriceInr: bigint("list_price_inr", { mode: "number" }).notNull(),
    status: text("status").notNull().default("unsold"),
  },
  (t) => [
    uniqueIndex("units_project_no_idx").on(t.projectId, t.unitNo),
    index("units_tower_idx").on(t.towerId),
    index("units_status_idx").on(t.status),
  ],
);

export const bookings = pgTable(
  "bookings",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
    unitId: text("unit_id").notNull().references(() => units.id, { onDelete: "cascade" }),
    buyerName: text("buyer_name").notNull(),
    buyerPhone: text("buyer_phone"),
    bookedOn: date("booked_on").notNull(),
    agreementValueInr: bigint("agreement_value_inr", { mode: "number" }).notNull(),
    bookingAmountInr: bigint("booking_amount_inr", { mode: "number" }).notNull(),
    brokerName: text("broker_name"),
    status: text("status").notNull().default("active"),
  },
  (t) => [
    index("bookings_project_idx").on(t.projectId),
    uniqueIndex("bookings_unit_active_idx").on(t.unitId, t.status),
  ],
);

export const collections = pgTable(
  "collections",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
    bookingId: text("booking_id").notNull().references(() => bookings.id, { onDelete: "cascade" }),
    milestoneName: text("milestone_name").notNull(),
    dueDate: date("due_date").notNull(),
    dueAmountInr: bigint("due_amount_inr", { mode: "number" }).notNull(),
    paidAmountInr: bigint("paid_amount_inr", { mode: "number" }).notNull().default(0),
    paidOn: date("paid_on"),
    demandNote: text("demand_note"),
    status: text("status").notNull().default("pending"),
  },
  (t) => [
    index("collections_project_idx").on(t.projectId),
    index("collections_booking_idx").on(t.bookingId),
    index("collections_due_idx").on(t.dueDate),
  ],
);

export const milestones = pgTable(
  "milestones",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
    towerId: text("tower_id").references(() => towers.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    plannedDate: date("planned_date").notNull(),
    actualDate: date("actual_date"),
    percentWeight: integer("percent_weight").notNull().default(10),
    status: text("status").notNull().default("upcoming"),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [index("milestones_project_idx").on(t.projectId)],
);

export const cashflows = pgTable(
  "cashflows",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
    period: date("period").notNull(),
    kind: text("kind").notNull(),
    category: text("category").notNull(),
    amountInr: bigint("amount_inr", { mode: "number" }).notNull(),
    note: text("note"),
    isActual: boolean("is_actual").notNull().default(true),
  },
  (t) => [index("cashflows_project_period_idx").on(t.projectId, t.period)],
);

export const irrRuns = pgTable(
  "irr_runs",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id").references(() => projects.id, { onDelete: "cascade" }),
    ranAt: timestamp("ran_at", { withTimezone: true }).notNull().defaultNow(),
    monthlyRate: doublePrecision("monthly_rate").notNull(),
    annualRate: doublePrecision("annual_rate").notNull(),
    npvInr: doublePrecision("npv_inr").notNull(),
    horizonMonths: integer("horizon_months").notNull(),
    assumptionNote: text("assumption_note"),
    cashflowSnapshot: jsonb("cashflow_snapshot").$type<{ t: number; amount: number; period: string }[]>(),
  },
  (t) => [index("irr_runs_project_idx").on(t.projectId)],
);

export const projectsRelations = relations(projects, ({ many }) => ({
  towers: many(towers),
  units: many(units),
  bookings: many(bookings),
  collections: many(collections),
  milestones: many(milestones),
  cashflows: many(cashflows),
  irrRuns: many(irrRuns),
}));

export const towersRelations = relations(towers, ({ one, many }) => ({
  project: one(projects, { fields: [towers.projectId], references: [projects.id] }),
  units: many(units),
  milestones: many(milestones),
}));

export const unitsRelations = relations(units, ({ one, many }) => ({
  project: one(projects, { fields: [units.projectId], references: [projects.id] }),
  tower: one(towers, { fields: [units.towerId], references: [towers.id] }),
  bookings: many(bookings),
}));

export const bookingsRelations = relations(bookings, ({ one, many }) => ({
  project: one(projects, { fields: [bookings.projectId], references: [projects.id] }),
  unit: one(units, { fields: [bookings.unitId], references: [units.id] }),
  collections: many(collections),
}));

export const collectionsRelations = relations(collections, ({ one }) => ({
  project: one(projects, { fields: [collections.projectId], references: [projects.id] }),
  booking: one(bookings, { fields: [collections.bookingId], references: [bookings.id] }),
}));

export const milestonesRelations = relations(milestones, ({ one }) => ({
  project: one(projects, { fields: [milestones.projectId], references: [projects.id] }),
  tower: one(towers, { fields: [milestones.towerId], references: [towers.id] }),
}));

export const cashflowsRelations = relations(cashflows, ({ one }) => ({
  project: one(projects, { fields: [cashflows.projectId], references: [projects.id] }),
}));

export const irrRunsRelations = relations(irrRuns, ({ one }) => ({
  project: one(projects, { fields: [irrRuns.projectId], references: [projects.id] }),
}));
