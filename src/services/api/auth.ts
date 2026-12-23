import { signOutFirebase } from "@/lib/firebase";
import { apiRequest, getStoredSession, setStoredSession } from "./client";
import type { SessionTokens, UserProfile } from "./types";

export interface AuthResponse {
  user: { id: string; email: string };
  profile: UserProfile;
  session: SessionTokens;
  requiresEmailConfirmation?: boolean;
}

export async function registerUser(input: {
  email: string;
  password: string;
  fullName: string;
  mobile?: string;
}): Promise<AuthResponse> {
  const res = await apiRequest<AuthResponse>("/api/auth/register", {
    method: "POST",
    auth: false,
    body: JSON.stringify(input),
  });
  setStoredSession(res.session);
  return res;
}

export async function loginUser(input: { email: string; password: string }): Promise<AuthResponse> {
  const res = await apiRequest<AuthResponse>("/api/auth/login", {
    method: "POST",
    auth: false,
    body: JSON.stringify(input),
  });
  setStoredSession(res.session);
  return res;
}

export async function loginWithGoogleToken(idToken: string): Promise<AuthResponse> {
  const res = await apiRequest<AuthResponse>("/api/auth/google", {
    method: "POST",
    auth: false,
    body: JSON.stringify({ idToken, portal: "public" }),
  });
  setStoredSession(res.session);
  return res;
}

export async function loginWithMobile(input: { mobile: string; password: string }): Promise<AuthResponse> {
  const res = await apiRequest<AuthResponse>("/api/auth/mobile/login", {
    method: "POST",
    auth: false,
    body: JSON.stringify(input),
  });
  setStoredSession(res.session);
  return res;
}

export async function registerWithMobile(input: {
  mobile: string;
  password: string;
  fullName?: string;
  email?: string;
}): Promise<AuthResponse> {
  const res = await apiRequest<AuthResponse>("/api/auth/mobile/register", {
    method: "POST",
    auth: false,
    body: JSON.stringify(input),
  });
  setStoredSession(res.session);
  return res;
}

export async function requestPasswordRecovery(email: string): Promise<{ ok: boolean; message: string }> {
  return apiRequest<{ ok: boolean; message: string }>("/api/auth/forgot-password", {
    method: "POST",
    auth: false,
    body: JSON.stringify({ email }),
  });
}

export async function logoutUser(): Promise<void> {
  const session = getStoredSession();
  try {
    if (session?.access_token) {
      await apiRequest<{ ok: boolean }>("/api/auth/logout", {
        method: "POST",
        body: JSON.stringify(session.refresh_token ? { refreshToken: session.refresh_token } : {}),
      });
    }
  } finally {
    await signOutFirebase();
    setStoredSession(null);
  }
}

export async function getCurrentUser(): Promise<{ user: UserProfile; profile: UserProfile }> {
  return apiRequest<{ user: UserProfile; profile: UserProfile }>("/api/auth/me");
}

export async function updateCurrentProfile(patch: {
  fullName?: string;
  mobile?: string | null;
  avatarUrl?: string | null;
}): Promise<{ profile: UserProfile }> {
  return apiRequest<{ profile: UserProfile }>("/api/auth/me", {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
}

export async function changeUserPassword(input: {
  currentPassword: string;
  newPassword: string;
}): Promise<{ ok: boolean }> {
  return apiRequest<{ ok: boolean }>("/api/auth/password", {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}
