import { useCallback, useEffect, useState } from "react";
import { getAccessToken } from "../lib/session";

interface AssignedRequest {
  id: string;
  application_code: string;
  owner_name: string;
  owner_mobile: string;
  business_name: string;
  stall_number: string;
  stall_name: string;
  plan_name: string;
  quoted_amount_inr: number;
  status: string;
  manager_remarks: string | null;
  latest_payment_id: string | null;
  latest_utr: string | null;
  latest_payment_status: string | null;
}

async function mgrFetch<T>(url: string, init: RequestInit = {}): Promise<T> {
  const token = getAccessToken();
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const res = await fetch(url, { ...init, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  return data as T;
}

export function StallRequests() {
  const [requests, setRequests] = useState<AssignedRequest[]>([]);
  const [selected, setSelected] = useState<AssignedRequest | null>(null);
  const [screenshotUrl, setScreenshotUrl] = useState<string | null>(null);
  const [remarks, setRemarks] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await mgrFetch<{ requests: AssignedRequest[] }>("/api/manager/onboarding/requests");
      setRequests(res.requests);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load stall requests.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const inspect = async (req: AssignedRequest) => {
    setSelected(req);
    setRemarks(req.manager_remarks || "");
    setScreenshotUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    if (req.latest_payment_id) {
      const token = getAccessToken();
      const imgRes = await fetch(`/api/manager/onboarding/payments/${req.latest_payment_id}/screenshot`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (imgRes.ok) {
        const blob = await imgRes.blob();
        setScreenshotUrl(URL.createObjectURL(blob));
      }
    }
  };

  const submitReview = async (action: "add_remarks" | "forward_to_admin" | "request_resubmission") => {
    if (!selected) return;
    setError(null);
    setMessage(null);
    try {
      await mgrFetch(`/api/manager/onboarding/requests/${selected.id}/review`, {
        method: "POST",
        body: JSON.stringify({ action, remarks }),
      });
      setMessage("Review saved.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Review failed.");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Stall Onboarding Requests</h1>
        <p className="text-sm text-muted">
          Review stall onboarding applications assigned to you, inspect payment proof, and forward to Admin.
        </p>
      </div>

      {error && <div className="card border-bad/30 bg-red-50 p-4 text-sm font-semibold text-bad">{error}</div>}
      {message && <div className="card border-good/30 bg-emerald-50 p-4 text-sm font-semibold text-good">{message}</div>}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="card overflow-hidden lg:col-span-5">
          <div className="border-b border-line px-4 py-3 text-sm font-bold">
            Assigned Requests ({requests.length})
          </div>
          {loading ? (
            <div className="p-5 text-sm text-muted">Loading...</div>
          ) : requests.length === 0 ? (
            <div className="p-5 text-sm text-muted">No stall onboarding requests are currently assigned to you.</div>
          ) : (
            <div className="divide-y divide-line">
              {requests.map((r) => (
                <button
                  type="button"
                  key={r.id}
                  onClick={() => void inspect(r)}
                  className={`w-full px-4 py-3 text-left hover:bg-soft/60 ${selected?.id === r.id ? "bg-soft" : ""}`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-bold text-brand">{r.application_code}</span>
                    <span className="rounded-full bg-soft px-2 py-0.5 font-bold">{r.status}</span>
                  </div>
                  <div className="mt-1 font-bold">
                    Stall {r.stall_number} · {r.stall_name}
                  </div>
                  <div className="text-xs text-muted">
                    {r.owner_name} · {r.plan_name} (₹{r.quoted_amount_inr})
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="card p-5 lg:col-span-7">
          {!selected ? (
            <p className="text-sm text-muted">Select an assigned request to review details and add remarks.</p>
          ) : (
            <div className="space-y-4">
              <div className="border-b border-line pb-3">
                <div className="font-mono text-xs font-bold text-brand">{selected.application_code}</div>
                <h2 className="text-xl font-bold">{selected.stall_name}</h2>
                <p className="text-xs text-muted">
                  {selected.owner_name} ({selected.owner_mobile}) · {selected.business_name}
                </p>
              </div>

              {selected.latest_utr && (
                <div className="rounded-2xl border border-line p-3.5 space-y-2">
                  <div className="text-xs">
                    UTR: <strong className="font-mono">{selected.latest_utr}</strong> ({selected.latest_payment_status})
                  </div>
                  {screenshotUrl && (
                    <img src={screenshotUrl} alt="Payment proof" className="max-h-60 w-full rounded-xl object-contain" />
                  )}
                </div>
              )}

              <textarea
                className="input"
                rows={3}
                placeholder="Add manager remarks..."
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
              />

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void submitReview("forward_to_admin")}
                  className="rounded-xl bg-[var(--primary)] px-4 py-2 text-xs font-bold text-white"
                >
                  Forward to Admin
                </button>
                <button
                  type="button"
                  onClick={() => void submitReview("add_remarks")}
                  className="rounded-xl border border-line px-4 py-2 text-xs font-bold"
                >
                  Save Remarks
                </button>
                <button
                  type="button"
                  onClick={() => void submitReview("request_resubmission")}
                  className="rounded-xl border border-rose-300 px-4 py-2 text-xs font-bold text-rose-700"
                >
                  Request Resubmission
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
