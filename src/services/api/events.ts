import { apiRequest } from "./client";
import type { EventRecord } from "./types";

export async function getEvents(section?: "sports" | "culturals" | "creo"): Promise<{
  events: EventRecord[];
  source: string;
}> {
  const query = section ? `?section=${encodeURIComponent(section)}` : "";
  return apiRequest(`/api/events${query}`, { auth: false });
}
