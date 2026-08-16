import { load } from "@std/dotenv";

const rootEnv = new URL("../../../.env", import.meta.url).pathname;
const localEnv = new URL("../../.env", import.meta.url).pathname;

await load({ envPath: rootEnv, export: true });
await load({ envPath: localEnv, export: true });

export function requireEnv(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`${name} is required`);
  return value;
}

export const DATABASE_URL = requireEnv("DATABASE_URL");
export const API_PORT = Number(Deno.env.get("API_PORT") ?? "8787");
export const WEB_ORIGIN =
  Deno.env.get("WEB_ORIGIN") ??
  "http://localhost:3000,http://127.0.0.1:3000,http://localhost:3100,http://127.0.0.1:3100";
