import { API_BASE, getAccessToken, refreshAccessToken } from "./session";

const MAX_UPLOAD_BYTES = 3 * 1024 * 1024;

export type Diet = "veg" | "nonveg" | "egg";

export interface Stall {
  id: string;
  slot_id: string | null;
  stall_number?: string | null;
  name: string;
  vendor: string;
  tagline: string;
  description: string;
  main_category?: "food" | "games" | "unassigned";
  category_ids: string[];
  image: string;
  banner_url?: string | null;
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
  diet: Diet;
  section: string;
  description: string;
  image?: string | null;
  available: boolean;
  popular: boolean;
  featured: boolean;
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
  image: string;
  approval_status: "pending" | "approved" | "rejected";
}

export interface ManagerProfile {
  id: string;
  email: string;
  full_name: string;
  mobile?: string | null;
  role: "user" | "manager" | "admin";
  status: "active" | "suspended";
}

export type StallPatch = Partial<{
  name: string;
  tagline: string;
  description: string;
  image: string;
  bannerUrl: string | null;
  gameName: string | null;
  gameRules: string | null;
  gameDuration: string | null;
  gamePrice: number | null;
}>;

export type MenuInput = Pick<MenuItem, "name" | "price" | "diet" | "section" | "description" | "available" | "popular" | "featured"> & {
  image: string | null;
};

export interface OfferInput {
  title: string;
  type: string;
  description: string;
  originalPrice: number;
  offerPrice: number;
  validFrom: string;
  validTo: string;
  image: string;
}

// PostgreSQL NUMERIC columns arrive as strings ("220.00").
const toStall = (s: Stall): Stall => ({ ...s, game_price: s.game_price == null ? null : Number(s.game_price) });
const toItem = (m: MenuItem): MenuItem => ({ ...m, price: Number(m.price) });
const toOffer = (o: Offer): Offer => ({
  ...o,
  original_price: Number(o.original_price),
  offer_price: Number(o.offer_price),
  valid_from: o.valid_from.slice(0, 10),
  valid_to: o.valid_to.slice(0, 10),
});

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let token = getAccessToken();
  if (!token) throw new Error("Please sign in again.");

  const send = (accessToken: string) =>
    fetch(`${API_BASE}${path}`, {
      method,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
      body: body === undefined ? undefined : JSON.stringify(body),
    }).catch(() => {
      throw new Error("No connection to the server. Check your internet and try again.");
    });

  let res = await send(token);
  if (res.status === 401) {
    token = await refreshAccessToken();
    res = await send(token);
  }

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const issue = json.issues?.[0];
    throw new Error(issue ? `${issue.path}: ${issue.message}` : (json.error ?? `Request failed (${res.status})`));
  }
  return json as T;
}

function readBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(new Error("Could not read that file."));
    reader.readAsDataURL(file);
  });
}

const id = encodeURIComponent;

export const api = {
  me: () => request<{ profile: ManagerProfile }>("GET", "/api/auth/me"),
  updateMe: (body: { fullName: string; mobile: string | null }) =>
    request<{ profile: ManagerProfile }>("PATCH", "/api/auth/me", body),
  changePassword: (body: { currentPassword: string; newPassword: string }) =>
    request<{ ok: boolean }>("PATCH", "/api/auth/password", body),

  load: async () => {
    const data = await request<{ stalls: Stall[]; menuItems: MenuItem[]; offers: Offer[] }>("GET", "/api/manager/stalls");
    return { stalls: data.stalls.map(toStall), menuItems: data.menuItems.map(toItem), offers: data.offers.map(toOffer) };
  },

  updateStall: async (stallId: string, body: StallPatch) =>
    toStall((await request<{ stall: Stall }>("PATCH", `/api/manager/stalls/${id(stallId)}`, body)).stall),

  createItem: async (stallId: string, body: MenuInput) =>
    toItem((await request<{ item: MenuItem }>("POST", `/api/manager/stalls/${id(stallId)}/menu`, body)).item),
  updateItem: async (itemId: string, body: Partial<MenuInput>) =>
    toItem((await request<{ item: MenuItem }>("PATCH", `/api/manager/menu/${id(itemId)}`, body)).item),
  deleteItem: (itemId: string) => request<{ ok: boolean }>("DELETE", `/api/manager/menu/${id(itemId)}`),

  createOffer: async (stallId: string, body: OfferInput) =>
    toOffer((await request<{ offer: Offer }>("POST", `/api/manager/stalls/${id(stallId)}/offers`, body)).offer),
  updateOffer: async (offerId: string, body: OfferInput) =>
    toOffer((await request<{ offer: Offer }>("PATCH", `/api/manager/offers/${id(offerId)}`, body)).offer),
  deleteOffer: (offerId: string) => request<{ ok: boolean }>("DELETE", `/api/manager/offers/${id(offerId)}`),

  uploadImage: async (file: File): Promise<string> => {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      throw new Error("Please choose a JPG, PNG or WebP photo.");
    }
    if (file.size > MAX_UPLOAD_BYTES) throw new Error("Photo must be 3 MB or smaller.");
    const res = await request<{ url: string }>("POST", "/api/manager/upload-image", {
      fileName: file.name.slice(-120),
      contentType: file.type,
      base64: await readBase64(file),
    });
    return res.url;
  },
};
