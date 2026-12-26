/** Only endpoints that exist in server/src/routes. Row shapes are the database columns. */
import { endSession, getAccessToken, refreshAccessToken, send, type AdminProfile } from "./session";

const MAX_UPLOAD_BYTES = 3 * 1024 * 1024;

export type Diet = "veg" | "nonveg" | "egg";
export type StallStatus = "active" | "pending" | "suspended";
export type Allocation = "confirmed" | "pending_allocation" | "suspended";
export type Approval = "pending" | "approved" | "rejected";

export interface Stall {
  id: string;
  owner_id: string | null;
  stall_number: string | null;
  name: string;
  vendor: string;
  tagline: string;
  description: string;
  main_category: "food" | "games" | "unassigned";
  category_ids: string[];
  image: string;
  status: StallStatus;
  allocation_status: Allocation;
  featured: boolean;
  popular: boolean;
  game_name: string | null;
  game_rules: string | null;
  game_duration: string | null;
  game_price: number | null;
  updated_at: string;
}

export interface MenuItem {
  id: string;
  stall_id: string;
  name: string;
  price: number;
  diet: Diet;
  section: string;
  description: string;
  image: string | null;
  available: boolean;
  popular: boolean;
  featured: boolean;
  updated_at: string;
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
  approval_status: Approval;
  created_at: string;
  updated_at: string;
}

export interface Manager {
  id: string;
  email: string;
  full_name: string;
  mobile: string | null;
  status: "active" | "suspended";
  created_at: string;
  assignedStallIds: string[];
}

export type StallPatch = Partial<{
  name: string;
  stallNumber: string;
  vendor: string;
  tagline: string;
  description: string;
  image: string;
  mainCategory: Stall["main_category"];
  status: StallStatus;
  allocationStatus: Allocation;
  featured: boolean;
  popular: boolean;
  gameName: string | null;
  gameRules: string | null;
  gameDuration: string | null;
  gamePrice: number | null;
}>;

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let token = getAccessToken();
  if (!token) throw new Error("Please sign in again.");
  const call = (accessToken: string) =>
    send(path, {
      method,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

  let res = await call(token);
  // An expired access token reads as "not signed in" (401).
  if (res.status === 401) {
    token = await refreshAccessToken();
    res = await call(token);
  }
  if (res.status === 403) endSession(res.json.error ?? "Administrator access is required.");
  if (!res.ok) {
    const issue = res.json.issues?.[0];
    throw new Error(issue ? `${issue.path}: ${issue.message}` : (res.json.error ?? `Request failed (${res.status})`));
  }
  return res.json as T;
}

function readBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(new Error("Could not read that file."));
    reader.readAsDataURL(file);
  });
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

const id = encodeURIComponent;

interface OverviewStall {
  id: string;
  slotId?: string | null;
  stallNumber?: string;
  name: string;
  vendor: string;
  tagline?: string;
  description?: string;
  image?: string;
  mainCategory?: Stall["main_category"];
  allocationStatus?: Stall["allocation_status"];
  status?: Stall["status"];
  featured?: boolean;
  popular?: boolean;
  gameName?: string | null;
  gameRules?: string | null;
  gameDuration?: string | null;
  gamePrice?: number | null;
}

export const api = {
  /** /api/auth/me works for any role, so the caller must check it. */
  me: () => request<{ profile: AdminProfile & { status: string }; user: { otpAuthenticated: boolean } }>("GET", "/api/auth/me"),

  load: async () => {
    const [all, managers, offers, overview] = await Promise.all([
      // Admins get every stall and menu item here, including suspended stalls,
      // which /api/admin/overview replaces with placeholders.
      request<{ stalls: Stall[]; menuItems: MenuItem[] }>("GET", "/api/manager/stalls"),
      request<{ managers: Manager[] }>("GET", "/api/admin/managers"),
      request<{ offers: Offer[] }>("GET", "/api/admin/offers"),
      request<{ stats: { totalStalls: number }; stalls?: OverviewStall[] }>("GET", "/api/admin/overview"),
    ]);

    const byId = new Map<string, Stall>(all.stalls.map((s) => [s.id, toStall(s)]));
    for (const ov of overview.stalls ?? []) {
      if (byId.has(ov.id)) continue;
      byId.set(ov.id, {
        id: ov.id,
        stall_number: ov.stallNumber ?? (ov.id.match(/(\d{3})$/)?.[1] || ""),
        name: ov.name,
        vendor: ov.vendor || "Pending Allocation",
        tagline: ov.tagline ?? "",
        description: ov.description ?? "",
        main_category: ov.mainCategory ?? "unassigned",
        category_ids: [],
        image: ov.image ?? "",
        status: ov.status ?? "pending",
        allocation_status: ov.allocationStatus ?? "pending_allocation",
        featured: Boolean(ov.featured),
        popular: Boolean(ov.popular),
        game_name: ov.gameName ?? null,
        game_rules: ov.gameRules ?? null,
        game_duration: ov.gameDuration ?? null,
        game_price: ov.gamePrice ?? null,
        owner_id: null,
        updated_at: new Date().toISOString(),
      });
    }

    const stalls = Array.from(byId.values()).sort((a, b) =>
      (a.stall_number || a.id).localeCompare(b.stall_number || b.id, undefined, { numeric: true }),
    );

    return {
      stalls,
      menu: all.menuItems.map(toItem),
      managers: managers.managers,
      offers: offers.offers.map(toOffer),
      slotCount: overview.stats.totalStalls,
    };
  },

  createManager: (body: { email: string; password: string; fullName: string; mobile?: string; stallIds: string[] }) =>
    request<{ manager: Manager }>("POST", "/api/admin/managers", body),
  setManagerStatus: (managerId: string, status: Manager["status"]) =>
    request("PATCH", `/api/admin/managers/${id(managerId)}/status`, { status }),
  setManagerStalls: (managerId: string, stallIds: string[]) =>
    request("PUT", `/api/admin/managers/${id(managerId)}/stalls`, { stallIds }),
  updateStall: (stallId: string, body: StallPatch) => request("PATCH", `/api/admin/stalls/${id(stallId)}`, body),
  reviewOffer: (offerId: string, decision: "approved" | "rejected") =>
    request("POST", `/api/admin/offers/${id(offerId)}/review`, { decision }),
  createMenuItem: (
    stallId: string,
    body: {
      name: string;
      price: number;
      diet: Diet;
      section?: string;
      description?: string;
      image?: string | null;
      available?: boolean;
      popular?: boolean;
      featured?: boolean;
    },
  ) => request<{ item: MenuItem }>("POST", `/api/admin/stalls/${id(stallId)}/menu`, body),
  updateMenuItem: (
    itemId: string,
    body: Partial<{
      name: string;
      price: number;
      diet: Diet;
      section: string;
      description: string;
      image: string | null;
      available: boolean;
      popular: boolean;
      featured: boolean;
    }>,
  ) => request<{ item: MenuItem }>("PATCH", `/api/admin/menu/${id(itemId)}`, body),
  deleteMenuItem: (itemId: string) => request<{ ok: boolean }>("DELETE", `/api/admin/menu/${id(itemId)}`),
  setAvailability: (itemId: string, available: boolean) => request("PATCH", `/api/admin/menu/${id(itemId)}`, { available }),

  uploadImage: async (file: File): Promise<string> => {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error("Please choose a JPG, PNG or WebP photo.");
    if (file.size > MAX_UPLOAD_BYTES) throw new Error("Photo must be 3 MB or smaller.");
    const res = await request<{ url: string }>("POST", "/api/admin/upload-image", {
      fileName: file.name.slice(-120),
      contentType: file.type,
      base64: await readBase64(file),
    });
    return res.url;
  },
};
