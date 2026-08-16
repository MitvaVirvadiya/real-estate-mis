import { Hono } from "hono";
import { cors } from "hono/cors";
import { API_PORT, WEB_ORIGIN } from "./env.ts";
import { cashflowRoutes } from "./routes/cashflow.ts";
import { collectionRoutes } from "./routes/collections.ts";
import { dashboardRoutes } from "./routes/dashboard.ts";
import { milestoneRoutes } from "./routes/milestones.ts";
import { projectRoutes } from "./routes/projects.ts";
import { unitRoutes } from "./routes/units.ts";

const app = new Hono();

const origins = Array.from(
  new Set(
    WEB_ORIGIN.split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .flatMap((o) => [
        o,
        o.replace("localhost", "127.0.0.1"),
        o.replace("127.0.0.1", "localhost"),
      ]),
  ),
);

app.use(
  "*",
  cors({
    origin: origins.length > 1 ? origins : (origins[0] ?? "http://localhost:3000"),
    allowMethods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type"],
  }),
);

app.get("/health", (c) =>
  c.json({
    ok: true,
    service: "real-estate-mis-api",
    runtime: "deno",
    framework: "hono",
  }),
);

app.route("/api", projectRoutes);
app.route("/api", unitRoutes);
app.route("/api", collectionRoutes);
app.route("/api", milestoneRoutes);
app.route("/api", cashflowRoutes);
app.route("/api", dashboardRoutes);

app.notFound((c) => c.json({ error: "Not found" }, 404));
app.onError((err, c) => {
  console.error(err);
  return c.json({ error: err.message || "Server error" }, 500);
});

console.log(`CYANOTYPE api on :${API_PORT}  (origin ${WEB_ORIGIN})`);
Deno.serve({ hostname: "0.0.0.0", port: API_PORT }, app.fetch);
