import { ApiError, type SessionTokens } from "./types";

export const API_BASE = (import.meta.env.VITE_API_BASE_URL?.trim() || "").replace(/\/+$/, "");

const SESSION_KEY = "colours27.api.session.v1";

export function getStoredSession(): SessionTokens | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as SessionTokens) : null;
  } catch {
    return null;
  }
}

export function setStoredSession(session: SessionTokens | null): void {
  try {
    if (session) {
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } else {
      localStorage.removeItem(SESSION_KEY);
    }
    window.dispatchEvent(new Event("colours-auth-changed"));
  } catch {
    /* ignore storage errors */
  }
}

let refreshPromise: Promise<SessionTokens | null> | null = null;

export async function tryRefreshSession(): Promise<SessionTokens | null> {
  if (refreshPromise) return refreshPromise;
  const current = getStoredSession();
  if (!current?.refresh_token) return null;

  refreshPromise = (async () => {
    try {
      const res = await fetch(`${API_BASE}/api/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken: current.refresh_token }),
      });
      if (!res.ok) {
        setStoredSession(null);
        return null;
      }
      const data = (await res.json()) as { session: SessionTokens };
      setStoredSession(data.session);
      return data.session;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { auth?: boolean; retryOn401?: boolean } = {},
): Promise<T> {
  const { auth = true, retryOn401 = true, headers, ...rest } = options;
  const session = auth ? getStoredSession() : null;
  const reqHeaders = new Headers(headers);
  if (!reqHeaders.has("Content-Type") && rest.body && typeof rest.body === "string") {
    reqHeaders.set("Content-Type", "application/json");
  }
  if (auth && session?.access_token) {
    reqHeaders.set("Authorization", `Bearer ${session.access_token}`);
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...rest,
      headers: reqHeaders,
    });
  } catch {
    throw new ApiError(
      0,
      "Network error: unable to reach the server. Please check your internet connection.",
      "NETWORK_ERROR",
    );
  }

  if (res.status === 401 && auth && retryOn401 && session?.refresh_token) {
    const nextSession = await tryRefreshSession();
    if (nextSession) {
      return apiRequest<T>(path, { ...options, retryOn401: false });
    }
  }

  if (!res.ok) {
    let payload: { error?: string; code?: string; issues?: Array<{ path: string; message: string }> } = {};
    try {
      payload = await res.json();
    } catch {
      /* non-JSON error */
    }
    const fallbackMessage =
      res.status >= 500
        ? "Server error: the service is temporarily unavailable. Please try again."
        : `Request failed (${res.status})`;
    throw new ApiError(
      res.status,
      payload.error || fallbackMessage,
      payload.code,
      payload.issues,
    );
  }

  return (await res.json()) as T;
}
