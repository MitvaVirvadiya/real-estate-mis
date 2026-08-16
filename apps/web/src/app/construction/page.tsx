"use client";

import Link from "next/link";
import { ErrorState, LoadingState } from "@/components/States";
import { useFetch } from "@/components/useFetch";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useState } from "react";
import type { Milestone, SiteCard } from "@/lib/types";

type Resp = {
  sites: { project: SiteCard; milestones: Milestone[]; percentComplete: number }[];
};

export default function ConstructionPage() {
  const { data, error, loading, reload } = useFetch<Resp>("/api/construction");
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function complete(id: string) {
    setBusy(id);
    try {
      const res = await api<{ percentComplete: number }>(`/api/milestones/${id}/complete`, {
        method: "POST",
        body: "{}",
      });
      setNotice(`Stamped. Site shaft ${res.percentComplete}%`);
      await reload();
    } finally {
      setBusy(null);
    }
  }

  if (loading) return <LoadingState label="Unrolling elevations…" />;
  if (error || !data) return <ErrorState message={error ?? "No shafts"} onRetry={reload} />;

  return (
    <>
      <div className="section-head" style={{ marginTop: 0 }}>
        <h1 className="mast-title" style={{ color: "inherit" }}>
          Construction shafts
        </h1>
        <span className="muted">Elevation bands · stamp a floor complete</span>
      </div>
      <p className="live" aria-live="polite">
        {notice}
      </p>
      <div className="shafts">
        {data.sites.map((s) => (
          <section key={s.project.id} className="shaft">
            <div className="plate-city">
              {s.project.city} · {s.percentComplete}%
            </div>
            <Link href={`/projects/${s.project.code}`} className="plate-name" style={{ display: "block" }}>
              {s.project.name}
            </Link>
            <div className="shaft-stack">
              {s.milestones.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`floor-band ${m.status}`}
                  onClick={() => m.status !== "complete" && complete(m.id)}
                  disabled={m.status === "complete" || busy === m.id}
                >
                  <span style={{ minWidth: 0 }}>
                    {m.name}
                    <span className="muted" style={{ display: "block" }}>
                      {m.status.replaceAll("_", " ")} · plan {formatDate(m.plannedDate)}
                    </span>
                  </span>
                  <span>{m.percentWeight}%</span>
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
