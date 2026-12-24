import { Router } from "express";
import { z } from "zod";
import { query, withTransaction } from "../db/pool.js";
import { readPrivatePaymentScreenshot } from "../files/media.js";
import { requireRole } from "../middleware/auth.js";
import { HttpError } from "../middleware/error.js";

export const managerOnboardingRouter = Router();

managerOnboardingRouter.use("/api/manager/onboarding", requireRole("manager", "admin"));

managerOnboardingRouter.get("/api/manager/onboarding/requests", async (req, res, next) => {
  try {
    const isAdmin = req.user!.role === "admin";
    const { rows } = await query(
      `SELECT a.id, a.application_code, a.owner_name, a.owner_email, a.owner_mobile,
              a.business_name, a.stall_id, a.stall_number, a.stall_name, a.category_id,
              a.expected_menu_size, a.draft_menu_items, a.plan_id, a.quoted_amount_inr,
              a.status, a.manager_remarks, a.resubmission_notes, a.created_at, a.updated_at,
              sp.name AS plan_name, sp.max_food_items,
              lp.id AS latest_payment_id, lp.utr_number AS latest_utr, lp.payment_status AS latest_payment_status
       FROM stall_owner_applications a
       JOIN subscription_plans sp ON sp.id = a.plan_id
       LEFT JOIN LATERAL (
         SELECT id, utr_number, payment_status
         FROM subscription_payments
         WHERE application_id = a.id
         ORDER BY created_at DESC LIMIT 1
       ) lp ON true
       WHERE ($1::boolean = true OR a.assigned_manager_id = $2)
       ORDER BY a.updated_at DESC`,
      [isAdmin, req.user!.id],
    );
    res.json({ requests: rows });
  } catch (error) {
    next(error);
  }
});

managerOnboardingRouter.get("/api/manager/onboarding/requests/:id", async (req, res, next) => {
  try {
    const isAdmin = req.user!.role === "admin";
    const appRes = await query(
      `SELECT a.*, sp.name AS plan_name, sp.max_food_items
       FROM stall_owner_applications a
       JOIN subscription_plans sp ON sp.id = a.plan_id
       WHERE a.id = $1 AND ($2::boolean = true OR a.assigned_manager_id = $3)`,
      [req.params.id, isAdmin, req.user!.id],
    );
    if (!appRes.rows[0]) throw new HttpError(404, "Assigned stall request not found.");

    const [paymentsRes, historyRes] = await Promise.all([
      query(
        `SELECT id, amount_inr, utr_number, payment_status, rejection_reason, created_at, verified_at
         FROM subscription_payments WHERE application_id = $1 ORDER BY created_at DESC`,
        [req.params.id],
      ),
      query(
        `SELECT from_status, to_status, actor_role, note, created_at
         FROM application_status_history WHERE application_id = $1 ORDER BY created_at ASC`,
        [req.params.id],
      ),
    ]);

    res.json({
      request: appRes.rows[0],
      payments: paymentsRes.rows,
      history: historyRes.rows,
    });
  } catch (error) {
    next(error);
  }
});

managerOnboardingRouter.post("/api/manager/onboarding/requests/:id/review", async (req, res, next) => {
  try {
    const body = z.object({
      action: z.enum(["add_remarks", "forward_to_admin", "request_resubmission"]),
      remarks: z.string().trim().min(3).max(500),
    }).parse(req.body);
    const isAdmin = req.user!.role === "admin";

    const result = await withTransaction(async (client) => {
      const appRes = await client.query<{
        id: string;
        status: string;
        assigned_manager_id: string | null;
      }>(
        `SELECT id, status, assigned_manager_id FROM stall_owner_applications WHERE id = $1 FOR UPDATE`,
        [req.params.id],
      );
      const appRow = appRes.rows[0];
      if (!appRow) throw new HttpError(404, "Application not found.");
      if (!isAdmin && appRow.assigned_manager_id !== req.user!.id) {
        throw new HttpError(403, "You are not assigned to this stall onboarding request.");
      }

      let nextStatus = appRow.status;
      if (body.action === "forward_to_admin" && ["under_review", "payment_approved"].includes(appRow.status)) {
        nextStatus = "manager_assignment_pending";
      } else if (body.action === "request_resubmission") {
        nextStatus = "resubmission_required";
      }

      await client.query(
        `UPDATE stall_owner_applications
         SET manager_remarks = $2,
             status = $3,
             resubmission_notes = CASE WHEN $3 = 'resubmission_required' THEN $2 ELSE resubmission_notes END,
             updated_at = now()
         WHERE id = $1`,
        [appRow.id, body.remarks, nextStatus],
      );

      await client.query(
        `INSERT INTO application_status_history (application_id, from_status, to_status, actor_id, actor_role, note)
         VALUES ($1, $2, $3, $4, 'manager', $5)`,
        [appRow.id, appRow.status, nextStatus, req.user!.id, `Manager review (${body.action}): ${body.remarks}`],
      );

      return { status: nextStatus };
    });

    res.json(result);
  } catch (error) {
    next(error);
  }
});

managerOnboardingRouter.get("/api/manager/onboarding/payments/:paymentId/screenshot", async (req, res, next) => {
  try {
    const isAdmin = req.user!.role === "admin";
    const { rows } = await query<{
      screenshot_path: string;
      screenshot_mime: string;
      assigned_manager_id: string | null;
    }>(
      `SELECT sp.screenshot_path, sp.screenshot_mime, a.assigned_manager_id
       FROM subscription_payments sp
       JOIN stall_owner_applications a ON a.id = sp.application_id
       WHERE sp.id = $1`,
      [req.params.paymentId],
    );
    const record = rows[0];
    if (!record) throw new HttpError(404, "Payment record not found.");
    if (!isAdmin && record.assigned_manager_id !== req.user!.id) {
      throw new HttpError(403, "Access denied to payment screenshot.");
    }
    const buffer = await readPrivatePaymentScreenshot(record.screenshot_path);
    res.setHeader("Content-Type", record.screenshot_mime);
    res.setHeader("Cache-Control", "no-store");
    res.send(buffer);
  } catch (error) {
    next(error);
  }
});
