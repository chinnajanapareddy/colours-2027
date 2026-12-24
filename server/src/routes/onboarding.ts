import { randomBytes } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { query, withTransaction } from "../db/pool.js";
import { savePrivatePaymentScreenshot } from "../files/media.js";
import { requireAuth } from "../middleware/auth.js";
import { HttpError } from "../middleware/error.js";

export const onboardingRouter = Router();

function normalizeIndianMobile(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  const ten = digits.length === 12 && digits.startsWith("91")
    ? digits.slice(2)
    : digits.length === 11 && digits.startsWith("0")
      ? digits.slice(1)
      : digits;
  if (!/^[6-9]\d{9}$/.test(ten)) {
    throw new HttpError(400, "Enter a valid 10-digit Indian mobile number.");
  }
  return `+91${ten}`;
}

function generateApplicationCode(): string {
  return `COL27-OWN-${randomBytes(3).toString("hex").toUpperCase()}`;
}

const DraftMenuItemSchema = z.object({
  name: z.string().trim().min(2).max(100),
  price: z.coerce.number().min(0).max(50000),
  diet: z.enum(["veg", "nonveg", "egg"]).default("veg"),
  description: z.string().trim().max(400).default(""),
});

const CreateApplicationSchema = z.object({
  ownerName: z.string().trim().min(2).max(120),
  ownerEmail: z.string().trim().email().max(180),
  ownerMobile: z.string().trim().min(10).max(20),
  businessName: z.string().trim().min(2).max(140),
  stallId: z.string().trim().min(1).max(80),
  stallName: z.string().trim().min(2).max(140),
  categoryId: z.string().trim().min(1).max(80),
  expectedMenuSize: z.coerce.number().int().min(1).max(50),
  draftMenuItems: z.array(DraftMenuItemSchema).max(20).default([]),
  planId: z.enum(["starter", "growth", "premium"]),
});

const SubmitPaymentSchema = z.object({
  ownerMobile: z.string().trim().min(10).max(20).optional(),
  utrNumber: z.string().trim().regex(/^[a-zA-Z0-9]{8,30}$/, "Enter a valid 8–30 character alphanumeric UTR / transaction reference."),
  fileName: z.string().trim().min(1).max(120),
  contentType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  base64: z.string().min(20),
});

onboardingRouter.get("/api/onboarding/plans", async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT id, name, tagline, badge, price_inr, target_audience, max_food_items,
              features, unavailable_features, entitlements, is_recommended, sort_order
       FROM subscription_plans
       WHERE is_active = true
       ORDER BY sort_order ASC`,
    );
    res.json({ plans: rows });
  } catch (error) {
    next(error);
  }
});

onboardingRouter.get("/api/onboarding/payment-settings", async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT upi_id, upi_name, qr_image_url, instructions, updated_at
       FROM subscription_payment_settings
       WHERE id = 'default'`,
    );
    res.json({
      settings: rows[0] ?? {
        upi_id: "colours2027@upi",
        upi_name: "COLOURS 2027 Aditya University",
        qr_image_url: "",
        instructions: "Pay the exact subscription amount using any UPI app, upload the payment screenshot, and enter the UTR number.",
      },
    });
  } catch (error) {
    next(error);
  }
});

onboardingRouter.get("/api/onboarding/stalls/available", async (_req, res, next) => {
  try {
    const [stallsResult, categoriesResult] = await Promise.all([
      query(
        `SELECT s.id, s.stall_number, s.name, s.vendor, s.main_category, s.status,
                ms.side, ms.zone, ms.number AS map_number
         FROM stalls s
         LEFT JOIN map_slots ms ON ms.stall_id = s.id
         WHERE s.owner_id IS NULL
           AND NOT EXISTS (
             SELECT 1 FROM stall_owner_applications a
             WHERE a.stall_id = s.id AND a.status <> 'rejected'
           )
         ORDER BY COALESCE(NULLIF(regexp_replace(COALESCE(s.stall_number, ms.number, ''), '\\D', '', 'g'), '')::int, 9999), s.name ASC`,
      ),
      query(
        `SELECT id, name, short, section
         FROM categories
         WHERE is_prohibited = false
         ORDER BY sort_order ASC, name ASC`,
      ),
    ]);
    res.json({
      stalls: stallsResult.rows,
      categories: categoriesResult.rows,
    });
  } catch (error) {
    next(error);
  }
});

onboardingRouter.post("/api/onboarding/applications", async (req, res, next) => {
  try {
    const body = CreateApplicationSchema.parse(req.body);
    const normalizedMobile = normalizeIndianMobile(body.ownerMobile);
    const normalizedEmail = body.ownerEmail.toLowerCase();

    const result = await withTransaction(async (client) => {
      const planRes = await client.query<{
        id: string;
        name: string;
        price_inr: number;
        max_food_items: number;
      }>(
        `SELECT id, name, price_inr, max_food_items
         FROM subscription_plans
         WHERE id = $1 AND is_active = true`,
        [body.planId],
      );
      const plan = planRes.rows[0];
      if (!plan) throw new HttpError(400, "Selected subscription plan is not available.");

      if (body.draftMenuItems.length > plan.max_food_items) {
        throw new HttpError(
          400,
          `${plan.name} allows up to ${plan.max_food_items} food items. Reduce items or choose a higher plan.`,
        );
      }
      if (body.expectedMenuSize > plan.max_food_items) {
        throw new HttpError(
          400,
          `${plan.name} supports up to ${plan.max_food_items} food items. Please adjust expected menu size or select Growth/Premium.`,
        );
      }

      const stallRes = await client.query<{
        id: string;
        stall_number: string | null;
        owner_id: string | null;
      }>(
        `SELECT id, stall_number, owner_id FROM stalls WHERE id = $1 FOR UPDATE`,
        [body.stallId],
      );
      const stall = stallRes.rows[0];
      if (!stall) throw new HttpError(404, "Selected official stall was not found.");
      if (stall.owner_id) {
        throw new HttpError(409, "This stall already has an active registered owner.");
      }

      const dupRes = await client.query(
        `SELECT id FROM stall_owner_applications WHERE stall_id = $1 AND status <> 'rejected' LIMIT 1`,
        [body.stallId],
      );
      if (dupRes.rows.length > 0) {
        throw new HttpError(409, "An active onboarding application already exists for this stall number.");
      }

      const catRes = await client.query(`SELECT id FROM categories WHERE id = $1`, [body.categoryId]);
      if (catRes.rows.length === 0) throw new HttpError(400, "Invalid food category.");

      const stallNumber = stall.stall_number || body.stallId;
      let applicationCode = generateApplicationCode();
      for (let attempt = 0; attempt < 5; attempt++) {
        const exists = await client.query(
          `SELECT 1 FROM stall_owner_applications WHERE application_code = $1`,
          [applicationCode],
        );
        if (exists.rows.length === 0) break;
        applicationCode = generateApplicationCode();
      }

      const inserted = await client.query<{
        id: string;
        application_code: string;
        status: string;
        quoted_amount_inr: number;
        created_at: string;
      }>(
        `INSERT INTO stall_owner_applications (
          application_code, user_id, owner_name, owner_email, owner_mobile,
          business_name, stall_id, stall_number, stall_name, category_id,
          expected_menu_size, draft_menu_items, plan_id, quoted_amount_inr, status
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,'payment_pending')
        RETURNING id, application_code, status, quoted_amount_inr, created_at`,
        [
          applicationCode,
          req.user?.id ?? null,
          body.ownerName,
          normalizedEmail,
          normalizedMobile,
          body.businessName,
          body.stallId,
          stallNumber,
          body.stallName,
          body.categoryId,
          body.expectedMenuSize,
          JSON.stringify(body.draftMenuItems),
          plan.id,
          plan.price_inr,
        ],
      );

      const appRow = inserted.rows[0];
      await client.query(
        `INSERT INTO application_status_history (application_id, from_status, to_status, actor_id, actor_role, note)
         VALUES ($1, NULL, 'submitted', $2, $3, 'Application submitted by stall owner.')`,
        [appRow.id, req.user?.id ?? null, req.user?.role ?? "applicant"],
      );
      await client.query(
        `INSERT INTO application_status_history (application_id, from_status, to_status, actor_id, actor_role, note)
         VALUES ($1, 'submitted', 'payment_pending', $2, 'system', 'Awaiting subscription payment proof & UTR submission.')`,
        [appRow.id, req.user?.id ?? null],
      );

      return {
        ...appRow,
        planName: plan.name,
        stallNumber,
      };
    });

    res.status(201).json({ application: result });
  } catch (error) {
    next(error);
  }
});

onboardingRouter.post("/api/onboarding/applications/:code/payment", async (req, res, next) => {
  try {
    const code = req.params.code.trim().toUpperCase();
    const body = SubmitPaymentSchema.parse(req.body);
    const normalizedUtr = body.utrNumber.toUpperCase();

    const appLookup = await query<{
      id: string;
      user_id: string | null;
      owner_mobile: string;
      plan_id: string;
      quoted_amount_inr: number;
      status: string;
    }>(
      `SELECT id, user_id, owner_mobile, plan_id, quoted_amount_inr, status
       FROM stall_owner_applications
       WHERE application_code = $1`,
      [code],
    );
    const appRow = appLookup.rows[0];
    if (!appRow) throw new HttpError(404, "Application not found.");

    const matchesOwnerUser = Boolean(req.user && appRow.user_id && req.user.id === appRow.user_id);
    const matchesMobile = body.ownerMobile
      ? normalizeIndianMobile(body.ownerMobile) === appRow.owner_mobile
      : false;

    if (!matchesOwnerUser && !matchesMobile) {
      throw new HttpError(403, "Provide the registered owner mobile number or sign in as the applicant to submit payment.");
    }

    if (!["submitted", "payment_pending", "resubmission_required"].includes(appRow.status)) {
      throw new HttpError(409, `Payment cannot be submitted while application status is "${appRow.status}".`);
    }

    const saved = await savePrivatePaymentScreenshot(code, body.fileName, body.contentType, body.base64);

    const updated = await withTransaction(async (client) => {
      const utrDup = await client.query(
        `SELECT id FROM subscription_payments WHERE upper(utr_number) = $1 AND payment_status <> 'rejected' LIMIT 1`,
        [normalizedUtr],
      );
      if (utrDup.rows.length > 0) {
        throw new HttpError(409, "This UTR / transaction reference number has already been submitted.");
      }

      const paymentRes = await client.query<{
        id: string;
        utr_number: string;
        amount_inr: number;
        payment_status: string;
        created_at: string;
      }>(
        `INSERT INTO subscription_payments (application_id, plan_id, amount_inr, utr_number, screenshot_path, screenshot_mime, payment_status)
         VALUES ($1, $2, $3, $4, $5, $6, 'pending')
         RETURNING id, utr_number, amount_inr, payment_status, created_at`,
        [appRow.id, appRow.plan_id, appRow.quoted_amount_inr, normalizedUtr, saved.relativePath, saved.mimeType],
      );

      await client.query(
        `UPDATE stall_owner_applications
         SET status = 'under_review', resubmission_notes = NULL, updated_at = now()
         WHERE id = $1`,
        [appRow.id],
      );

      await client.query(
        `INSERT INTO application_status_history (application_id, from_status, to_status, actor_id, actor_role, note)
         VALUES ($1, $2, 'under_review', $3, $4, 'Payment screenshot and UTR submitted for verification.')`,
        [appRow.id, appRow.status, req.user?.id ?? null, req.user?.role ?? "applicant"],
      );

      return paymentRes.rows[0];
    });

    res.status(201).json({
      payment: updated,
      applicationCode: code,
      status: "under_review",
    });
  } catch (error) {
    next(error);
  }
});

onboardingRouter.get("/api/onboarding/applications/track", async (req, res, next) => {
  try {
    const code = String(req.query.code ?? "").trim().toUpperCase();
    const mobileRaw = String(req.query.mobile ?? "").trim();
    if (!code) throw new HttpError(400, "Application ID is required.");

    const { rows } = await query<{
      id: string;
      application_code: string;
      user_id: string | null;
      owner_name: string;
      owner_mobile: string;
      business_name: string;
      stall_id: string;
      stall_number: string;
      stall_name: string;
      plan_id: string;
      plan_name: string;
      plan_tagline: string;
      quoted_amount_inr: number;
      status: string;
      rejection_reason: string | null;
      resubmission_notes: string | null;
      assigned_manager_name: string | null;
      created_at: string;
      updated_at: string;
    }>(
      `SELECT a.id, a.application_code, a.user_id, a.owner_name, a.owner_mobile, a.business_name,
              a.stall_id, a.stall_number, a.stall_name, a.plan_id, p.name AS plan_name, p.tagline AS plan_tagline,
              a.quoted_amount_inr, a.status, a.rejection_reason, a.resubmission_notes,
              m.full_name AS assigned_manager_name, a.created_at, a.updated_at
       FROM stall_owner_applications a
       JOIN subscription_plans p ON p.id = a.plan_id
       LEFT JOIN profiles m ON m.id = a.assigned_manager_id
       WHERE a.application_code = $1`,
      [code],
    );

    const appRow = rows[0];
    if (!appRow) throw new HttpError(404, "Application not found.");

    const isOwnerUser = Boolean(req.user && appRow.user_id && req.user.id === appRow.user_id);
    const isAdminOrManager = req.user?.role === "admin" || req.user?.role === "manager";
    const mobileMatches = mobileRaw ? normalizeIndianMobile(mobileRaw) === appRow.owner_mobile : false;

    if (!isOwnerUser && !isAdminOrManager && !mobileMatches) {
      throw new HttpError(403, "Enter the registered mobile number to track this application.");
    }

    const [paymentsRes, historyRes] = await Promise.all([
      query(
        `SELECT id, amount_inr, utr_number, payment_status, rejection_reason, created_at, verified_at
         FROM subscription_payments
         WHERE application_id = $1
         ORDER BY created_at DESC`,
        [appRow.id],
      ),
      query(
        `SELECT from_status, to_status, note, created_at
         FROM application_status_history
         WHERE application_id = $1
         ORDER BY created_at ASC`,
        [appRow.id],
      ),
    ]);

    res.json({
      application: {
        applicationCode: appRow.application_code,
        ownerName: appRow.owner_name,
        businessName: appRow.business_name,
        stallId: appRow.stall_id,
        stallNumber: appRow.stall_number,
        stallName: appRow.stall_name,
        planId: appRow.plan_id,
        planName: appRow.plan_name,
        planTagline: appRow.plan_tagline,
        quotedAmountInr: appRow.quoted_amount_inr,
        status: appRow.status,
        rejectionReason: appRow.rejection_reason,
        resubmissionNotes: appRow.resubmission_notes,
        assignedManagerName: appRow.status === "approved_activated" ? appRow.assigned_manager_name : null,
        createdAt: appRow.created_at,
        updatedAt: appRow.updated_at,
      },
      payments: paymentsRes.rows,
      history: historyRes.rows,
    });
  } catch (error) {
    next(error);
  }
});

onboardingRouter.get("/api/onboarding/my-applications", requireAuth, async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT a.application_code, a.business_name, a.stall_number, a.stall_name,
              a.plan_id, p.name AS plan_name, a.quoted_amount_inr, a.status,
              a.rejection_reason, a.resubmission_notes, a.created_at, a.updated_at
       FROM stall_owner_applications a
       JOIN subscription_plans p ON p.id = a.plan_id
       WHERE a.user_id = $1
       ORDER BY a.created_at DESC`,
      [req.user!.id],
    );
    res.json({ applications: rows });
  } catch (error) {
    next(error);
  }
});
