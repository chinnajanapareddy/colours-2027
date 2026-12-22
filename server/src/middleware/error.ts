import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { NoAIProviderAvailableError } from "../ai/registry.js";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: unknown,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  if (!(err instanceof ZodError) && !(err instanceof HttpError)) {
    console.error(JSON.stringify({
      level: "error",
      event: "unhandled_request_error",
      method: req.method,
      path: req.path,
      userId: req.user?.id,
      message: err instanceof Error ? err.message : "Unknown error",
    }));
  }
  if (err instanceof ZodError) {
    res.status(400).json({
      error: "Validation failed",
      issues: err.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    });
    return;
  }
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message, ...(err.details ? { details: err.details } : {}) });
    return;
  }
  if (err instanceof NoAIProviderAvailableError) {
    res.status(503).json({ error: err.message, code: "AI_PROVIDER_UNAVAILABLE" });
    return;
  }

  res.status(500).json({ error: "Internal server error" });
}
