import { getAccessToken, refreshAccessToken } from "./session";

const rawApiBase = (import.meta.env.VITE_API_URL as string | undefined)?.trim() ?? "";
const API_BASE = (rawApiBase || (import.meta.env.DEV ? "http://localhost:4000" : "")).replace(/\/+$/, "");

const MAX_UPLOAD_BYTES = 3 * 1024 * 1024;

export interface Stall {
  id: string;
  slot_id: string | null;
  stall_number?: string;
  name: string;
  vendor: string;
  tagline: string;
  description: string;
  main_category?: "food" | "games" | "unassigned";
  subcategory_id?: string | null;
  category_ids: string[];
  image: string;
  status: string;
  allocation_status?: "confirmed" | "pending_allocation" | "suspended";
  game_name?: string | null;
  game_rules?: string | null;
  game_duration?: string | null;
  game_price?: number | null;
}

export interface MenuItem {
  id: string;
  stall_id: string;
  name: string;
  price: number;
  diet: "veg" | "nonveg" | "egg";
  section: string;
  description: string;
  image?: string | null;
  available: boolean;
  popular: boolean;
  featured?: boolean;
}

export interface Offer {
  id: string;
  stall_id: string;
  title: string;
  type: string;
  description: string;
  original_price: number;
  offer_price: number;
  valid_from: string;
  valid_to: string;
  approval_status: "pending" | "approved" | "rejected";
}

export interface ManagerProfile {
  id: string;
  email: string;
  full_name: string;
  role: "user" | "manager" | "admin";
  status: "active" | "suspended";
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  let token = getAccessToken();
  if (!token) throw new Error("Not authenticated.");

  const send = (accessToken: string) => fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
      ...(init.headers ?? {}),
    },
  });
  let res = await send(token);
  if (res.status === 401) {
    token = await refreshAccessToken();
    res = await send(token);
  }

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json.error ?? `Request failed (${res.status})`);
  }
  return json as T;
}

export const managerApi = {
  getMe: () => apiFetch<{ profile: ManagerProfile }>("/api/auth/me"),
  getAssignedStalls: () =>
    apiFetch<{ stalls: Stall[]; menuItems: MenuItem[]; offers: Offer[] }>("/api/manager/stalls"),
  updateStall: (stallId: string, body: { name?: string; tagline?: string; description?: string; image?: string }) =>
    apiFetch<{ stall: Stall }>(`/api/manager/stalls/${stallId}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  uploadImage: async (file: File): Promise<string> => {
    const allowed = ["image/jpeg", "image/png", "image/webp"] as const;
    if (!allowed.includes(file.type as (typeof allowed)[number])) {
      throw new Error("Please select a JPG, PNG, or WebP image.");
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      throw new Error("Image must be 3 MB or smaller for serverless upload.");
    }
    const base64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result ?? "");
        resolve(result.split(",")[1] ?? "");
      };
      reader.onerror = () => reject(new Error("Failed to read image file."));
      reader.readAsDataURL(file);
    });
    const res = await apiFetch<{ url: string }>("/api/manager/upload-image", {
      method: "POST",
      body: JSON.stringify({ fileName: file.name, contentType: file.type, base64 }),
    });
    return res.url;
  },
  createMenuItem: (
    stallId: string,
    body: {
      name: string;
      price: number;
      diet: "veg" | "nonveg" | "egg";
      section: string;
      description: string;
      image?: string | null;
      available: boolean;
      popular: boolean;
    },
  ) =>
    apiFetch<{ item: MenuItem }>(`/api/manager/stalls/${stallId}/menu`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateMenuItem: (id: string, body: Partial<Omit<MenuItem, "id" | "stall_id">>) =>
    apiFetch<{ item: MenuItem }>(`/api/manager/menu/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  deleteMenuItem: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/manager/menu/${id}`, {
      method: "DELETE",
    }),
  createOffer: (
    stallId: string,
    body: {
      title: string;
      type: string;
      description: string;
      originalPrice: number;
      offerPrice: number;
      validFrom: string;
      validTo: string;
    },
  ) =>
    apiFetch<{ offer: Offer }>(`/api/manager/stalls/${stallId}/offers`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateOffer: (
    id: string,
    body: Partial<{
      title: string;
      type: string;
      description: string;
      originalPrice: number;
      offerPrice: number;
      validFrom: string;
      validTo: string;
      image: string;
    }>,
  ) =>
    apiFetch<{ offer: Offer }>(`/api/manager/offers/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  deleteOffer: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/manager/offers/${id}`, {
      method: "DELETE",
    }),
};
