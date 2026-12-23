import { apiRequest } from "./client";
import type { FacilityRecord, FestivalStats, GroundMapRecord, MapSlotRecord, StallRecord } from "./types";

export interface MapResponse {
  map: GroundMapRecord | null;
  slots: MapSlotRecord[];
  stalls: StallRecord[];
  facilities: FacilityRecord[];
  stats: FestivalStats;
}

export async function getMapData(): Promise<MapResponse> {
  return apiRequest<MapResponse>("/api/map", { auth: false });
}
