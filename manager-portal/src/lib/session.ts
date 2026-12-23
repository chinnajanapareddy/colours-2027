import { signOutFirebase } from "./firebase";

const ACCESS_TOKEN_KEY = "colours_manager_access";
const REFRESH_TOKEN_KEY = "colours_manager_refresh";

// Empty means same origin (Nginx in production, the Vite proxy in development).
export const API_BASE = ((import.meta.env.VITE_API_URL as string | undefined)?.trim() ?? "").replace(/\/+$/, "");

export const SESSION_ENDED_EVENT = "colours-manager-session-ended";

interface SessionResponse {
  session?: { access_token?: string; refresh_token?: string };
  profile?: { role?: string };
  error?: string;
}

function saveSession(session: SessionResponse["session"]): void {
  if (!session?.access_token || !session.refresh_token) {
    throw new Error("The server returned an invalid session.");
  }
  localStorage.setItem(ACCESS_TOKEN_KEY, session.access_token);
  localStorage.setItem(REFRESH_TOKEN_KEY, session.refresh_token);
}

export function getAccessToken(): string | null {
  return localStorage.getItem(ACCESS_TOKEN_KEY);
}

let refreshing: Promise<string> | null = null;

/** Refresh tokens are single-use, so parallel requests must share one refresh call. */
export function refreshAccessToken(): Promise<string> {
  refreshing ??= doRefresh().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

function endSession(message: string): never {
  clearSession();
  window.dispatchEvent(new CustomEvent(SESSION_ENDED_EVENT, { detail: message }));
  throw new Error(message);
}

async function doRefresh(): Promise<string> {
  const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);
  if (!refreshToken) endSession("Session expired. Please sign in again.");
  const response = await fetch(`${API_BASE}/api/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken }),
  });
  const result = (await response.json().catch(() => ({}))) as SessionResponse;
  if (response.status === 401) endSession(result.error ?? "Session expired. Please sign in again.");
  if (!response.ok || !result.session?.access_token) {
    throw new Error(result.error ?? "Could not reach the server. Please try again.");
  }
  saveSession(result.session);
  return result.session.access_token;
}

export function clearSession(): void {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
}

export async function managerSignIn(email: string, password: string): Promise<void> {
  const response = await fetch(`${API_BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const result = await response.json() as SessionResponse;
  if (!response.ok) throw new Error(result.error ?? "Unable to sign in.");
  if (result.profile?.role !== "manager") {
    throw new Error("Access denied: this portal is exclusively for assigned Stall Managers.");
  }
  saveSession(result.session);
}

export async function managerSignInWithGoogleToken(idToken: string): Promise<void> {
  const response = await fetch(`${API_BASE}/api/auth/google`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idToken, portal: "manager" }),
  });
  const result = await response.json() as SessionResponse;
  if (!response.ok) {
    await signOutFirebase();
    throw new Error(result.error ?? "Unable to sign in with Google.");
  }
  if (result.profile?.role !== "manager") {
    await signOutFirebase();
    throw new Error("Access denied: this portal is exclusively for assigned Stall Managers.");
  }
  saveSession(result.session);
}

export async function managerSignOut(): Promise<void> {
  const accessToken = getAccessToken();
  const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);
  try {
    if (accessToken && refreshToken) {
      const response = await fetch(`${API_BASE}/api/auth/logout`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ refreshToken }),
      });
      if (!response.ok) throw new Error("Unable to end the current session.");
    }
  } finally {
    await signOutFirebase();
    clearSession();
  }
}
