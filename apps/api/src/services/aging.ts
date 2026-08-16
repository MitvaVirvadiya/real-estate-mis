import { and, eq, sql } from "drizzle-orm";
import { db } from "../db/client.ts";
import { bookings, collections, units } from "../db/schema.ts";

export const AGING_BUCKETS = ["0-30", "31-60", "61-90", "90+"] as const;
export type AgingBucket = (typeof AGING_BUCKETS)[number];

export function bucketForDays(daysOverdue: number): AgingBucket | "current" {
  if (daysOverdue <= 0) return "current";
  if (daysOverdue <= 30) return "0-30";
  if (daysOverdue <= 60) return "31-60";
  if (daysOverdue <= 90) return "61-90";
  return "90+";
}

export function daysBetween(from: string, to: Date): number {
  const a = new Date(`${from}T00:00:00Z`);
  const ms = to.getTime() - a.getTime();
  return Math.floor(ms / 86_400_000);
}

export type AgingRow = {
  collectionId: string;
  projectId: string;
  bookingId: string;
  buyerName: string;
  unitNo: string;
  milestoneName: string;
  dueDate: string;
  dueAmountInr: number;
  paidAmountInr: number;
  outstandingInr: number;
  daysOverdue: number;
  bucket: AgingBucket | "current";
  status: string;
};

export async function loadAgingRows(projectId?: string): Promise<AgingRow[]> {
  const today = new Date();
  const filters = projectId ? eq(collections.projectId, projectId) : undefined;

  const rows = await db
    .select({
      collectionId: collections.id,
      projectId: collections.projectId,
      bookingId: collections.bookingId,
      buyerName: bookings.buyerName,
      unitNo: units.unitNo,
      milestoneName: collections.milestoneName,
      dueDate: collections.dueDate,
      dueAmountInr: collections.dueAmountInr,
      paidAmountInr: collections.paidAmountInr,
      status: collections.status,
      bookingStatus: bookings.status,
    })
    .from(collections)
    .innerJoin(bookings, eq(collections.bookingId, bookings.id))
    .innerJoin(units, eq(bookings.unitId, units.id))
    .where(
      filters
        ? and(filters, sql`${bookings.status} = 'active'`)
        : sql`${bookings.status} = 'active'`,
    );

  return rows.map((r) => {
    const outstanding = Math.max(0, r.dueAmountInr - r.paidAmountInr);
    const daysOverdue = outstanding > 0 ? daysBetween(r.dueDate, today) : 0;
    return {
      collectionId: r.collectionId,
      projectId: r.projectId,
      bookingId: r.bookingId,
      buyerName: r.buyerName,
      unitNo: r.unitNo,
      milestoneName: r.milestoneName,
      dueDate: r.dueDate,
      dueAmountInr: r.dueAmountInr,
      paidAmountInr: r.paidAmountInr,
      outstandingInr: outstanding,
      daysOverdue: Math.max(0, daysOverdue),
      bucket: outstanding > 0 ? bucketForDays(daysOverdue) : "current",
      status: r.status,
    };
  });
}

export function summarizeAging(rows: AgingRow[]) {
  const empty = () => ({ count: 0, outstandingInr: 0 });
  const buckets: Record<AgingBucket | "current", { count: number; outstandingInr: number }> = {
    current: empty(),
    "0-30": empty(),
    "31-60": empty(),
    "61-90": empty(),
    "90+": empty(),
  };
  let overdueInr = 0;
  for (const row of rows) {
    if (row.outstandingInr <= 0) continue;
    buckets[row.bucket].count += 1;
    buckets[row.bucket].outstandingInr += row.outstandingInr;
    if (row.bucket !== "current") overdueInr += row.outstandingInr;
  }
  return { buckets, overdueInr };
}
