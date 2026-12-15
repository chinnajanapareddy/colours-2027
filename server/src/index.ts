import { createApp } from "./app.js";
import { aiRegistry } from "./ai/registry.js";
import { env, supabaseConfigured } from "./config/env.js";

const app = createApp();

const server = app.listen(env.PORT, () => {
  const configured = aiRegistry.listHealth().filter((p) => p.configured).length;
  console.log(
    `COLOURS 2027 backend listening on http://localhost:${env.PORT} | Supabase: ${supabaseConfigured ? "configured" : "not configured"} | AI providers active: ${configured}/${aiRegistry.listHealth().length}`,
  );
});

process.on("SIGTERM", () => {
  server.close(() => process.exit(0));
});
