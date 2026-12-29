export interface AdminProfile {
  id: string;
  email: string;
  full_name: string;
  role: "admin" | "manager" | "user";
  status: "active" | "suspended";
}

interface StoredTokens {
  accessToken: string;
  refreshToken: string;
}

const KEY = "colours27.admin.session";
export const SESSION_ENDED_EVENT = "colours-admin-session-ended";

function read(): StoredTokens | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredTokens>;
    return parsed.accessToken && parsed.refreshToken ? { accessToken: parsed.accessToken, refreshToken: parsed.refreshToken } : null;
  } catch {
    return null;
  }
}

function write(tokens: StoredTokens | null): void {
  try {
    if (tokens) sessionStorage.setItem(KEY, JSON.stringify(tokens));
    else sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

export function getAccessToken(): string | null {
  return read()?.accessToken ?? null;
}

export function clearSession(reason?: string): void {
  write(null);
  if (reason) window.dispatchEvent(new CustomEvent(SESSION_ENDED_EVENT, { detail: reason }));
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function send(path: string, init: RequestInit): Promise<unknown> {
  const res = await fetch(path, { cache: "no-store", ...init });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, (body as { error?: string }).error || `Request failed (${res.status})`);
  return body;
}

let refreshing: Promise<string | null> | null = null;
export async function refreshAccessToken(): Promise<string | null> {
  if (refreshing) return refreshing;
  const refreshToken = read()?.refreshToken;
  if (!refreshToken) return null;
  refreshing = (async () => {
    try {
      const res = (await send("/api/auth/refresh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
      })) as { session?: { access_token: string; refresh_token: string }; profile?: AdminProfile };
      if (!res.session || res.profile?.role !== "admin" || res.profile.status !== "active") {
        clearSession("Your admin session has ended.");
        return null;
      }
      write({ accessToken: res.session.access_token, refreshToken: res.session.refresh_token });
      return res.session.access_token;
    } catch {
      clearSession("Your admin session expired.");
      return null;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

export type LoginResult =
  | { step: "done"; profile: AdminProfile }
  | { step: "code" }
  | { step: "setup"; secret: string; otpauthUri: string };

export async function login(email: string, password: string, totpCode?: string): Promise<LoginResult> {
  const res = (await send("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, ...(totpCode ? { totpCode } : {}) }),
  })) as {
    requiresTotp?: boolean;
    requiresTotpSetup?: boolean;
    secret?: string;
    otpauthUri?: string;
    session?: { access_token: string; refresh_token: string };
    profile?: AdminProfile;
  };
  if (res.requiresTotpSetup && res.secret && res.otpauthUri) return { step: "setup", secret: res.secret, otpauthUri: res.otpauthUri };
  if (res.requiresTotp) return { step: "code" };
  if (!res.session || !res.profile) throw new Error("Sign-in failed.");
  if (res.profile.role !== "admin") throw new Error("Authorized Administrator accounts only.");
  if (res.profile.status !== "active") throw new Error("This administrator account is suspended.");
  write({ accessToken: res.session.access_token, refreshToken: res.session.refresh_token });
  return { step: "done", profile: res.profile };
}

export async function setupTotp(email: string, password: string, secret: string, code: string): Promise<AdminProfile> {
  await send("/api/auth/totp/setup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, secret, code }),
  });
  const result = await login(email, password, code);
  if (result.step !== "done") throw new Error("Could not finish authenticator setup.");
  return result.profile;
}

export async function signOut(): Promise<void> {
  const refreshToken = read()?.refreshToken;
  const accessToken = read()?.accessToken;
  clearSession();
  if (refreshToken && accessToken) {
    await fetch("/api/auth/logout", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ refreshToken }),
    }).catch(() => {});
  }
}
