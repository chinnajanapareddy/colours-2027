export interface SubscriptionPlan {
  id: "starter" | "growth" | "premium";
  name: string;
  tagline: string;
  badge: string | null;
  price_inr: number;
  target_audience: string;
  max_food_items: number;
  features: string[];
  unavailable_features: string[];
  entitlements: {
    map_3d?: boolean;
    manager_portal?: boolean;
    live_updates?: boolean;
    promo_banners_limit?: number;
    homepage_offers?: boolean;
    visitor_notifications?: boolean;
    ai_promo_video?: boolean;
    official_reel?: boolean;
    classroom_tv?: boolean;
    outreach?: boolean;
    priority_placement?: boolean;
  };
  is_recommended: boolean;
  sort_order: number;
}

export interface PaymentSettings {
  upi_id: string;
  upi_name: string;
  qr_image_url: string;
  instructions: string;
}

export interface AvailableStall {
  id: string;
  stall_number: string | null;
  name: string;
  vendor: string;
  main_category: string;
  side: string | null;
  zone: string | null;
  map_number: string | null;
}

export interface FoodCategory {
  id: string;
  name: string;
  short: string;
  section: string;
}

export interface DraftMenuItem {
  name: string;
  price: number;
  diet: "veg" | "nonveg" | "egg";
  description: string;
}

export interface TrackedApplicationResponse {
  application: {
    applicationCode: string;
    ownerName: string;
    businessName: string;
    stallId: string;
    stallNumber: string;
    stallName: string;
    planId: string;
    planName: string;
    planTagline: string;
    quotedAmountInr: number;
    status: string;
    rejectionReason: string | null;
    resubmissionNotes: string | null;
    assignedManagerName: string | null;
    createdAt: string;
    updatedAt: string;
  };
  payments: Array<{
    id: string;
    amount_inr: number;
    utr_number: string;
    payment_status: string;
    rejection_reason: string | null;
    created_at: string;
    verified_at: string | null;
  }>;
  history: Array<{
    from_status: string | null;
    to_status: string;
    note: string;
    created_at: string;
  }>;
}

export interface OwnerDashboardData {
  account: {
    id: string;
    status: string;
    planId: "starter" | "growth" | "premium";
    planName: string;
    planTagline: string;
    maxFoodItems: number;
    entitlements: Record<string, unknown>;
    expiresAt: string;
    activatedAt: string;
  };
  stall: {
    id: string;
    stall_number: string | null;
    name: string;
    vendor: string;
    tagline: string;
    description: string;
    main_category: string;
    image: string;
    status: string;
    featured: boolean;
  } | null;
  assignedManager: {
    id: string;
    full_name: string;
    email: string;
    mobile: string | null;
  } | null;
  menuItems: Array<{
    id: string;
    name: string;
    price: number;
    diet: "veg" | "nonveg" | "egg";
    section: string;
    description: string;
    image: string | null;
    available: boolean;
    created_at: string;
  }>;
  offers: Array<{
    id: string;
    title: string;
    type: string;
    description: string;
    original_price: number;
    offer_price: number;
    valid_from: string;
    valid_to: string;
    image: string;
    approval_status: string;
  }>;
  payments: Array<{
    id: string;
    amount_inr: number;
    utr_number: string;
    payment_status: string;
    created_at: string;
    verified_at: string | null;
    application_code: string;
  }>;
}

const TOKEN_KEY = "colours_owner_token";

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  const res = await fetch(path, { ...init, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export function getPlans() {
  return request<{ plans: SubscriptionPlan[] }>("/api/onboarding/plans");
}

export function getPaymentSettings() {
  return request<{ settings: PaymentSettings }>("/api/onboarding/payment-settings");
}

export function getAvailableStalls() {
  return request<{ stalls: AvailableStall[]; categories: FoodCategory[] }>("/api/onboarding/stalls/available");
}

export function createOnboardingApplication(payload: {
  ownerName: string;
  ownerEmail: string;
  ownerMobile: string;
  businessName: string;
  stallId: string;
  stallName: string;
  categoryId: string;
  expectedMenuSize: number;
  draftMenuItems: DraftMenuItem[];
  planId: "starter" | "growth" | "premium";
}) {
  return request<{
    application: {
      id: string;
      application_code: string;
      status: string;
      quoted_amount_inr: number;
      planName: string;
      stallNumber: string;
    };
  }>("/api/onboarding/applications", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function submitPaymentProof(
  code: string,
  payload: {
    ownerMobile: string;
    utrNumber: string;
    fileName: string;
    contentType: "image/jpeg" | "image/png" | "image/webp";
    base64: string;
  },
) {
  return request<{ applicationCode: string; status: string }>(`/api/onboarding/applications/${encodeURIComponent(code)}/payment`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function trackApplication(code: string, mobile: string) {
  const params = new URLSearchParams({ code: code.trim().toUpperCase(), mobile: mobile.trim() });
  return request<TrackedApplicationResponse>(`/api/onboarding/applications/track?${params.toString()}`);
}

export function loginOwnerWithEmail(email: string, password: string) {
  return request<{ session: { accessToken: string }; profile: { full_name: string; email: string } }>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export function loginOwnerWithMobile(mobile: string, password: string) {
  return request<{ session: { accessToken: string }; profile: { full_name: string; email: string } }>("/api/auth/mobile/login", {
    method: "POST",
    body: JSON.stringify({ mobile, password }),
  });
}

export function getOwnerDashboard() {
  return request<OwnerDashboardData>("/api/owner/dashboard");
}

export function addOwnerMenuItem(payload: {
  name: string;
  price: number;
  diet: "veg" | "nonveg" | "egg";
  section: string;
  description: string;
  image?: string | null;
}) {
  return request<{ item: OwnerDashboardData["menuItems"][number] }>("/api/owner/menu", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function toggleOwnerMenuAvailability(itemId: string, available: boolean) {
  return request<{ item: OwnerDashboardData["menuItems"][number] }>(`/api/owner/menu/${encodeURIComponent(itemId)}/availability`, {
    method: "PATCH",
    body: JSON.stringify({ available }),
  });
}

export function deleteOwnerMenuItem(itemId: string) {
  return request<{ deleted: boolean }>(`/api/owner/menu/${encodeURIComponent(itemId)}`, {
    method: "DELETE",
  });
}

export function createOwnerOffer(payload: {
  title: string;
  type: "Combo" | "Discount" | "Student Deal" | "Flash Offer";
  description: string;
  originalPrice: number;
  offerPrice: number;
  validFrom: string;
  validTo: string;
}) {
  return request<{ offer: OwnerDashboardData["offers"][number] }>("/api/owner/offers", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function deleteOwnerOffer(offerId: string) {
  return request<{ deleted: boolean }>(`/api/owner/offers/${encodeURIComponent(offerId)}`, {
    method: "DELETE",
  });
}

export function uploadOwnerImage(payload: {
  fileName: string;
  contentType: "image/jpeg" | "image/png" | "image/webp";
  base64: string;
}) {
  return request<{ url: string }>("/api/owner/upload-image", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
