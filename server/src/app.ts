import cors from "cors";
import express from "express";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import path from "node:path";
import { env } from "./config/env.js";
import { optionalAuth } from "./middleware/auth.js";
import { errorHandler } from "./middleware/error.js";
import { adminContestRouter } from "./routes/adminContest.js";
import { adminDiariesRouter } from "./routes/adminDiaries.js";
import { adminGrowthRouter, growthPublicRouter } from "./routes/adminGrowth.js";
import { adminOnboardingRouter } from "./routes/adminOnboarding.js";
import { adminRouter } from "./routes/admin.js";
import { adminAuthRouter } from "./routes/adminAuth.js";
import { agentsRouter } from "./routes/agents.js";
import { analyticsRouter } from "./routes/analytics.js";
import { authRouter } from "./routes/auth.js";
import { contestRouter } from "./routes/contest.js";
import { diariesRouter } from "./routes/diaries.js";
import { festivalRouter } from "./routes/festival.js";
import { healthRouter } from "./routes/health.js";
import { managerOnboardingRouter } from "./routes/managerOnboarding.js";
import { managersRouter } from "./routes/managers.js";
import { onboardingRouter } from "./routes/onboarding.js";
import { ownerRouter } from "./routes/owner.js";
import { storiesRouter } from "./routes/stories.js";
import { userRouter } from "./routes/user.js";

export function createApp() {
  const app = express();
  app.set("trust proxy", 1);
  app.use("/uploads", express.static(path.resolve(env.MEDIA_DIR), {
    immutable: true,
    maxAge: "1y",
    index: false,
  }));

  const allowedOrigins = new Set(
    env.CORS_ORIGIN.split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .filter((s) => s !== "*"),
  );

  app.use(
    ((helmet as unknown as { default?: () => express.RequestHandler }).default ??
      (helmet as unknown as () => express.RequestHandler))(),
  );
  app.use(
    rateLimit({
      windowMs: 60_000,
      limit: env.RATE_LIMIT_PER_MINUTE,
      skip: (req) => req.path.startsWith("/api/admin/"),
      standardHeaders: "draft-7",
      legacyHeaders: false,
      message: { error: "Too many requests. Please try again shortly." },
    }),
  );
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        if (allowedOrigins.has(origin)) return callback(null, true);
        return callback(null, false);
      },
      credentials: true,
    }),
  );
  app.use((_req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });
  app.use(express.json({ limit: "10mb" }));
  app.use(optionalAuth);

  app.use(healthRouter);
  app.use(agentsRouter);
  app.use(authRouter);
  app.use(analyticsRouter);
  app.use(contestRouter);
  app.use(diariesRouter);
  app.use(growthPublicRouter);
  app.use(festivalRouter);
  app.use(onboardingRouter);
  app.use(ownerRouter);
  app.use(managerOnboardingRouter);
  app.use(managersRouter);
  app.use(storiesRouter);
  app.use(adminAuthRouter);
  app.use(adminContestRouter);
  app.use(adminDiariesRouter);
  app.use(adminGrowthRouter);
  app.use(adminOnboardingRouter);
  app.use(adminRouter);
  app.use(userRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: "Route not found" });
  });

  app.use(errorHandler);
  return app;
}
