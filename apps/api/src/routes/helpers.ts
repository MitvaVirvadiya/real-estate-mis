import { eq, or } from "drizzle-orm";
import { db } from "../db/client.ts";
import { projects } from "../db/schema.ts";

export async function findProject(idOrCode: string) {
  const [row] = await db
    .select()
    .from(projects)
    .where(or(eq(projects.id, idOrCode), eq(projects.code, idOrCode)))
    .limit(1);
  return row ?? null;
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function jsonError(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}
