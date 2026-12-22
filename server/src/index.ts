import { createApp } from "./app.js";
import { aiRegistry } from "./ai/registry.js";
import { databaseConfigured, env } from "./config/env.js";
import { pool } from "./db/pool.js";

async function start(): Promise<void> {
  if (!databaseConfigured) throw new Error("DATABASE_URL is required before starting the API server.");
  await pool.query("SELECT 1");
  const app = createApp();
  const configured = aiRegistry.listHealth().filter((provider) => provider.configured).length;
  const server = app.listen(env.PORT, "127.0.0.1", () => {
    console.log(
      `COLOURS 2027 API listening on 127.0.0.1:${env.PORT} | PostgreSQL: connected | AI providers active: ${configured}/${aiRegistry.listHealth().length}`,
    );
  });

  const shutdown = () => {
    server.close(() => {
      void pool.end().then(() => process.exit(0));
    });
  };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}

start().catch(async (error: unknown) => {
  console.error("API startup failed:", error);
  await pool.end();
  process.exitCode = 1;
});
