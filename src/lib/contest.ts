import { API_BASE, getStoredSession } from "@/services/api/client";
import { resolveStoryMediaType } from "./stories";

const CONTEST_TOKEN_KEY = "colours27.contestToken";
const CONTEST_CODE_KEY = "colours27.contestCode";

export function getContestToken(): string | null {
  try {
    return localStorage.getItem(CONTEST_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function getStoredParticipantCode(): string | null {
  try {
    return localStorage.getItem(CONTEST_CODE_KEY);
  } catch {
    return null;
  }
}

export function setContestSession(token: string | null, code?: string | null): void {
  try {
    if (token) {
      localStorage.setItem(CONTEST_TOKEN_KEY, token);
      if (code) localStorage.setItem(CONTEST_CODE_KEY, code);
      window.dispatchEvent(new CustomEvent("colours-contest-auth-changed"));
    } else {
      localStorage.removeItem(CONTEST_TOKEN_KEY);
      localStorage.removeItem(CONTEST_CODE_KEY);
      window.dispatchEvent(new CustomEvent("colours-contest-auth-changed"));
    }
  } catch {
    /* ignore */
  }
}

async function contestRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getContestToken();
  const siteSession = getStoredSession();
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (token) headers.set("x-contest-token", token);
  if (siteSession?.access_token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${siteSession.access_token}`);
  }
  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export interface ContestParticipantMe {
  participant: {
    participantCode: string;
    mobile: string;
    status: string;
    createdAt: string;
  };
  todayIst: string;
  dailyLimit: number;
  usedToday: number;
  remainingToday: number;
  performance: {
    totalLikes: number;
    totalValidViews: number;
    overallScore: number;
    dailyRank: number | null;
    overallRank: number | null;
  };
  stories: Array<{
    id: string;
    text: string;
    image_url: string | null;
    media_type: "image" | "video";
    stall_name: string | null;
    food_item: string | null;
    contest_day: string | null;
    loves: number;
    views: number;
    raw_views: number;
    score: number;
    created_at: string;
  }>;
}

export interface ContestFeedStory {
  id: string;
  participantCode: string;
  text: string;
  strand: string;
  src: string | null;
  mediaType: "image" | "video";
  stallId?: string;
  stallName?: string;
  foodItem?: string;
  contestTag: string;
  contestDay?: string;
  views: number;
  rawViews: number;
  loves: number;
  score: number;
  loved: boolean;
  at: number;
}

export interface ContestLeaderboardsResponse {
  contestDate: string;
  scoring: { likeWeight: number; viewWeight: number };
  dailyWindows: Array<{ day: number; date: string; label: string }>;
  dailyLeaderboard: Array<{
    rank: number;
    storyId: string;
    participantCode: string;
    src: string | null;
    mediaType: "image" | "video";
    foodItem: string | null;
    stallName: string | null;
    validLikes: number;
    validViews: number;
    rawViews: number;
    score: number;
  }>;
  overallLeaderboard: Array<{
    rank: number;
    participantCode: string;
    storiesCount: number;
    totalValidLikes: number;
    totalValidViews: number;
    totalRawViews: number;
    finalScore: number;
  }>;
}

export async function registerContestParticipant(mobile: string) {
  const res = await contestRequest<{
    returning: boolean;
    unverifiedNotice: string;
    participant: {
      participantCode: string;
      mobile: string;
      status: string;
      createdAt: string;
    };
    participantToken: string;
  }>("/api/contest/register", {
    method: "POST",
    body: JSON.stringify({ mobile }),
  });
  setContestSession(res.participantToken, res.participant.participantCode);
  return res;
}

export function getContestMe() {
  return contestRequest<ContestParticipantMe>("/api/contest/me");
}

export function getContestFeed(filter: "all" | "popular" | "most_liked" | "most_viewed" | "daily_top" = "all", date?: string) {
  const qs = new URLSearchParams({ filter });
  if (date) qs.set("date", date);
  return contestRequest<{ stories: ContestFeedStory[] }>(`/api/contest/feed?${qs.toString()}`);
}

export function getContestLeaderboards(date?: string) {
  const qs = date ? `?date=${encodeURIComponent(date)}` : "";
  return contestRequest<ContestLeaderboardsResponse>(`/api/contest/leaderboard${qs}`);
}

export function toggleContestLove(storyId: string) {
  return contestRequest<{ ok: boolean; loved: boolean; loves: number }>(
    `/api/contest/stories/${encodeURIComponent(storyId)}/love`,
    { method: "POST" },
  );
}

export async function uploadContestMediaChunked(
  file: File,
  onProgress?: (percent: number) => void,
): Promise<{ url: string; mediaType: "image" | "video" }> {
  const contentType = resolveStoryMediaType(file);
  if (!contentType) {
    throw new Error("Only JPG, PNG, WEBP photos or MP4, WEBM short videos are allowed.");
  }
  const token = getContestToken();
  if (!token) throw new Error("Register with your mobile number first.");

  const init = await contestRequest<{ uploadId: string; chunkSizeBytes: number }>(
    "/api/contest/stories/upload/init",
    {
      method: "POST",
      body: JSON.stringify({ fileName: file.name || "contest.jpg", contentType }),
    },
  );

  const chunkSize = init.chunkSizeBytes || 2 * 1024 * 1024;
  let offset = 0;
  while (offset < file.size) {
    const end = Math.min(file.size, offset + chunkSize);
    const chunk = await file.slice(offset, end).arrayBuffer();
    const res = await fetch(`${API_BASE}/api/contest/stories/upload/chunk/${init.uploadId}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/octet-stream",
        "x-contest-token": token,
      },
      body: chunk,
    });
    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(err.error ?? `Upload failed (${res.status}).`);
    }
    offset = end;
    onProgress?.(Math.round((offset / file.size) * 100));
  }

  return contestRequest<{ url: string; mediaType: "image" | "video" }>(
    `/api/contest/stories/upload/complete/${init.uploadId}`,
    { method: "POST" },
  );
}

export function createContestStory(payload: {
  text: string;
  imageUrl: string;
  mediaType: "image" | "video";
  stallId?: string;
  stallName?: string;
  foodItem: string;
  contestTag: string;
}) {
  return contestRequest<{
    story: ContestFeedStory;
    usedToday: number;
    remainingToday: number;
  }>("/api/contest/stories", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
