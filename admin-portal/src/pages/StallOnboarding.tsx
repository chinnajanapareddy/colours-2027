import { useCallback, useEffect, useState } from "react";
import { getAccessToken } from "../lib/session";

interface OnboardingApp {
  id: string;
  application_code: string;
  owner_name: string;
  owner_email: string;
  owner_mobile: string;
  business_name: string;
  stall_id: string;
  stall_number: string;
  stall_name: string;
  category_name: string | null;
  expected_menu_size: number;
  draft_menu_items: Array<{ name: string; price: number; diet: string; description?: string }>;
  plan_id: string;
  plan_name: string;
  max_food_items: number;
  quoted_amount_inr: number;
  status: string;
  assigned_manager_id: string | null;
  assigned_manager_name: string | null;
  latest_payment_id: string | null;
  latest_utr: string | null;
  latest_payment_status: string | null;
  owner_account_id: string | null;
  owner_account_status: string | null;
  rejection_reason: string | null;
  resubmission_notes: string | null;
  manager_remarks: string | null;
  created_at: string;
}

interface ManagerOption {
  id: string;
  full_name: string;
  email: string;
  assigned_stalls_count: number;
}

interface PaymentSettings {
  upi_id: string;
  upi_name: string;
  qr_image_url: string;
  instructions: string;
}

async function apiFetch<T>(url: string, init: RequestInit = {}): Promise<T> {
  const token = getAccessToken();
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const res = await fetch(url, { ...init, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  return data as T;
}

export function StallOnboarding() {
  const [apps, setApps] = useState<OnboardingApp[]>([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<{
    application: OnboardingApp;
    payments: Array<{ id: string; utr_number: string; amount_inr: number; payment_status: string; rejection_reason: string | null; created_at: string }>;
    history: Array<{ to_status: string; note: string; actor_name: string | null; created_at: string }>;
    managers: ManagerOption[];
  } | null>(null);
  const [screenshotUrl, setScreenshotUrl] = useState<string | null>(null);
  const [reasonInput, setReasonInput] = useState("");
  const [managerId, setManagerId] = useState("");

  // Payment settings state
  const [showSettings, setShowSettings] = useState(false);
  const [settings, setSettings] = useState<PaymentSettings>({
    upi_id: "",
    upi_name: "",
    qr_image_url: "",
    instructions: "",
  });

  const loadList = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (statusFilter !== "all") qs.set("status", statusFilter);
      if (search.trim()) qs.set("search", search.trim());
      const [appsRes, settingsRes] = await Promise.all([
        apiFetch<{ applications: OnboardingApp[] }>(`/api/admin/onboarding/applications?${qs.toString()}`),
        apiFetch<{ settings: PaymentSettings | null }>("/api/admin/onboarding/payment-settings"),
      ]);
      setApps(appsRes.applications);
      if (settingsRes.settings) setSettings(settingsRes.settings);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load onboarding applications.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  const loadDetail = async (id: string) => {
    setSelectedId(id);
    setError(null);
    setScreenshotUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    try {
      const data = await apiFetch<NonNullable<typeof detail>>(`/api/admin/onboarding/applications/${id}`);
      setDetail(data);
      setManagerId(data.application.assigned_manager_id || data.managers[0]?.id || "");
      const latestPayment = data.payments[0];
      if (latestPayment) {
        const token = getAccessToken();
        const imgRes = await fetch(`/api/admin/onboarding/payments/${latestPayment.id}/screenshot`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (imgRes.ok) {
          const blob = await imgRes.blob();
          setScreenshotUrl(URL.createObjectURL(blob));
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load application details.");
    }
  };

  const runAction = async (fn: () => Promise<void>, okMsg: string) => {
    setError(null);
    setMessage(null);
    try {
      await fn();
      setMessage(okMsg);
      await loadList();
      if (selectedId) await loadDetail(selectedId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Stall Onboarding</h1>
          <p className="text-sm text-muted">
            Review vendor applications, verify UPI payments, assign managers (max 10 stalls), and activate owner accounts.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowSettings((v) => !v)}
          className="rounded-xl border border-line bg-white px-4 py-2 text-sm font-semibold hover:bg-soft"
        >
          {showSettings ? "Hide UPI Settings" : "UPI & QR Settings"}
        </button>
      </div>

      {error && <div className="card border-bad/30 bg-red-50 p-4 text-sm font-semibold text-bad">{error}</div>}
      {message && <div className="card border-good/30 bg-emerald-50 p-4 text-sm font-semibold text-good">{message}</div>}

      {showSettings && (
        <div className="card space-y-3 p-5">
          <h2 className="text-base font-bold">Subscription UPI Payment Configuration</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              className="input"
              placeholder="UPI ID (e.g. colours2027@upi)"
              value={settings.upi_id}
              onChange={(e) => setSettings((s) => ({ ...s, upi_id: e.target.value }))}
            />
            <input
              className="input"
              placeholder="Payee Name"
              value={settings.upi_name}
              onChange={(e) => setSettings((s) => ({ ...s, upi_name: e.target.value }))}
            />
            <input
              className="input sm:col-span-2"
              placeholder="Optional QR Image URL (leave blank to auto-generate UPI QR)"
              value={settings.qr_image_url}
              onChange={(e) => setSettings((s) => ({ ...s, qr_image_url: e.target.value }))}
            />
            <textarea
              className="input sm:col-span-2"
              rows={2}
              placeholder="Payment instructions"
              value={settings.instructions}
              onChange={(e) => setSettings((s) => ({ ...s, instructions: e.target.value }))}
            />
          </div>
          <button
            type="button"
            onClick={() =>
              void runAction(
                () =>
                  apiFetch("/api/admin/onboarding/payment-settings", {
                    method: "PATCH",
                    body: JSON.stringify({
                      upiId: settings.upi_id,
                      upiName: settings.upi_name,
                      qrImageUrl: settings.qr_image_url,
                      instructions: settings.instructions,
                    }),
                  }),
                "UPI payment settings saved.",
              )
            }
            className="rounded-xl bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-white"
          >
            Save UPI Settings
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="card flex flex-wrap items-center gap-3 p-4">
        <select
          className="input max-w-xs"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="all">All Applications</option>
          <option value="payment_pending">Payment Pending</option>
          <option value="under_review">Under Review</option>
          <option value="payment_approved">Payment Approved</option>
          <option value="manager_assignment_pending">Pending Manager Assignment</option>
          <option value="approved_activated">Approved &amp; Activated</option>
          <option value="resubmission_required">Resubmission Required</option>
          <option value="rejected">Rejected</option>
        </select>
        <input
          className="input max-w-sm"
          placeholder="Search code, owner, stall, UTR..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Applications list */}
        <div className="card overflow-hidden lg:col-span-6">
          <div className="border-b border-line px-4 py-3 text-sm font-bold">
            Applications ({apps.length})
          </div>
          {loading ? (
            <div className="p-6 text-sm text-muted">Loading applications...</div>
          ) : apps.length === 0 ? (
            <div className="p-6 text-sm text-muted">No stall onboarding applications match this filter.</div>
          ) : (
            <div className="divide-y divide-line">
              {apps.map((app) => (
                <button
                  type="button"
                  key={app.id}
                  onClick={() => void loadDetail(app.id)}
                  className={`w-full px-4 py-3.5 text-left transition hover:bg-soft/60 ${
                    selectedId === app.id ? "bg-soft" : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-brand">{app.application_code}</span>
                    <span className="rounded-full bg-soft px-2.5 py-0.5 text-[11px] font-bold">
                      {app.status}
                    </span>
                  </div>
                  <div className="mt-1 font-bold">
                    Stall {app.stall_number} · {app.stall_name}
                  </div>
                  <div className="text-xs text-muted">
                    {app.owner_name} ({app.owner_mobile}) · {app.plan_name} (₹{app.quoted_amount_inr})
                  </div>
                  {app.latest_utr && (
                    <div className="mt-1 font-mono text-[11px] text-muted">
                      UTR: {app.latest_utr} ({app.latest_payment_status})
                    </div>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Review Drawer/Panel */}
        <div className="card p-5 lg:col-span-6">
          {!detail ? (
            <p className="text-sm text-muted">Select an application from the list to inspect payment proof, assign a manager, and activate.</p>
          ) : (
            <div className="space-y-4">
              <div className="border-b border-line pb-3">
                <div className="font-mono text-xs font-bold text-brand">{detail.application.application_code}</div>
                <h2 className="text-xl font-bold">{detail.application.stall_name}</h2>
                <p className="text-xs text-muted">
                  Owner: {detail.application.owner_name} · {detail.application.owner_email} · {detail.application.owner_mobile}
                </p>
                <p className="mt-1 text-xs font-semibold">
                  Stall #{detail.application.stall_number} · Plan: {detail.application.plan_name} (₹{detail.application.quoted_amount_inr}, max {detail.application.max_food_items} items)
                </p>
              </div>

              {detail.application.draft_menu_items?.length > 0 && (
                <div>
                  <h3 className="mb-1 text-xs font-bold uppercase text-muted">Submitted Menu Items</h3>
                  <ul className="space-y-1 text-xs">
                    {detail.application.draft_menu_items.map((m, i) => (
                      <li key={i} className="flex justify-between rounded-lg bg-soft/60 px-3 py-1.5">
                        <span>{m.name} ({m.diet})</span>
                        <strong>₹{m.price}</strong>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {detail.payments[0] && (
                <div className="space-y-2 rounded-2xl border border-line p-3.5">
                  <div className="flex items-center justify-between text-xs">
                    <span>UTR: <strong className="font-mono">{detail.payments[0].utr_number}</strong></span>
                    <span className="font-bold uppercase">{detail.payments[0].payment_status}</span>
                  </div>
                  {screenshotUrl && (
                    <img
                      src={screenshotUrl}
                      alt="UPI payment proof"
                      className="max-h-64 w-full rounded-xl border border-line object-contain bg-black/5"
                    />
                  )}
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        void runAction(
                          () =>
                            apiFetch(`/api/admin/onboarding/applications/${detail.application.id}/verify-payment`, {
                              method: "POST",
                              body: JSON.stringify({ decision: "verified" }),
                            }),
                          "Payment marked as verified.",
                        )
                      }
                      className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white"
                    >
                      Verify Payment
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void runAction(
                          () =>
                            apiFetch(`/api/admin/onboarding/applications/${detail.application.id}/verify-payment`, {
                              method: "POST",
                              body: JSON.stringify({
                                decision: "rejected",
                                reason: reasonInput || "Payment screenshot or UTR could not be verified.",
                              }),
                            }),
                          "Payment rejected & resubmission requested.",
                        )
                      }
                      className="rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white"
                    >
                      Reject Payment
                    </button>
                  </div>
                </div>
              )}

              {/* Manager Assignment */}
              <div className="space-y-2 rounded-2xl border border-line p-3.5">
                <label className="block text-xs font-bold uppercase text-muted">Assign Manager (Max 10 Stalls)</label>
                <div className="flex gap-2">
                  <select className="input flex-1" value={managerId} onChange={(e) => setManagerId(e.target.value)}>
                    <option value="">Select manager...</option>
                    {detail.managers.map((m) => (
                      <option key={m.id} value={m.id} disabled={m.assigned_stalls_count >= 10 && m.id !== detail.application.assigned_manager_id}>
                        {m.full_name} ({m.assigned_stalls_count}/10 stalls)
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!managerId}
                    onClick={() =>
                      void runAction(
                        () =>
                          apiFetch(`/api/admin/onboarding/applications/${detail.application.id}/assign-manager`, {
                            method: "POST",
                            body: JSON.stringify({ managerId }),
                          }),
                        "Manager assigned.",
                      )
                    }
                    className="rounded-xl bg-[var(--primary)] px-4 py-2 text-xs font-bold text-white disabled:opacity-40"
                  >
                    Assign
                  </button>
                </div>
              </div>

              {/* Reason / Notes & Decision */}
              <div className="space-y-2">
                <input
                  className="input"
                  placeholder="Optional rejection / resubmission reason..."
                  value={reasonInput}
                  onChange={(e) => setReasonInput(e.target.value)}
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void runAction(
                        () =>
                          apiFetch(`/api/admin/onboarding/applications/${detail.application.id}/activate`, {
                            method: "POST",
                          }),
                        "Stall owner account approved & activated!",
                      )
                    }
                    className="rounded-xl bg-[var(--primary)] px-4 py-2 text-xs font-bold text-white"
                  >
                    Approve &amp; Activate Owner Account
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void runAction(
                        () =>
                          apiFetch(`/api/admin/onboarding/applications/${detail.application.id}/decision`, {
                            method: "POST",
                            body: JSON.stringify({
                              decision: "reject",
                              reason: reasonInput || "Application rejected by administrator.",
                            }),
                          }),
                        "Application rejected.",
                      )
                    }
                    className="rounded-xl border border-rose-300 px-3 py-2 text-xs font-bold text-rose-700"
                  >
                    Reject Application
                  </button>
                  {detail.application.owner_account_id && (
                    <button
                      type="button"
                      onClick={() =>
                        void runAction(
                          () =>
                            apiFetch(`/api/admin/onboarding/owners/${detail.application.owner_account_id}/status`, {
                              method: "PATCH",
                              body: JSON.stringify({
                                status: detail.application.owner_account_status === "active" ? "suspended" : "active",
                              }),
                            }),
                          "Owner account status updated.",
                        )
                      }
                      className="rounded-xl border border-line px-3 py-2 text-xs font-bold"
                    >
                      {detail.application.owner_account_status === "active" ? "Suspend Owner" : "Reactivate Owner"}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
