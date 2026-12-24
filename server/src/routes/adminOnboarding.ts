import { randomBytes, randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { Router } from "express";
import { z } from "zod";
import { query, withTransaction } from "../db/pool.js";
import { readPrivatePaymentScreenshot, saveUploadedImage } from "../files/media.js";
import { requireAuth } from "../middleware/auth.js";
import { HttpError } from "../middleware/error.js";

export const adminOnboardingRouter = Router();

function requireAdmin() {
  return [
    requireAuth,
    (req: import("express").Request, res: import("express").Response, next: import("express").NextFunction) => {
      if (req.user?.role !== "admin" || !req.user.otpAuthenticated) {
        res.status(403).json({ error: "Admin privileges with verified TOTP are required." });
        return;
      }
      next();
    },
  ];
}

adminOnboardingRouter.use("/api/admin/onboarding", ...requireAdmin());

adminOnboardingRouter.get("/api/admin/onboarding/applications", async (req, res, next) => {
  try {
    const status = String(req.query.status ?? "").trim();
    const planId = String(req.query.planId ?? "").trim();
    const search = String(req.query.search ?? "").trim();

    const conditions: string[] = [];
    const params: unknown[] = [];

    if (status && status !== "all") {
      params.push(status);
      conditions.push(`a.status = $${params.length}`);
    }
    if (planId && planId !== "all") {
      params.push(planId);
      conditions.push(`a.plan_id = $${params.length}`);
    }
    if (search) {
      params.push(`%${search}%`);
      const idx = params.length;
      conditions.push(`(a.application_code ILIKE $${idx} OR a.owner_name ILIKE $${idx} OR a.business_name ILIKE $${idx} OR a.stall_number ILIKE $${idx} OR a.stall_name ILIKE $${idx})`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const { rows } = await query(
      `SELECT a.*, sp.name AS plan_name, sp.tagline AS plan_tagline, sp.max_food_items,
              c.name AS category_name,
              m.full_name AS assigned_manager_name, m.email AS assigned_manager_email,
              lp.id AS latest_payment_id, lp.utr_number AS latest_utr,
              lp.payment_status AS latest_payment_status, lp.created_at AS latest_payment_at,
              oa.id AS owner_account_id, oa.account_status AS owner_account_status
       FROM stall_owner_applications a
       JOIN subscription_plans sp ON sp.id = a.plan_id
       LEFT JOIN categories c ON c.id = a.category_id
       LEFT JOIN profiles m ON m.id = a.assigned_manager_id
       LEFT JOIN LATERAL (
         SELECT id, utr_number, payment_status, created_at
         FROM subscription_payments
         WHERE application_id = a.id
         ORDER BY created_at DESC
         LIMIT 1
       ) lp ON true
       LEFT JOIN stall_owner_accounts oa ON oa.application_id = a.id
       ${where}
       ORDER BY a.created_at DESC`,
      params,
    );

    res.json({ applications: rows });
  } catch (error) {
    next(error);
  }
});

adminOnboardingRouter.get("/api/admin/onboarding/applications/:id", async (req, res, next) => {
  try {
    const [appRes, paymentsRes, historyRes, managersRes] = await Promise.all([
      query(
        `SELECT a.*, sp.name AS plan_name, sp.tagline AS plan_tagline, sp.max_food_items, sp.entitlements,
                c.name AS category_name,
                m.full_name AS assigned_manager_name, m.email AS assigned_manager_email, m.mobile AS assigned_manager_mobile,
                oa.id AS owner_account_id, oa.account_status AS owner_account_status, oa.expires_at AS owner_expires_at, oa.activated_at
         FROM stall_owner_applications a
         JOIN subscription_plans sp ON sp.id = a.plan_id
         LEFT JOIN categories c ON c.id = a.category_id
         LEFT JOIN profiles m ON m.id = a.assigned_manager_id
         LEFT JOIN stall_owner_accounts oa ON oa.application_id = a.id
         WHERE a.id = $1`,
        [req.params.id],
      ),
      query(
        `SELECT id, plan_id, amount_inr, utr_number, screenshot_mime, payment_status, verified_by, verified_at, rejection_reason, created_at
         FROM subscription_payments
         WHERE application_id = $1
         ORDER BY created_at DESC`,
        [req.params.id],
      ),
      query(
        `SELECT h.*, p.full_name AS actor_name
         FROM application_status_history h
         LEFT JOIN profiles p ON p.id = h.actor_id
         WHERE h.application_id = $1
         ORDER BY h.created_at ASC`,
        [req.params.id],
      ),
      query(
        `SELECT p.id, p.full_name, p.email, p.mobile, p.status,
                COUNT(sm.stall_id)::int AS assigned_stalls_count
         FROM profiles p
         LEFT JOIN stall_managers sm ON sm.manager_id = p.id
         WHERE p.role = 'manager' AND p.status = 'active'
         GROUP BY p.id, p.full_name, p.email, p.mobile, p.status
         ORDER BY assigned_stalls_count ASC, p.full_name ASC`,
      ),
    ]);

    if (!appRes.rows[0]) throw new HttpError(404, "Application not found.");

    res.json({
      application: appRes.rows[0],
      payments: paymentsRes.rows,
      history: historyRes.rows,
      managers: managersRes.rows,
    });
  } catch (error) {
    next(error);
  }
});

adminOnboardingRouter.get("/api/admin/onboarding/payment-settings", async (_req, res, next) => {
  try {
    const { rows } = await query(`SELECT * FROM subscription_payment_settings WHERE id = 'default'`);
    res.json({ settings: rows[0] ?? null });
  } catch (error) {
    next(error);
  }
});

adminOnboardingRouter.patch("/api/admin/onboarding/payment-settings", async (req, res, next) => {
  try {
    const body = z.object({
      upiId: z.string().trim().min(3).max(120),
      upiName: z.string().trim().min(2).max(140),
      qrImageUrl: z.string().trim().max(500).default(""),
      instructions: z.string().trim().min(5).max(500),
    }).parse(req.body);

    const { rows } = await query(
      `INSERT INTO subscription_payment_settings (id, upi_id, upi_name, qr_image_url, instructions, updated_by, updated_at)
       VALUES ('default', $1, $2, $3, $4, $5, now())
       ON CONFLICT (id) DO UPDATE SET
         upi_id = EXCLUDED.upi_id,
         upi_name = EXCLUDED.upi_name,
         qr_image_url = EXCLUDED.qr_image_url,
         instructions = EXCLUDED.instructions,
         updated_by = EXCLUDED.updated_by,
         updated_at = now()
       RETURNING *`,
      [body.upiId, body.upiName, body.qrImageUrl, body.instructions, req.user!.id],
    );
    res.json({ settings: rows[0] });
  } catch (error) {
    next(error);
  }
});

adminOnboardingRouter.post("/api/admin/onboarding/payment-settings/upload-qr", async (req, res, next) => {
  try {
    const body = z.object({
      fileName: z.string().trim().min(1).max(120),
      contentType: z.enum(["image/jpeg", "image/png", "image/webp"]),
      base64: z.string().min(20),
    }).parse(req.body);
    const url = await saveUploadedImage(
      req.user!.id,
      body.fileName,
      body.contentType,
      body.base64,
      `${req.protocol}://${req.get("host")}`,
      "admin-qr",
    );
    await query(
      `UPDATE subscription_payment_settings SET qr_image_url = $1, updated_by = $2, updated_at = now() WHERE id = 'default'`,
      [url, req.user!.id],
    );
    res.status(201).json({ url });
  } catch (error) {
    next(error);
  }
});

adminOnboardingRouter.post("/api/admin/onboarding/applications/:id/verify-payment", async (req, res, next) => {
  try {
    const body = z.object({
      decision: z.enum(["verified", "rejected"]),
      reason: z.string().trim().max(400).optional(),
    }).parse(req.body);

    const result = await withTransaction(async (client) => {
      const appRes = await client.query<{ id: string; status: string }>(
        `SELECT id, status FROM stall_owner_applications WHERE id = $1 FOR UPDATE`,
        [req.params.id],
      );
      const appRow = appRes.rows[0];
      if (!appRow) throw new HttpError(404, "Application not found.");

      const payRes = await client.query<{ id: string; payment_status: string }>(
        `SELECT id, payment_status FROM subscription_payments
         WHERE application_id = $1 ORDER BY created_at DESC LIMIT 1 FOR UPDATE`,
        [appRow.id],
      );
      const payment = payRes.rows[0];
      if (!payment) throw new HttpError(400, "No payment submission found for this application.");

      if (body.decision === "rejected" && !body.reason) {
        throw new HttpError(400, "Rejection reason is required when rejecting a payment.");
      }

      await client.query(
        `UPDATE subscription_payments
         SET payment_status = $2,
             verified_by = $3,
             verified_at = now(),
             rejection_reason = $4
         WHERE id = $1`,
        [payment.id, body.decision, req.user!.id, body.decision === "rejected" ? body.reason ?? null : null],
      );

      const nextStatus = body.decision === "verified" ? "payment_approved" : "resubmission_required";
      await client.query(
        `UPDATE stall_owner_applications
         SET status = $2,
             resubmission_notes = $3,
             reviewed_by = $4,
             updated_at = now()
         WHERE id = $1`,
        [appRow.id, nextStatus, body.decision === "rejected" ? body.reason ?? null : null, req.user!.id],
      );

      await client.query(
        `INSERT INTO application_status_history (application_id, from_status, to_status, actor_id, actor_role, note)
         VALUES ($1, $2, $3, $4, 'admin', $5)`,
        [
          appRow.id,
          appRow.status,
          nextStatus,
          req.user!.id,
          body.decision === "verified" ? "Payment verified by administrator." : `Payment rejected: ${body.reason}`,
        ],
      );

      return { status: nextStatus, paymentStatus: body.decision };
    });

    res.json(result);
  } catch (error) {
    next(error);
  }
});

adminOnboardingRouter.post("/api/admin/onboarding/applications/:id/decision", async (req, res, next) => {
  try {
    const body = z.object({
      decision: z.enum(["approve", "reject", "request_resubmission"]),
      reason: z.string().trim().max(500).optional(),
      adminNotes: z.string().trim().max(500).optional(),
    }).parse(req.body);

    const result = await withTransaction(async (client) => {
      const appRes = await client.query<{ id: string; status: string; assigned_manager_id: string | null }>(
        `SELECT id, status, assigned_manager_id FROM stall_owner_applications WHERE id = $1 FOR UPDATE`,
        [req.params.id],
      );
      const appRow = appRes.rows[0];
      if (!appRow) throw new HttpError(404, "Application not found.");

      if ((body.decision === "reject" || body.decision === "request_resubmission") && !body.reason) {
        throw new HttpError(400, "A reason or note is required.");
      }

      let nextStatus = appRow.status;
      if (body.decision === "approve") {
        const payRes = await client.query<{ payment_status: string }>(
          `SELECT payment_status FROM subscription_payments
           WHERE application_id = $1 ORDER BY created_at DESC LIMIT 1`,
          [appRow.id],
        );
        if (payRes.rows[0]?.payment_status !== "verified") {
          throw new HttpError(400, "Payment must be verified before approving the application.");
        }
        nextStatus = "manager_assignment_pending";
      } else if (body.decision === "reject") {
        nextStatus = "rejected";
      } else {
        nextStatus = "resubmission_required";
      }

      await client.query(
        `UPDATE stall_owner_applications
         SET status = $2,
             reviewed_by = $3,
             rejection_reason = CASE WHEN $2 = 'rejected' THEN $4 ELSE rejection_reason END,
             resubmission_notes = CASE WHEN $2 = 'resubmission_required' THEN $4 ELSE resubmission_notes END,
             admin_notes = COALESCE($5, admin_notes),
             updated_at = now()
         WHERE id = $1`,
        [appRow.id, nextStatus, req.user!.id, body.reason ?? null, body.adminNotes ?? null],
      );

      await client.query(
        `INSERT INTO application_status_history (application_id, from_status, to_status, actor_id, actor_role, note)
         VALUES ($1, $2, $3, $4, 'admin', $5)`,
        [
          appRow.id,
          appRow.status,
          nextStatus,
          req.user!.id,
          body.decision === "approve"
            ? "Application approved. Ready for manager assignment & activation."
            : `${body.decision === "reject" ? "Application rejected" : "Resubmission requested"}: ${body.reason}`,
        ],
      );

      return { status: nextStatus };
    });

    res.json(result);
  } catch (error) {
    next(error);
  }
});

adminOnboardingRouter.post("/api/admin/onboarding/applications/:id/assign-manager", async (req, res, next) => {
  try {
    const body = z.object({ managerId: z.string().uuid() }).parse(req.body);

    const result = await withTransaction(async (client) => {
      const appRes = await client.query<{ id: string; stall_id: string; status: string }>(
        `SELECT id, stall_id, status FROM stall_owner_applications WHERE id = $1 FOR UPDATE`,
        [req.params.id],
      );
      const appRow = appRes.rows[0];
      if (!appRow) throw new HttpError(404, "Application not found.");
      if (appRow.status === "rejected") {
        throw new HttpError(409, "Cannot assign a manager to a rejected application.");
      }

      const mgrRes = await client.query<{ id: string; full_name: string; role: string; status: string }>(
        `SELECT id, full_name, role, status FROM profiles WHERE id = $1 FOR UPDATE`,
        [body.managerId],
      );
      const manager = mgrRes.rows[0];
      if (!manager || manager.role !== "manager" || manager.status !== "active") {
        throw new HttpError(400, "Selected user is not an active manager.");
      }

      const existingAssignments = await client.query<{ stall_id: string }>(
        `SELECT stall_id FROM stall_managers WHERE manager_id = $1 FOR UPDATE`,
        [manager.id],
      );
      const alreadyAssignedHere = existingAssignments.rows.some((r) => r.stall_id === appRow.stall_id);
      if (!alreadyAssignedHere && existingAssignments.rows.length >= 10) {
        throw new HttpError(409, `${manager.full_name} already has the maximum 10 assigned stalls.`);
      }

      await client.query(
        `INSERT INTO stall_managers (manager_id, stall_id)
         VALUES ($1, $2)
         ON CONFLICT (manager_id, stall_id) DO NOTHING`,
        [manager.id, appRow.stall_id],
      );

      await client.query(
        `UPDATE stall_owner_applications
         SET assigned_manager_id = $2, updated_at = now()
         WHERE id = $1`,
        [appRow.id, manager.id],
      );

      await client.query(
        `INSERT INTO application_status_history (application_id, from_status, to_status, actor_id, actor_role, note)
         VALUES ($1, $2, $2, $3, 'admin', $4)`,
        [appRow.id, appRow.status, req.user!.id, `Assigned manager: ${manager.full_name}`],
      );

      return { assignedManagerId: manager.id, assignedManagerName: manager.full_name };
    });

    res.json(result);
  } catch (error) {
    next(error);
  }
});

adminOnboardingRouter.post("/api/admin/onboarding/applications/:id/activate", async (req, res, next) => {
  try {
    const result = await withTransaction(async (client) => {
      const appRes = await client.query<{
        id: string;
        user_id: string | null;
        owner_name: string;
        owner_email: string;
        owner_mobile: string;
        business_name: string;
        stall_id: string;
        stall_name: string;
        category_id: string;
        draft_menu_items: Array<{ name: string; price: number; diet: "veg" | "nonveg" | "egg"; description?: string }>;
        plan_id: string;
        status: string;
        assigned_manager_id: string | null;
      }>(
        `SELECT * FROM stall_owner_applications WHERE id = $1 FOR UPDATE`,
        [req.params.id],
      );
      const appRow = appRes.rows[0];
      if (!appRow) throw new HttpError(404, "Application not found.");
      if (appRow.status === "rejected") throw new HttpError(409, "Rejected applications cannot be activated.");
      if (!appRow.assigned_manager_id) {
        throw new HttpError(400, "Assign a manager before activating the stall owner account.");
      }

      const payRes = await client.query<{ payment_status: string }>(
        `SELECT payment_status FROM subscription_payments
         WHERE application_id = $1 ORDER BY created_at DESC LIMIT 1`,
        [appRow.id],
      );
      if (payRes.rows[0]?.payment_status !== "verified") {
        throw new HttpError(400, "Payment must be verified before activating the stall owner account.");
      }

      const planRes = await client.query<{ max_food_items: number; entitlements: Record<string, unknown> }>(
        `SELECT max_food_items, entitlements FROM subscription_plans WHERE id = $1`,
        [appRow.plan_id],
      );
      const plan = planRes.rows[0];
      if (!plan) throw new HttpError(500, "Subscription plan record missing.");

      let ownerUserId = appRow.user_id;
      if (!ownerUserId) {
        const existingProfile = await client.query<{ id: string }>(
          `SELECT id FROM profiles WHERE lower(email) = lower($1) OR mobile = $2 LIMIT 1`,
          [appRow.owner_email, appRow.owner_mobile],
        );
        if (existingProfile.rows[0]) {
          ownerUserId = existingProfile.rows[0].id;
        } else {
          const newUserId = randomUUID();
          const tempPassHash = await bcrypt.hash(randomBytes(24).toString("hex"), 10);
          await client.query(
            `INSERT INTO app_users (id, email, password_hash, email_confirmed_at, phone, phone_confirmed_at)
             VALUES ($1, $2, $3, now(), $4, now())`,
            [newUserId, appRow.owner_email.toLowerCase(), tempPassHash, appRow.owner_mobile],
          );
          await client.query(
            `INSERT INTO profiles (id, email, full_name, mobile, role, status)
             VALUES ($1, $2, $3, $4, 'user', 'active')`,
            [newUserId, appRow.owner_email.toLowerCase(), appRow.owner_name, appRow.owner_mobile],
          );
          ownerUserId = newUserId;
        }
        await client.query(
          `UPDATE stall_owner_applications SET user_id = $2 WHERE id = $1`,
          [appRow.id, ownerUserId],
        );
      }

      await client.query(
        `UPDATE stalls
         SET owner_id = $2,
             name = $3,
             vendor = $4,
             main_category = COALESCE(NULLIF(main_category, ''), 'food'),
             featured = $5,
             status = 'active',
             updated_at = now()
         WHERE id = $1`,
        [appRow.stall_id, ownerUserId, appRow.stall_name, appRow.business_name, Boolean(plan.entitlements?.priority_placement)],
      );

      const existingMenuCount = await client.query<{ count: string }>(
        `SELECT COUNT(*)::text AS count FROM menu_items WHERE stall_id = $1`,
        [appRow.stall_id],
      );
      if (Number(existingMenuCount.rows[0]?.count ?? 0) === 0 && Array.isArray(appRow.draft_menu_items)) {
        const items = appRow.draft_menu_items.slice(0, plan.max_food_items);
        for (const item of items) {
          await client.query(
            `INSERT INTO menu_items (id, stall_id, name, price, diet, section, category_id, description, available)
             VALUES ($1, $2, $3, $4, $5, 'Mains', $6, $7, true)`,
            [
              `item-${randomUUID().slice(0, 8)}`,
              appRow.stall_id,
              item.name,
              item.price,
              item.diet ?? "veg",
              appRow.category_id,
              item.description ?? "",
            ],
          );
        }
      }

      const accountRes = await client.query(
        `INSERT INTO stall_owner_accounts (
           user_id, application_id, stall_id, plan_id, assigned_manager_id, account_status, expires_at, activated_by
         ) VALUES ($1, $2, $3, $4, $5, 'active', '2027-01-10T23:59:59+05:30', $6)
         ON CONFLICT (application_id) DO UPDATE SET
           assigned_manager_id = EXCLUDED.assigned_manager_id,
           account_status = 'active',
           updated_at = now()
         RETURNING *`,
        [ownerUserId, appRow.id, appRow.stall_id, appRow.plan_id, appRow.assigned_manager_id, req.user!.id],
      );

      await client.query(
        `UPDATE stall_owner_applications SET status = 'approved_activated', updated_at = now() WHERE id = $1`,
        [appRow.id],
      );

      await client.query(
        `INSERT INTO application_status_history (application_id, from_status, to_status, actor_id, actor_role, note)
         VALUES ($1, $2, 'approved_activated', $3, 'admin', 'Stall owner account approved and activated.')`,
        [appRow.id, appRow.status, req.user!.id],
      );

      return accountRes.rows[0];
    });

    res.json({ activated: true, ownerAccount: result });
  } catch (error) {
    next(error);
  }
});

adminOnboardingRouter.patch("/api/admin/onboarding/owners/:id/status", async (req, res, next) => {
  try {
    const body = z.object({ status: z.enum(["active", "suspended"]) }).parse(req.body);
    const { rows } = await query(
      `UPDATE stall_owner_accounts SET account_status = $2, updated_at = now() WHERE id = $1 RETURNING *`,
      [req.params.id, body.status],
    );
    if (!rows[0]) throw new HttpError(404, "Stall owner account not found.");
    res.json({ ownerAccount: rows[0] });
  } catch (error) {
    next(error);
  }
});

adminOnboardingRouter.get("/api/admin/onboarding/payments/:paymentId/screenshot", async (req, res, next) => {
  try {
    const { rows } = await query<{ screenshot_path: string; screenshot_mime: string }>(
      `SELECT screenshot_path, screenshot_mime FROM subscription_payments WHERE id = $1`,
      [req.params.paymentId],
    );
    const payment = rows[0];
    if (!payment) throw new HttpError(404, "Payment record not found.");
    const buffer = await readPrivatePaymentScreenshot(payment.screenshot_path);
    res.setHeader("Content-Type", payment.screenshot_mime);
    res.setHeader("Cache-Control", "no-store");
    res.send(buffer);
  } catch (error) {
    next(error);
  }
});
