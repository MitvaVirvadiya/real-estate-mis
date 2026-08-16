"use client";

import Link from "next/link";
import { ErrorState, LoadingState } from "@/components/States";
import { useFetch } from "@/components/useFetch";
import { api } from "@/lib/api";
import { formatPct, pickMoney } from "@/lib/format";
import { useUnit } from "@/lib/unit-context";
import type { SiteCard } from "@/lib/types";

export default function ProjectsPage() {
  const { data, error, loading, reload } = useFetch<{ projects: SiteCard[] }>("/api/projects");
  const { unit } = useUnit();

  async function remove(code: string, name: string) {
    if (!window.confirm(`Remove ${name} from the site book? This cannot be undone.`)) return;
    await api(`/api/projects/${code}`, { method: "DELETE" });
    await reload();
  }

  if (loading) return <LoadingState />;
  if (error || !data) return <ErrorState message={error ?? "No projects"} onRetry={reload} />;

  return (
    <>
      <div className="section-head" style={{ marginTop: 0 }}>
        <h1 className="mast-title" style={{ color: "inherit" }}>
          Projects
        </h1>
        <Link href="/projects/new" className="btn">
          New site
        </Link>
      </div>
      <div className="site-rail">
        {data.projects.map((p) => (
          <article key={p.id} className="plate">
            <Link href={`/projects/${p.code}`} style={{ textDecoration: "none", color: "inherit" }}>
              <div className="plate-city">
                {p.code} · {p.city}
              </div>
              <div className="plate-name">{p.name}</div>
              <div className="plate-stat">
                {p.locality} · {p.status}
                <br />
                {p.soldCount}/{p.totalUnits} sold ({formatPct(p.soldPct, 0)})
                <br />
                EV {pickMoney(p.enterpriseValue, unit)}
              </div>
            </Link>
            <button
              type="button"
              className="btn ghost"
              style={{ marginTop: 10 }}
              onClick={() => void remove(p.code, p.name)}
            >
              Remove
            </button>
          </article>
        ))}
      </div>
    </>
  );
}
