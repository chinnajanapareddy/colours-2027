import { apiRequest } from "./client";
import type { SavedItineraryRecord, UserPreferencesRecord } from "./types";

export async function getPreferences(): Promise<{ preferences: UserPreferencesRecord }> {
  return apiRequest("/api/user/preferences");
}

export async function savePreferences(input: {
  diet: "any" | "veg" | "nonveg";
  defaultBudget?: number | null;
  favouriteCategories: string[];
}): Promise<{ preferences: UserPreferencesRecord }> {
  return apiRequest("/api/user/preferences", {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export async function getItineraries(): Promise<{ itineraries: SavedItineraryRecord[] }> {
  return apiRequest("/api/user/itineraries");
}

export async function createItinerary(input: {
  title: string;
  date: string;
  arrive: string;
  depart: string;
  budgetPerPerson?: number | null;
  groupSize: number;
  items: Array<Record<string, unknown>>;
  source: "agent" | "draft" | "manual";
}): Promise<{ itinerary: SavedItineraryRecord }> {
  return apiRequest("/api/user/itineraries", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updateItinerary(
  id: string,
  patch: Partial<{
    title: string;
    date: string;
    arrive: string;
    depart: string;
    budgetPerPerson: number | null;
    groupSize: number;
    items: Array<Record<string, unknown>>;
    source: "agent" | "draft" | "manual";
  }>,
): Promise<{ itinerary: SavedItineraryRecord }> {
  return apiRequest(`/api/user/itineraries/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
}

export async function deleteItinerary(id: string): Promise<{ ok: boolean }> {
  return apiRequest(`/api/user/itineraries/${encodeURIComponent(id)}`, { method: "DELETE" });
}
