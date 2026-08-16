import { db, client } from "./db/client.ts";
import {
  bookings,
  cashflows,
  collections,
  irrRuns,
  milestones,
  projects,
  towers,
  units,
} from "./db/schema.ts";
import { solveIrr, toMonthlySeries, withForecastInflows } from "./services/irr.ts";
import { formatInr } from "./services/inr.ts";

const CR = 1_00_00_000;

function addMonths(iso: string, months: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.toISOString().slice(0, 10);
}

function monthStart(iso: string): string {
  return `${iso.slice(0, 7)}-01`;
}

function rupees(cr: number): number {
  return Math.round(cr * CR);
}

type SeedProject = {
  id: string;
  code: string;
  name: string;
  city: string;
  locality: string;
  status: string;
  landAreaSqft: number;
  saleableSqft: number;
  launchDate: string;
  expectedCompletion: string;
  reraId: string;
  notes: string;
};

const SITES: SeedProject[] = [
  {
    id: "prj-kal-pun-01",
    code: "KAL-PUN-01",
    name: "Kalyani Riverside",
    city: "Pune",
    locality: "Baner",
    status: "construction",
    landAreaSqft: 186000,
    saleableSqft: 312000,
    launchDate: "2024-02-14",
    expectedCompletion: "2027-03-31",
    reraId: "P52100034821",
    notes: "Mula river edge. Godavari + Krishna. Demo desk for collections and IRR.",
  },
  {
    id: "prj-kal-hyd-01",
    code: "KAL-HYD-01",
    name: "Charminar Heights",
    city: "Hyderabad",
    locality: "Gachibowli",
    status: "construction",
    landAreaSqft: 142000,
    saleableSqft: 268000,
    launchDate: "2023-11-01",
    expectedCompletion: "2026-12-15",
    reraId: "P02400004712",
    notes: "IT corridor. Fast sales velocity, slab cycle on Tower Niloufer.",
  },
  {
    id: "prj-kal-amd-01",
    code: "KAL-AMD-01",
    name: "Sabarmati Quay",
    city: "Ahmedabad",
    locality: "SG Highway",
    status: "planning",
    landAreaSqft: 210000,
    saleableSqft: 198000,
    launchDate: "2025-08-20",
    expectedCompletion: "2028-06-30",
    reraId: "PR/GJ/AHMEDABAD/AHMEDABAD CITY/AUDA/RAA12345/200825",
    notes: "Early excavation. Heavy unsold; land already paid.",
  },
  {
    id: "prj-kal-noi-01",
    code: "KAL-NOI-01",
    name: "Yamuna Commons",
    city: "Noida",
    locality: "Sector 150",
    status: "handover",
    landAreaSqft: 98000,
    saleableSqft: 176000,
    launchDate: "2021-09-12",
    expectedCompletion: "2025-11-30",
    reraId: "UPRERAPRJ456123",
    notes: "Fit-out and possession. 90+ dues sit with registry delays.",
  },
];

const BUYERS = [
  ["Anjali Deshpande", "9876501101", "Sane Realty"],
  ["Rohan Kulkarni", "9876501102", "Baner Desk"],
  ["Smita Joshi", "9876501103", "Sane Realty"],
  ["Vivek Patil", "9876501104", "in-house"],
  ["Neha Gokhale", "9876501105", "Kalyani Connect"],
  ["Fatima Qureshi", "9876502201", "Deccan Homes"],
  ["Vikram Reddy", "9876502202", "Gachibowli Brokers"],
  ["Lakshmi Narayan", "9876502203", "in-house"],
  ["Arjun Rao", "9876502204", "Deccan Homes"],
  ["Meera Shah", "9876503301", "SG Desk"],
  ["Ketan Patel", "9876503302", "in-house"],
  ["Riddhi Trivedi", "9876503303", "Sabarmati Associates"],
  ["Aakash Khurana", "9876504401", "Noida Circle"],
  ["Priya Malhotra", "9876504402", "in-house"],
  ["Imran Siddiqui", "9876504403", "Yamuna Brokers"],
  ["Gauri Bhave", "9876501106", "Baner Desk"],
  ["Siddharth Inamdar", "9876501107", "Sane Realty"],
  ["Pallavi More", "9876501108", "Kalyani Connect"],
  ["Harshad Pawar", "9876501109", "in-house"],
  ["Isha Kulkarni", "9876501110", "Baner Desk"],
  ["Aditya Joshi", "9876501111", "Sane Realty"],
  ["Tanvi Shahane", "9876501112", "Kalyani Connect"],
  ["Nitin Kale", "9876501113", "in-house"],
  ["Revati Desai", "9876501114", "Baner Desk"],
  ["Sameer Phadke", "9876501115", "Sane Realty"],
  ["Anushka Gupte", "9876501116", "Kalyani Connect"],
  ["Kiran Salvi", "9876501117", "in-house"],
  ["Pooja Tambe", "9876501118", "Baner Desk"],
  ["Yash Dandekar", "9876501119", "Sane Realty"],
  ["Shreya Kadam", "9876501120", "Kalyani Connect"],
  ["Manish Agarwal", "9876502205", "Deccan Homes"],
  ["Sana Fatima", "9876502206", "Gachibowli Brokers"],
  ["Pradeep Naidu", "9876502207", "in-house"],
  ["Divya Krishnan", "9876502208", "Deccan Homes"],
  ["Rahul Menon", "9876502209", "Gachibowli Brokers"],
  ["Nandini Iyer", "9876502210", "in-house"],
  ["Amit Bansal", "9876504404", "Noida Circle"],
  ["Sneha Kapoor", "9876504405", "Yamuna Brokers"],
  ["Farhan Qureshi", "9876504406", "in-house"],
  ["Ishita Bhatia", "9876504407", "Noida Circle"],
] as const;

const FACINGS = ["east", "west", "north-east", "south"] as const;
const TYPOS = [
  { name: "2 BHK", carpet: 680, saleable: 920, cr: 1.05 },
  { name: "2.5 BHK", carpet: 790, saleable: 1080, cr: 1.28 },
  { name: "3 BHK", carpet: 980, saleable: 1320, cr: 1.72 },
  { name: "3 BHK + study", carpet: 1180, saleable: 1580, cr: 2.18 },
] as const;

function cityPrice(city: string, baseCr: number): number {
  const m = { Pune: 1, Hyderabad: 0.92, Ahmedabad: 0.78, Noida: 0.88 }[city] ?? 1;
  return rupees(baseCr * m);
}

type BuiltUnit = typeof units.$inferInsert;
type BuiltBooking = typeof bookings.$inferInsert;
type BuiltCollection = typeof collections.$inferInsert;

function buildTowerUnits(
  project: SeedProject,
  towerId: string,
  towerName: string,
  floors: number,
  perFloor: number,
  soldFloors: number,
  buyerOffset: number,
): { units: BuiltUnit[]; bookings: BuiltBooking[]; collections: BuiltCollection[] } {
  const outU: BuiltUnit[] = [];
  const outB: BuiltBooking[] = [];
  const outC: BuiltCollection[] = [];
  const prefix = towerName.slice(0, 1).toUpperCase();
  let buyerI = buyerOffset;

  for (let floor = 1; floor <= floors; floor++) {
    for (let i = 1; i <= perFloor; i++) {
      const typo = TYPOS[(floor + i) % TYPOS.length];
      const unitNo = `${prefix}-${floor}${String(i).padStart(2, "0")}`;
      const id = `unt-${project.code.toLowerCase()}-${unitNo.toLowerCase()}`;
      const sold = floor <= soldFloors;
      const list = cityPrice(project.city, typo.cr + floor * 0.015);
      outU.push({
        id,
        projectId: project.id,
        towerId,
        unitNo,
        typology: typo.name,
        carpetSqft: typo.carpet,
        saleableSqft: typo.saleable,
        floor,
        facing: FACINGS[(floor + i) % FACINGS.length],
        listPriceInr: list,
        status: sold ? "booked" : "unsold",
      });
      if (!sold) continue;

      const buyer = BUYERS[buyerI % BUYERS.length];
      buyerI += 1;
      const bookingId = `bkg-${id}`;
      const bookedOn = addMonths(project.launchDate, 1 + (floor % 10));
      const agreement = Math.round(list * 0.97);
      outB.push({
        id: bookingId,
        projectId: project.id,
        unitId: id,
        buyerName: buyer[0],
        buyerPhone: buyer[1],
        bookedOn,
        agreementValueInr: agreement,
        bookingAmountInr: Math.round(agreement * 0.1),
        brokerName: buyer[2],
        status: "active",
      });

      const schedule = scheduleFor(project, floor, i, agreement, bookedOn);
      for (const step of schedule) {
        outC.push({
          id: `col-${bookingId}-${step.key}`,
          projectId: project.id,
          bookingId,
          milestoneName: step.name,
          dueDate: step.due,
          dueAmountInr: step.amount,
          paidAmountInr: step.paid,
          paidOn: step.paid > 0 ? step.paidOn : null,
          demandNote: step.note,
          status: step.paid >= step.amount ? "paid" : step.paid > 0 ? "partial" : "pending",
        });
      }
    }
  }
  return { units: outU, bookings: outB, collections: outC };
}

function scheduleFor(
  project: SeedProject,
  floor: number,
  slot: number,
  agreement: number,
  bookedOn: string,
) {
  const steps = [
    { key: "book", name: "Booking", pct: 0.1, due: bookedOn },
    { key: "agr", name: "Agreement", pct: 0.1, due: addMonths(bookedOn, 1) },
    { key: "pln", name: "Plinth", pct: 0.15, due: addMonths(bookedOn, 4) },
    { key: "slb", name: "Slab cycle", pct: 0.2, due: addMonths(bookedOn, 8) },
    { key: "str", name: "Structure", pct: 0.15, due: addMonths(bookedOn, 14) },
    { key: "fin", name: "Finishing", pct: 0.15, due: addMonths(bookedOn, 20) },
    { key: "pos", name: "Possession", pct: 0.15, due: addMonths(bookedOn, 24) },
  ];

  // Force demo aging on Kalyani Riverside so 61–90 is a physical bucket.
  if (project.code === "KAL-PUN-01") {
    if (floor >= 3 && floor <= 5 && slot === 1) {
      steps[3].due = "2026-05-28"; // ~80 days before 2026-08-16
    } else if (floor === 6 && slot <= 2) {
      steps[3].due = "2026-06-08";
    } else if (floor === 2 && slot === 2) {
      steps[2].due = "2026-07-22"; // 0–30
    } else if (floor === 7 && slot === 1) {
      steps[2].due = "2026-06-30"; // 31–60
    } else if (floor === 4 && slot === 3) {
      steps[5].due = "2026-04-10"; // 90+
    }
  }
  if (project.code === "KAL-NOI-01") {
    steps[6].due = slot % 2 === 0 ? "2026-03-15" : "2026-05-01";
    steps[5].due = "2025-12-01";
  }

  const today = "2026-08-16";
  return steps.map((s, idx) => {
    const amount = Math.round(agreement * s.pct);
    let paid = 0;
    let paidOn: string | null = s.due;
    const overdueDays = Math.floor(
      (new Date(`${today}T00:00:00Z`).getTime() - new Date(`${s.due}T00:00:00Z`).getTime()) /
        86_400_000,
    );

    if (project.code === "KAL-PUN-01" && s.key === "slb" && overdueDays >= 61 && overdueDays <= 90) {
      paid = 0;
      paidOn = null;
    } else if (project.code === "KAL-PUN-01" && s.key === "fin" && overdueDays > 90) {
      paid = 0;
      paidOn = null;
    } else if (project.code === "KAL-NOI-01" && s.key === "pos" && overdueDays > 90) {
      paid = Math.round(amount * 0.15);
      paidOn = addMonths(s.due, 1);
    } else if (s.due > today) {
      paid = 0;
      paidOn = null;
    } else if (overdueDays > 90 && idx >= 5) {
      paid = 0;
      paidOn = null;
    } else if (overdueDays > 30 && idx === 2 && floor % 4 === 0) {
      paid = Math.round(amount * 0.4);
      paidOn = s.due;
    } else {
      paid = amount;
      paidOn = s.due;
    }
    return { ...s, amount, paid, paidOn, note: `${s.name} demand · ${project.locality}` };
  });
}

function siteMilestones(project: SeedProject, towerIds: { id: string; name: string }[]) {
  const recipes: { name: string; months: number; weight: number; status: string }[] =
    project.code === "KAL-PUN-01"
      ? [
          { name: "Excavation", months: 2, weight: 8, status: "complete" },
          { name: "Plinth", months: 5, weight: 10, status: "complete" },
          { name: "Podium", months: 8, weight: 10, status: "complete" },
          { name: "Slab 8", months: 14, weight: 16, status: "in_progress" },
          { name: "Structure top-out", months: 20, weight: 16, status: "upcoming" },
          { name: "MEP + finishing", months: 28, weight: 22, status: "upcoming" },
          { name: "OC / possession", months: 36, weight: 18, status: "upcoming" },
        ]
      : project.code === "KAL-HYD-01"
      ? [
          { name: "Excavation", months: 1, weight: 8, status: "complete" },
          { name: "Plinth", months: 4, weight: 10, status: "complete" },
          { name: "Podium", months: 7, weight: 10, status: "complete" },
          { name: "Slab 14", months: 16, weight: 20, status: "in_progress" },
          { name: "Top-out", months: 22, weight: 14, status: "upcoming" },
          { name: "Finishing", months: 30, weight: 20, status: "upcoming" },
          { name: "OC / possession", months: 36, weight: 18, status: "upcoming" },
        ]
      : project.code === "KAL-AMD-01"
      ? [
          { name: "Approvals", months: 0, weight: 12, status: "complete" },
          { name: "Excavation", months: 2, weight: 10, status: "in_progress" },
          { name: "Plinth", months: 6, weight: 12, status: "upcoming" },
          { name: "Podium", months: 10, weight: 12, status: "upcoming" },
          { name: "Structure", months: 20, weight: 24, status: "upcoming" },
          { name: "Finishing", months: 30, weight: 18, status: "upcoming" },
          { name: "OC / possession", months: 36, weight: 12, status: "upcoming" },
        ]
      : [
          { name: "Excavation", months: 2, weight: 8, status: "complete" },
          { name: "Plinth", months: 6, weight: 10, status: "complete" },
          { name: "Structure", months: 18, weight: 24, status: "complete" },
          { name: "Finishing", months: 30, weight: 22, status: "complete" },
          { name: "OC", months: 40, weight: 16, status: "complete" },
          { name: "Handover / fit-out", months: 44, weight: 12, status: "in_progress" },
          { name: "Defect liability", months: 56, weight: 8, status: "upcoming" },
        ];

  const rows: (typeof milestones.$inferInsert)[] = [];
  let order = 0;
  for (const tw of towerIds) {
    for (const rec of recipes) {
      const planned = addMonths(project.launchDate, rec.months);
      rows.push({
        id: `ms-${project.code.toLowerCase()}-${tw.id.slice(-8)}-${order}`,
        projectId: project.id,
        towerId: tw.id,
        name: `${tw.name} · ${rec.name}`,
        plannedDate: planned,
        actualDate: rec.status === "complete" ? addMonths(planned, rec.status === "complete" ? 0 : 0) : null,
        percentWeight: rec.weight,
        status: rec.status,
        sortOrder: order,
      });
      order += 1;
    }
  }
  return rows;
}

function siteCashflows(
  project: SeedProject,
  collectionRows: BuiltCollection[],
  gdvInr: number,
): (typeof cashflows.$inferInsert)[] {
  const rows: (typeof cashflows.$inferInsert)[] = [];
  const landInr = Math.round(gdvInr * 0.22);
  const approveInr = Math.round(gdvInr * 0.03);
  const buildTotal = Math.round(gdvInr * 0.48);
  const buildMonths = project.code === "KAL-NOI-01" ? 36 : 30;
  const monthlyBuild = Math.round(buildTotal / Math.max(1, buildMonths - 3));

  rows.push({
    id: `cf-${project.id}-land`,
    projectId: project.id,
    period: monthStart(project.launchDate),
    kind: "outflow",
    category: "land",
    amountInr: landInr,
    note: "Land + stamp + brokerage",
    isActual: true,
  });

  for (let m = 1; m <= 3; m++) {
    rows.push({
      id: `cf-${project.id}-apr-${m}`,
      projectId: project.id,
      period: monthStart(addMonths(project.launchDate, m)),
      kind: "outflow",
      category: "approval",
      amountInr: Math.round(approveInr / 3),
      note: "RERA / environment / commencement",
      isActual: addMonths(project.launchDate, m) < "2026-08-16",
    });
  }

  for (let m = 4; m <= buildMonths; m++) {
    const period = monthStart(addMonths(project.launchDate, m));
    const actual = period < "2026-08-16";
    rows.push({
      id: `cf-${project.id}-cst-${m}`,
      projectId: project.id,
      period,
      kind: "outflow",
      category: "construction",
      amountInr: monthlyBuild,
      note: actual ? "Contractor RA bill" : "Cost to complete (forecast)",
      isActual: actual,
    });
  }

  const paidByMonth = new Map<string, number>();
  for (const col of collectionRows) {
    if (col.paidAmountInr <= 0 || !col.paidOn) continue;
    const p = monthStart(col.paidOn);
    paidByMonth.set(p, (paidByMonth.get(p) ?? 0) + col.paidAmountInr);
  }
  for (const [period, amountInr] of paidByMonth) {
    rows.push({
      id: `cf-${project.id}-col-${period}`,
      projectId: project.id,
      period,
      kind: "inflow",
      category: "collection",
      amountInr,
      note: "Customer receipts",
      isActual: true,
    });
  }

  return rows;
}

async function persistIrr(projectId: string) {
  const rows = await db.select().from(cashflows);
  const mine = rows.filter((r) => r.projectId === projectId);
  const cols = await db.select().from(collections);
  const outstanding = cols
    .filter((c) => c.projectId === projectId)
    .map((c) => ({ dueDate: c.dueDate, outstandingInr: Math.max(0, c.dueAmountInr - c.paidAmountInr) }));
  const unitRows = await db.select().from(units);
  const bookingRows = await db.select().from(bookings);
  const sold = new Set(
    bookingRows.filter((b) => b.projectId === projectId && b.status === "active").map((b) => b.unitId),
  );
  const unsoldInr = unitRows
    .filter((u) => u.projectId === projectId && !sold.has(u.id))
    .reduce((s, u) => s + u.listPriceInr, 0);
  const result = solveIrr(toMonthlySeries(withForecastInflows(mine, outstanding, unsoldInr)));
  await db.insert(irrRuns).values({
    id: `irr-${projectId}-seed`,
    projectId,
    monthlyRate: result.monthlyRate,
    annualRate: result.annualRate,
    npvInr: result.npvInr,
    horizonMonths: result.horizonMonths,
    assumptionNote: "Seed run. Newton–Raphson monthly NPV, annualised (1+r)^12 − 1.",
    cashflowSnapshot: result.series,
  });
  return result;
}

async function seed() {
  console.log("Wiping CYANOTYPE tables…");
  await db.delete(irrRuns);
  await db.delete(cashflows);
  await db.delete(collections);
  await db.delete(milestones);
  await db.delete(bookings);
  await db.delete(units);
  await db.delete(towers);
  await db.delete(projects);

  const allUnits: BuiltUnit[] = [];
  const allBookings: BuiltBooking[] = [];
  const allCols: BuiltCollection[] = [];
  const allTowers: (typeof towers.$inferInsert)[] = [];
  const allMs: (typeof milestones.$inferInsert)[] = [];
  const allCf: (typeof cashflows.$inferInsert)[] = [];

  const towerPlan: Record<string, { name: string; floors: number; per: number; soldFloors: number }[]> = {
    "KAL-PUN-01": [
      { name: "Godavari", floors: 8, per: 4, soldFloors: 6 },
      { name: "Krishna", floors: 6, per: 4, soldFloors: 3 },
    ],
    "KAL-HYD-01": [
      { name: "Niloufer", floors: 7, per: 4, soldFloors: 6 },
      { name: "Falaknuma", floors: 6, per: 4, soldFloors: 4 },
    ],
    "KAL-AMD-01": [{ name: "Sabarmati A", floors: 5, per: 4, soldFloors: 1 }],
    "KAL-NOI-01": [{ name: "Commons 1", floors: 6, per: 4, soldFloors: 6 }],
  };

  let buyerOffset = 0;
  for (const site of SITES) {
    const plan = towerPlan[site.code];
    const siteTowers: { id: string; name: string }[] = [];
    plan.forEach((tw, idx) => {
      const id = `twr-${site.code.toLowerCase()}-${idx}`;
      siteTowers.push({ id, name: tw.name });
      allTowers.push({
        id,
        projectId: site.id,
        name: tw.name,
        floors: tw.floors,
        unitsPlanned: tw.floors * tw.per,
        status: site.status === "handover" ? "finishing" : site.status === "planning" ? "excavation" : "structure",
        sortOrder: idx,
      });
      const built = buildTowerUnits(site, id, tw.name, tw.floors, tw.per, tw.soldFloors, buyerOffset);
      buyerOffset += built.bookings.length;
      allUnits.push(...built.units);
      allBookings.push(...built.bookings);
      allCols.push(...built.collections);
    });
    allMs.push(...siteMilestones(site, siteTowers));
    const gdv = allUnits.filter((u) => u.projectId === site.id).reduce((s, u) => s + u.listPriceInr, 0);
    allCf.push(...siteCashflows(site, allCols.filter((c) => c.projectId === site.id), gdv));
  }

  await db.insert(projects).values(SITES);
  await db.insert(towers).values(allTowers);
  await db.insert(units).values(allUnits);
  await db.insert(bookings).values(allBookings);
  await db.insert(collections).values(allCols);
  await db.insert(milestones).values(allMs);
  await db.insert(cashflows).values(allCf);

  console.log(
    `Seeded ${SITES.length} sites, ${allTowers.length} towers, ${allUnits.length} units, ${allBookings.length} bookings, ${allCols.length} demands.`,
  );

  for (const site of SITES) {
    const irr = await persistIrr(site.id);
    const pct = (irr.annualRate * 100).toFixed(2);
    console.log(`  ${site.name}  IRR ${pct}%  EV cash series ${irr.series.length} months`);
  }

  const overdue61 = allCols.filter((c) => {
    if (c.projectId !== "prj-kal-pun-01") return false;
    if (c.paidAmountInr >= c.dueAmountInr) return false;
    const days = Math.floor(
      (new Date("2026-08-16T00:00:00Z").getTime() - new Date(`${c.dueDate}T00:00:00Z`).getTime()) /
        86_400_000,
    );
    return days >= 61 && days <= 90;
  });
  const overdueAmt = overdue61.reduce((s, c) => s + (c.dueAmountInr - c.paidAmountInr), 0);
  console.log(`Kalyani 61–90 bucket: ${overdue61.length} demands · ${formatInr(overdueAmt, "cr")}`);

  await client.end({ timeout: 5 });
}

await seed();
