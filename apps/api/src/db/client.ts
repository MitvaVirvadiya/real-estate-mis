import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { DATABASE_URL } from "../env.ts";
import * as schema from "./schema.ts";

// postgres.js honors sslmode in the URL. Do not branch on hostname.
export const client = postgres(DATABASE_URL, { max: 10 });
export const db = drizzle(client, { schema });
