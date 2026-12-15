import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env.js";
import { optionalAuth } from "./middleware/auth.js";
import { errorHandler } from "./middleware/error.js";
import { adminRouter } from "./routes/admin.js";
import { agentsRouter } from "./routes/agents.js";
import { authRouter } from "./routes/auth.js";
import { festivalRouter } from "./routes/festival.js";
import { healthRouter } from "./routes/health.js";
import { userRouter } from "./routes/user.js";
import { managersRouter } from "./routes/managers.js";

export function createApp() {
  const app = express();

  const allowedOrigins = new Set(
    env.CORS_ORIGIN.split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .filter((s) => s !== "*"),
  );

  let previewRegex: RegExp | null = null;
  if (env.CORS_PREVIEW_REGEX.trim()) {
    try {
      previewRegex = new RegExp(env.CORS_PREVIEW_REGEX.trim());
    } catch {
      previewRegex = null;
    }
  }

  app.use(
    ((helmet as unknown as { default?: () => express.RequestHandler }).default ??
      (helmet as unknown as () => express.RequestHandler))(),
  );
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        if (allowedOrigins.has(origin)) return callback(null, true);
        if (previewRegex && previewRegex.test(origin)) return callback(null, true);
        return callback(null, false);
      },
      credentials: true,
    }),
  );
  app.use((_req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });
  app.use(express.json({ limit: "6mb" }));
  app.use(optionalAuth);

  app.use(healthRouter);
  app.use(agentsRouter);
  app.use(authRouter);
  app.use(festivalRouter);
  app.use(managersRouter);
  app.use(adminRouter);
  app.use(userRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: "Route not found" });
  });

  app.use(errorHandler);
  return app;
}
