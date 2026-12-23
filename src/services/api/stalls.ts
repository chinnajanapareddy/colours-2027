import { apiRequest } from "./client";
import type { FestivalStats, MenuItemRecord, OfferRecord, StallRecord } from "./types";

export async function getStalls(params?: {
  category?: string;
  mainCategory?: string;
  status?: string;
  q?: string;
}): Promise<{ stalls: StallRecord[]; stats: FestivalStats }> {
  const qs = new URLSearchParams();
  if (params?.category) qs.set("category", params.category);
  if (params?.mainCategory) qs.set("mainCategory", params.mainCategory);
  if (params?.status) qs.set("status", params.status);
  if (params?.q) qs.set("q", params.q);
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  return apiRequest(`/api/stalls${suffix}`, { auth: false });
}

export async function getStallDetails(idOrNumber: string): Promise<{
  stall: StallRecord;
  menu: MenuItemRecord[];
  offers: OfferRecord[];
}> {
  return apiRequest(`/api/stalls/${encodeURIComponent(idOrNumber)}`, { auth: false });
}
