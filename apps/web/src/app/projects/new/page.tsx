"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";

export default function NewProjectPage() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      const created = await api<{ project: { code: string } }>("/api/projects", {
        method: "POST",
        body: JSON.stringify({
          name: fd.get("name"),
          city: fd.get("city"),
          locality: fd.get("locality"),
          code: fd.get("code"),
          status: fd.get("status"),
          launchDate: fd.get("launchDate"),
          expectedCompletion: fd.get("expectedCompletion"),
          landAreaSqft: Number(fd.get("landAreaSqft") || 0),
          saleableSqft: Number(fd.get("saleableSqft") || 0),
          reraId: fd.get("reraId") || undefined,
          notes: fd.get("notes") || undefined,
        }),
      });
      router.push(`/projects/${created.project.code}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create site");
      setBusy(false);
    }
  }

  return (
    <>
      <div className="section-head" style={{ marginTop: 0 }}>
        <h1 className="mast-title" style={{ color: "inherit" }}>
          New site plate
        </h1>
      </div>
      <form className="panel" onSubmit={onSubmit}>
        <div className="form-grid">
          <Field name="name" label="Project name" placeholder="Godavari Enclave…" required />
          <Field name="code" label="Site code" placeholder="KAL-PUN-02" required />
          <Field name="city" label="City" placeholder="Pune" required />
          <Field name="locality" label="Locality" placeholder="Balewadi" required />
          <label className="field">
            Status
            <select name="status" defaultValue="planning">
              <option value="planning">Planning</option>
              <option value="construction">Construction</option>
              <option value="handover">Handover</option>
              <option value="completed">Completed</option>
            </select>
          </label>
          <Field name="reraId" label="RERA id" placeholder="P5210…" />
          <Field name="launchDate" label="Launch" type="date" required />
          <Field name="expectedCompletion" label="Expected completion" type="date" required />
          <Field name="landAreaSqft" label="Land (sqft)" type="number" />
          <Field name="saleableSqft" label="Saleable (sqft)" type="number" />
        </div>
        <label className="field" style={{ marginTop: 12 }}>
          Notes
          <textarea name="notes" rows={3} placeholder="River edge, two towers…" />
        </label>
        {error ? (
          <p className="banner error" style={{ marginTop: 12 }}>
            {error}
          </p>
        ) : null}
        <div className="actions" style={{ marginTop: 16 }}>
          <button className="btn" type="submit" disabled={busy}>
            {busy ? "Saving…" : "Save site"}
          </button>
        </div>
      </form>
    </>
  );
}

function Field({
  name,
  label,
  type = "text",
  placeholder,
  required,
}: {
  name: string;
  label: string;
  type?: string;
  placeholder?: string;
  required?: boolean;
}) {
  return (
    <label className="field">
      {label}
      <input
        name={name}
        type={type}
        placeholder={placeholder}
        required={required}
        autoComplete="off"
        spellCheck={false}
      />
    </label>
  );
}
