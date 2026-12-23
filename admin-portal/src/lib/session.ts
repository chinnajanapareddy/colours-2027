/** Admin session. Uses only the dedicated TOTP login; tokens live for this browser tab. */

export const API_BASE = (import.meta.env.VITE_API_URL ?? "").replace(/\/+$/, "");
export const SESSION_ENDED_EVENT = "colours:admin-session-ended";

const ACCESS = "colours_admin_access";
const REFRESH = "colours_admin_refresh";

export interface AdminProfile {
  id: string;
  email: string;
  full_name: string;
  role: string;
}

interface Session {
  access_token: string;
  refresh_token: string;
}

export type LoginResult =
  | { step: "done"; profile: AdminProfile }
  | { step: "code" }
  | { step: "setup"; secret: string; otpauthUri: string };

export const getAccessToken = () => sessionStorage.getItem(ACCESS);

function store(session: Session) {
  sessionStorage.setItem(ACCESS, session.access_token);
  sessionStorage.setItem(REFRESH, session.refresh_token);
}

export function clearSession() {
  sessionStorage.removeItem(ACCESS);
  sessionStorage.removeItem(REFRESH);
}

export function endSession(message: string) {
  clearSession();
  window.dispatchEvent(new CustomEvent(SESSION_ENDED_EVENT, { detail: message }));
}

export async function send(path: string, init: RequestInit): Promise<{ status: number; ok: boolean; json: any }> {
  const res = await fetch(`${API_BASE}${path}`, init).catch(() => {
    throw new Error("No connection to the server. Check your internet and try again.");
  });
  return { status: res.status, ok: res.ok, json: await res.json().catch(() => ({})) };
}

const post = (path: string, body: unknown, token?: string) =>
  send(path, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });

export async function login(email: string, password: string, code?: string): Promise<LoginResult> {
  const res = await post("/api/admin/auth/login", { email, password, ...(code ? { code } : {}) });
  if (res.json.totpSetupRequired) return { step: "setup", ...res.json.setup };
  if (res.ok) {
    store(res.json.session);
    return { step: "done", profile: res.json.profile };
  }
  // The API asks for the code with this 401 once the password is accepted.
  if (!code && res.status === 401 && /authenticator/i.test(res.json.error ?? "")) return { step: "code" };
  throw new Error(res.json.error ?? "Unable to sign in.");
}

export async function setupTotp(email: string, password: string, secret: string, code: string): Promise<AdminProfile> {
  const res = await post("/api/admin/auth/setup-totp", { email, password, secret, code });
  if (!res.ok) throw new Error(res.json.error ?? "Unable to enable the authenticator.");
  store(res.json.session);
  return res.json.profile;
}

let refreshing: Promise<string> | null = null;

/** Refresh tokens are single use, so parallel requests share one refresh. */
export function refreshAccessToken(): Promise<string> {
  refreshing ??= (async () => {
    const refreshToken = sessionStorage.getItem(REFRESH);
    const res = refreshToken ? await post("/api/admin/auth/refresh", { refreshToken }) : null;
    if (res?.status === 429) throw new Error("Too many sign-in attempts. Wait a few minutes and try again.");
    if (!res?.ok) {
      endSession("Your session has ended. Please sign in again.");
      throw new Error("Please sign in again.");
    }
    store(res.json.session);
    return res.json.session.access_token as string;
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

export async function signOut(): Promise<void> {
  const token = getAccessToken();
  const refreshToken = sessionStorage.getItem(REFRESH);
  clearSession();
  if (token && refreshToken) await post("/api/auth/logout", { refreshToken }, token);
}
