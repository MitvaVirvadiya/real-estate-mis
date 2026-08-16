# CYANOTYPE — Developer MIS

**Thesis:** A monsoon site office for Indian promoters — collections aging and IRR on one desk, every figure in ₹ / Lakh / Cr.

**Stack:** Next.js 15 · Radix Themes · visx · Deno + Hono · Drizzle · Postgres (`DATABASE_URL` only)

**Screenshot shot list**
1. Site office home — poured-concrete ticker at `₹ xxx Cr`, four cyanotype site plates (Pune / Hyderabad / Ahmedabad / Noida), Cr/Lakh toggle.
2. Kalyani Riverside desk — 61–90 collection tin open, slab-cycle demands, Godavari shaft with Slab 8 ready to stamp.
3. Cashflow + IRR — cyan/khaki monthly bars, Newton–Raphson note, annual % after a collections burst.

**Resume bullets**
- Built a unified MIS for real-estate developers covering projects, sales velocity, collection aging, and construction milestones.
- Implemented IRR and cash-flow modelling with Indian currency formatting (lakh/crore).

**Run:** `npm run db:up && npm run db:push && npm run db:seed` then `npm run dev:api` (Deno :8787) + `npm run dev:web` (:3100).

**2-minute demo:** Open Kalyani Riverside, Pune → show the 61–90 tin → mark Slab 8 complete → collections burst and recalc IRR.
