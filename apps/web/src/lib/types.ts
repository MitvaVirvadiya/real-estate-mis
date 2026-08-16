import type { Money } from "./format";

export type AgingBucket = "current" | "0-30" | "31-60" | "61-90" | "90+";

export type BucketSummary = {
  count: number;
  outstandingInr: number;
  outstanding: Money;
};

export type SiteCard = {
  id: string;
  code: string;
  name: string;
  city: string;
  locality: string;
  status: string;
  promoter: string;
  reraId: string | null;
  launchDate: string;
  expectedCompletion: string;
  notes: string | null;
  totalUnits: number;
  soldCount: number;
  unsoldCount: number;
  soldPct: number;
  percentComplete?: number;
  enterpriseValueInr: number;
  collectedInr?: number;
  overdueInr: number;
  enterpriseValue: Money;
  collected: Money;
  overdue: Money;
  unsoldInventory: Money;
  soldValue?: Money;
  remainingCost?: Money;
  listGdv?: Money;
  receivable?: Money;
  towers?: { id: string; name: string; floors: number; unitsPlanned: number; status: string }[];
};

export type Dashboard = {
  identity: { name: string; promoter: string; desk: string };
  ticker: Money & { label: string };
  totals: {
    projects: number;
    units: number;
    sold: number;
    soldPct: number;
    collected: Money;
    overdue: Money;
  };
  aging: {
    overdueInr: number;
    overdue: Money;
    buckets: Record<AgingBucket, BucketSummary>;
  };
  evTrend: { period: string; evInr: number; inflowInr: number; outflowInr: number; ev: Money }[];
  sites: SiteCard[];
  lastIrr: { annualPct: number; ranAt: string; projectId: string | null } | null;
};

export type AgingRow = {
  collectionId: string;
  projectId: string;
  bookingId: string;
  buyerName: string;
  unitNo: string;
  milestoneName: string;
  dueDate: string;
  outstandingInr: number;
  daysOverdue: number;
  bucket: AgingBucket;
  status: string;
  projectName?: string;
  city?: string;
  outstanding: Money;
};

export type UnitRow = {
  id: string;
  unitNo: string;
  typology: string;
  carpetSqft: number;
  saleableSqft: number;
  floor: number;
  facing: string;
  listPriceInr: number;
  status: string;
  towerId: string;
  listPrice: Money;
  booking: {
    id: string;
    buyerName: string;
    bookedOn: string;
    agreementValueInr: number;
    agreementValue: Money;
  } | null;
};

export type Milestone = {
  id: string;
  name: string;
  plannedDate: string;
  actualDate: string | null;
  percentWeight: number;
  status: string;
  sortOrder: number;
  towerId: string | null;
};

export type Cashflow = {
  id: string;
  period: string;
  kind: "inflow" | "outflow";
  category: string;
  amountInr: number;
  note: string | null;
  isActual: boolean;
  amount: Money;
};
