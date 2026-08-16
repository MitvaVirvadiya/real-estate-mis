# CYANOTYPE — Indian developer MIS

Site office ledger for a promoter and CFO. Collections aging, construction shafts, cashflow and IRR — every rupee in **₹ / Lakh / Cr**. This is a monsoon site office, not a Western proptech SaaS.

**Identity:** Cyanotype site office  
**Audience:** promoter + CFO  
**Job:** collections and IRR in one glance, in Indian units.

## Visual identity

| Token | Hex | Role |
|-------|-----|------|
| Monsoon concrete | `#0B1F33` | mast, ticker slab |
| Cyanotype | `#5EC8E5` | blueprint ink, numbers |
| Khakhi print | `#E7D7B1` | stamps, labels |
| Overdue | `#C43B3B` | 61–90 / 90+ tins |
| Tracing paper | `#F7F4EE` | desk surface |

**Type:** Fraunces (Recoleta stand-in, display + ticker) + Manrope (body / ledger).  
**Layout thesis:** a poured-concrete ticker and four physical collection tins sit on a cyanotype grid. Projects are site plates, not a SaaS card grid. Construction is a vertical shaft.  
**Signature:** the concrete ticker (`₹ 184.2 Cr`) with Cr / Lakh toggle; aging as open metal tins.

Hard bans honoured: no Inter, no generic ERP sidebar as first impression, no acid-green night dashboard.

## Stack

| Layer | Choice |
|-------|--------|
| Frontend | Next.js 15 (App Router) |
| Components | **Radix Themes** (`accentColor="cyan"`, `radius="none"`) + custom cyanotype CSS |
| Charts | visx (cyan line / khaki outflow bars — not Recharts pastel) |
| Backend | **Deno 2 + Hono** (`apps/api`) |
| ORM | **Drizzle** + postgres.js · `DATABASE_URL` only |
| Database | PostgreSQL 16 (Docker / Neon / Supabase) |

## Architecture

```
                    ┌──────────────────────────┐
   browser          │  Next.js 15 :3000        │
   Radix Themes     │  cyanotype site office   │
                    └────────────┬─────────────┘
                                 │ NEXT_PUBLIC_API_URL
                    ┌────────────▼─────────────┐
                    │  Deno + Hono :8787       │
                    │  /health  /api/*         │
                    └────────────┬─────────────┘
                                 │ DATABASE_URL
                    ┌────────────▼─────────────┐
                    │  Postgres 16             │
                    │  local :54317 / Neon /   │
                    │  Supabase — env only     │
                    └──────────────────────────┘
```

Point this at Neon / Supabase / local by changing `DATABASE_URL` only. No `if neon` / `if supabase` branches. `sslmode` is honoured from the URL.

## Point this at Neon / Supabase / local

```env
# Required
DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DBNAME

# Local Docker (this repo)
# DATABASE_URL=postgresql://postgres:postgres@localhost:5432/real_estate_mis

# Neon
# DATABASE_URL=postgresql://USER:PASSWORD@ep-xxx.region.aws.neon.tech/neondb?sslmode=require

# Supabase (direct or pooler)
# DATABASE_URL=postgresql://postgres:PASSWORD@db.<ref>.supabase.co:5432/postgres?sslmode=require
# DATABASE_URL=postgresql://postgres.<ref>:PASSWORD@aws-0-<region>.pooler.supabase.com:6543/postgres?sslmode=require
```

Copy `.env.example` → `.env`. Host port **54317** avoids colliding with other local Postgres.

## Run (2-minute desk)

Needs Docker, Node 20+, Deno 2 (`curl -fsSL https://deno.land/install.sh | sh`).

```bash
cd real-estate-mis
cp .env.example .env          # already wired for local Docker
npm run db:up
npm --prefix apps/api install
npm --prefix apps/web install
npm run db:push
npm run db:seed

# terminal 1
npm run dev:api               # Deno task → :8787

# terminal 2
npm run dev:web               # Next → :3100 (3000 is often taken)
```

Deno commands (from `apps/api`):

```bash
deno task dev                 # watch
deno task start
deno task seed
```

Health: `curl http://localhost:8787/health`  
CORS origin: `WEB_ORIGIN` (comma-separated; default includes `:3000` and `:3100`).

### Scripts

| Script | What |
|--------|------|
| `npm run db:up` | `postgres:16` + named volume |
| `npm run db:generate` | drizzle-kit generate |
| `npm run db:migrate` | drizzle-kit migrate |
| `npm run db:push` | drizzle-kit push (POC) |
| `npm run db:seed` | idempotent wipe + 4 Indian sites |

## Domain model

`projects` → `towers` → `units` → `bookings` → `collections`  
`milestones` (per tower shaft) · `cashflows` · `irr_runs`

Seed: **Kalyani Riverside (Pune / Baner)**, Charminar Heights (Hyderabad / Gachibowli), Sabarmati Quay (Ahmedabad / SG Highway), Yamuna Commons (Noida / Sector 150). Mixed sold/unsold. Aging 0–30 / 31–60 / **61–90** / 90+.

## IRR formula

Monthly Newton bracket + bisection on

\[
\mathrm{NPV}(r)=\sum_t \frac{\mathrm{CF}_t}{(1+r)^t}=0
\]

- \(t\) = months from first cash movement  
- Sign: collections +, land/construction −  
- Series includes **forecast** remaining dues and unsold inventory (phased 6 months) plus remaining cost-to-complete  
- Annual IRR \(=(1+r_{\mathrm{monthly}})^{12}-1\)

A collections burst books cash this month and shrinks later forecast inflows — IRR should tick up.

## 2-minute demo

1. Open http://localhost:3100 — concrete ticker, four site plates. Toggle **Cr / Lakh**.
2. Open **Kalyani Riverside, Pune**.
3. The 61–90 tin is selected. Read the slab-cycle demands (~₹ 1.7 Cr).
4. On the construction shaft, stamp **Godavari · Slab 8** complete.
5. Click **Collections burst + recalc IRR**. Receipts post; annual IRR restates.

## Resume bullets

- Built a unified MIS for Indian real-estate developers covering projects, sales velocity, collection aging, and construction milestones.
- Implemented IRR and cash-flow modelling with Indian currency formatting (lakh/crore) on a Deno + Hono + Drizzle API.

## Interview talking points

- Why Deno + Hono here (and not Nest): a small CFO API, URL-imported npm Drizzle, one `DATABASE_URL`.
- Aging is a date-math bucket, not a status flag — 61–90 is forced in seed so the demo tin is never empty.
- IRR is a root-find, not a library trophy. Forecast inflows must sit in the series or Newton flies to infinity.
- `formatInr` is the product: never `$`, Indian grouping for absolute rupees.

## Out of scope

Heavy AI, customer portal, Tally sync.
