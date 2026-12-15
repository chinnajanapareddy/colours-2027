import { Router } from "express";
import { aiRegistry } from "../ai/registry.js";
import { supabaseAdminConfigured, supabaseConfigured } from "../config/env.js";

export const healthRouter = Router();

healthRouter.get("/health", (_req, res) => {
  const providers = aiRegistry.listHealth();
  const configuredProviders = providers.filter((p) => p.configured).length;
  const availableProviders = providers.filter((p) => p.available).length;

  res.json({
    ok: true,
    service: "colours-2027-server",
    supabase: {
      configured: supabaseConfigured,
      adminConfigured: supabaseAdminConfigured,
    },
    ai: {
      totalCatalogProviders: providers.length,
      configuredProviders,
      availableProviders,
      connected: availableProviders > 0,
    },
  });
});

/** Sanitised capability & availability view (zero API keys exposed). */
healthRouter.get("/api/ai/providers", (_req, res) => {
  res.json({
    providers: aiRegistry.listHealth(),
    byCapability: aiRegistry.getCapabilityMatrix(),
  });
});
