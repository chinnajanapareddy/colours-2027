import { apiRequest } from "./client";
import type { AnnouncementRecord, FestivalBundle, FestivalInfo, FestivalStats } from "./types";

export async function getFestivalBundle(): Promise<FestivalBundle> {
  return apiRequest<FestivalBundle>("/api/festival", { auth: false, cache: "no-store" });
}

export async function getAuctionInfo(): Promise<{
  festival: FestivalInfo;
  auction: FestivalInfo["auction"];
  prohibitedGames: string[];
  stats: FestivalStats;
}> {
  return apiRequest("/api/auction", { auth: false });
}

export async function getAnnouncements(): Promise<{ announcements: AnnouncementRecord[] }> {
  return apiRequest("/api/announcements", { auth: false });
}
