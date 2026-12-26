import { useCallback, useEffect, useState } from "react";
import { getAccessToken } from "../lib/session";

interface VisitorLogin {
  id: string;
  full_name: string;
  email: string;
  mobile: string | null;
  status: "active" | "suspended";
  auth_method: "google" | "mobile";
  email_verified: boolean;
  created_at: string;
  last_login_at: string | null;
}

async function adminFetch<T>(url: string, init: RequestInit = {}): Promise<T> {
  const token = getAccessToken();
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const res = await fetch(url, { ...init, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  return data as T;
}

export function Visitors() {
  const [visitors, setVisitors] = useState<VisitorLogin[]>([]);
  const [search, setSearch] = useState("");
  const [method, setMethod] = useState<"all" | "google" | "mobile">("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ method });
      if (search.trim()) qs.set("search", search.trim());
      const res = await adminFetch<{ visitors: VisitorLogin[] }>(`/api/admin/visitors?${qs.toString()}`);
      setVisitors(res.visitors);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load visitor logins.");
    } finally {
      setLoading(false);
    }
  }, [method, search]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleStatus = async (v: VisitorLogin) => {
    const nextStatus = v.status === "active" ? "suspended" : "active";
    try {
      await adminFetch(`/api/admin/visitors/${encodeURIComponent(v.id)}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update status.");
    }
  };

  const googleCount = visitors.filter((v) => v.auth_method === "google").length;
  const mobileCount = visitors.filter((v) => v.auth_method === "mobile").length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Website Visitor Logins</h1>
        <p className="text-sm text-muted">
          View Google Sign-In and Mobile + Password accounts registered on the public festival website.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card p-4">
          <div className="text-xs font-bold uppercase text-muted">Total Listed Logins</div>
          <div className="mt-1 text-2xl font-extrabold">{visitors.length}</div>
        </div>
        <div className="card p-4">
          <div className="text-xs font-bold uppercase text-muted">Google Sign-In</div>
          <div className="mt-1 text-2xl font-extrabold">{googleCount}</div>
        </div>
        <div className="card p-4">
          <div className="text-xs font-bold uppercase text-muted">Mobile + Password</div>
          <div className="mt-1 text-2xl font-extrabold">{mobileCount}</div>
        </div>
      </div>

      <div className="card flex flex-wrap items-center gap-3 p-4">
        <select
          className="input max-w-xs"
          value={method}
          onChange={(e) => setMethod(e.target.value as "all" | "google" | "mobile")}
        >
          <option value="all">All Auth Methods</option>
          <option value="google">Google Sign-In</option>
          <option value="mobile">Mobile + Password</option>
        </select>
        <input
          className="input max-w-sm"
          placeholder="Search name, email, or mobile..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {error && <div className="card border-bad/30 bg-red-50 p-4 text-sm font-semibold text-bad">{error}</div>}

      <div className="card overflow-hidden">
        {loading ? (
          <div className="p-6 text-sm text-muted">Loading visitor logins...</div>
        ) : visitors.length === 0 ? (
          <div className="p-6 text-sm text-muted">No visitor logins match this filter.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-soft/60 text-xs font-bold uppercase text-muted">
                <tr>
                  <th className="px-4 py-3">Visitor</th>
                  <th className="px-4 py-3">Mobile</th>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3">Last Login / Joined</th>
                  <th className="px-4 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {visitors.map((v) => (
                  <tr key={v.id} className="hover:bg-soft/40">
                    <td className="px-4 py-3">
                      <div className="font-bold">{v.full_name || "Visitor"}</div>
                      <div className="text-xs text-muted">{v.email}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">{v.mobile || "—"}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                          v.auth_method === "google"
                            ? "bg-sky-100 text-sky-900"
                            : "bg-amber-100 text-amber-900"
                        }`}
                      >
                        {v.auth_method}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted">
                      {new Date(v.last_login_at || v.created_at).toLocaleString("en-IN")}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => void toggleStatus(v)}
                        className={`rounded-full px-3 py-1 text-xs font-bold ${
                          v.status === "active"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {v.status === "active" ? "Active" : "Suspended"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
