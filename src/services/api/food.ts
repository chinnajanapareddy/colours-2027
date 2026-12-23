import { apiRequest } from "./client";
import type { CategoryRecord, MenuItemRecord, OfferRecord, StallRecord } from "./types";

export async function getCategories(section?: "food" | "games"): Promise<{
  categories: CategoryRecord[];
  prohibitedGames: string[];
  counts: { food: number; games: number; prohibited: number };
}> {
  const query = section ? `?section=${encodeURIComponent(section)}` : "";
  return apiRequest(`/api/categories${query}`, { auth: false });
}

export async function getOffers(): Promise<{ offers: OfferRecord[] }> {
  return apiRequest("/api/offers", { auth: false });
}

export async function getUserFavourites(): Promise<{
  favourites: Array<{ id: string; user_id: string; stall_id: string | null; menu_item_id: string | null; created_at: string }>;
}> {
  return apiRequest("/api/user/favourites");
}

export async function addUserFavourite(input: { stallId?: string; menuItemId?: string }) {
  return apiRequest<{ favourite: { id: string; stall_id: string | null; menu_item_id: string | null } }>("/api/user/favourites", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function removeUserFavourite(id: string): Promise<{ ok: boolean }> {
  return apiRequest(`/api/user/favourites/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export type FoodItemWithStall = MenuItemRecord & { stall?: StallRecord };
