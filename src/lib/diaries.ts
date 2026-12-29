import { API_BASE } from "@/services/api/client";

const DIARY_TOKEN_KEY = "colours27.diaryToken";
const DIARY_CODE_KEY = "colours27.diaryCode";

export function getDiaryToken(): string | null {
  try {
    return localStorage.getItem(DIARY_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function getStoredDiaryCode(): string | null {
  try {
    return localStorage.getItem(DIARY_CODE_KEY);
  } catch {
    return null;
  }
}

export function setDiarySession(token: string | null, code?: string | null): void {
  try {
    if (token) {
      localStorage.setItem(DIARY_TOKEN_KEY, token);
      if (code) localStorage.setItem(DIARY_CODE_KEY, code);
    } else {
      localStorage.removeItem(DIARY_TOKEN_KEY);
      localStorage.removeItem(DIARY_CODE_KEY);
    }
    window.dispatchEvent(new CustomEvent("colours-diary-auth-changed"));
  } catch {
    /* ignore */
  }
}

async function diaryRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getDiaryToken();
  const headers = new Headers(init.headers);
  if (init.body && typeof init.body === "string" && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (token) headers.set("x-diary-token", token);
  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export interface DiaryCategory {
  id: string;
  slug: string;
  name: string;
  description: string;
  colorHex: string;
  sortOrder: number;
  postCount: number;
}

export interface DiarySubmission {
  id: string;
  participantCode: string;
  categoryId: string;
  categoryName: string;
  categoryColor: string;
  caption: string;
  hashtags: string[];
  mediaUrl: string;
  mediaType: "image" | "video";
  submissionDateIst: string;
  featuredStatus: boolean;
  likesCount: number;
  viewsCount: number;
  liked: boolean;
  createdAt: string;
}

export interface DiaryMeResponse {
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
  resetsAt: string;
  submissions: Array<{
    id: string;
    categoryId: string;
    categoryName: string;
    caption: string;
    hashtags: string[];
    mediaUrl: string;
    mediaType: "image" | "video";
    submissionDateIst: string;
    moderationStatus: string;
    featuredStatus: boolean;
    likesCount: number;
    viewsCount: number;
    createdAt: string;
  }>;
}

export interface DiaryTodayResponse {
  todayIst: string;
  stats: {
    totalParticipants: number;
    todaySubmissions: number;
    totalSubmissions: number;
    totalLikes: number;
    totalViews: number;
  };
  submissions: DiarySubmission[];
  recognitionTop: Array<{
    rank: number;
    id: string;
    participantCode: string;
    categoryId: string;
    categoryName: string;
    categoryColor: string;
    caption: string;
    mediaUrl: string;
    mediaType: "image" | "video";
    likesCount: number;
    viewsCount: number;
  }>;
}

export interface DiaryFeaturedResponse {
  featured: DiarySubmission[];
  pastHighlights: Array<{
    id: string;
    participantCode: string;
    categoryId: string;
    categoryName: string;
    categoryColor: string;
    caption: string;
    mediaUrl: string;
    mediaType: "image" | "video";
    submissionDateIst: string;
    likesCount: number;
    viewsCount: number;
  }>;
  availableDates: Array<{ date: string; count: number }>;
}

export async function registerDiaryParticipant(mobile: string) {
  const res = await diaryRequest<{
    returning: boolean;
    unverifiedNotice: string;
    participant: {
      participantCode: string;
      mobile: string;
      status: string;
      createdAt: string;
    };
    participantToken: string;
  }>("/api/diaries/register", {
    method: "POST",
    body: JSON.stringify({ mobile }),
  });
  setDiarySession(res.participantToken, res.participant.participantCode);
  return res;
}

export function getDiaryMe() {
  return diaryRequest<DiaryMeResponse>("/api/diaries/me");
}

export function getDiaryCategories() {
  return diaryRequest<{ categories: DiaryCategory[] }>("/api/diaries/categories");
}

export function getDiaryToday() {
  return diaryRequest<DiaryTodayResponse>("/api/diaries/today");
}

export function getDiaryFeatured() {
  return diaryRequest<DiaryFeaturedResponse>("/api/diaries/featured");
}

export function getDiaryFeed(params: {
  date?: string;
  category?: string;
  q?: string;
  sort?: "latest" | "most_liked" | "most_viewed";
  page?: number;
  limit?: number;
}) {
  const qs = new URLSearchParams();
  if (params.date) qs.set("date", params.date);
  if (params.category && params.category !== "all") qs.set("category", params.category);
  if (params.q) qs.set("q", params.q);
  if (params.sort) qs.set("sort", params.sort);
  if (params.page) qs.set("page", String(params.page));
  if (params.limit) qs.set("limit", String(params.limit));
  return diaryRequest<{
    page: number;
    limit: number;
    total: number;
    hasMore: boolean;
    submissions: DiarySubmission[];
  }>(`/api/diaries/feed?${qs.toString()}`);
}

export function toggleDiaryLike(submissionId: string) {
  return diaryRequest<{ ok: boolean; liked: boolean; likesCount: number }>(
    `/api/diaries/${encodeURIComponent(submissionId)}/like`,
    { method: "POST" },
  );
}

export function recordDiaryView(submissionId: string) {
  return diaryRequest<{ ok: boolean; viewsCount: number }>(
    `/api/diaries/${encodeURIComponent(submissionId)}/view`,
    { method: "POST" },
  );
}

export function resolveDiaryMediaType(file: File): "image/jpeg" | "image/png" | "image/webp" | "video/mp4" | null {
  const t = file.type.toLowerCase();
  if (t === "image/jpeg" || t === "image/jpg") return "image/jpeg";
  if (t === "image/png") return "image/png";
  if (t === "image/webp") return "image/webp";
  if (t === "video/mp4") return "video/mp4";
  const name = file.name.toLowerCase();
  if (name.endsWith(".jpg") || name.endsWith(".jpeg")) return "image/jpeg";
  if (name.endsWith(".png")) return "image/png";
  if (name.endsWith(".webp")) return "image/webp";
  if (name.endsWith(".mp4")) return "video/mp4";
  return null;
}

export async function uploadDiaryMedia(
  file: File,
  onProgress?: (percent: number) => void,
): Promise<{ url: string; mediaType: "image" | "video" }> {
  const contentType = resolveDiaryMediaType(file);
  if (!contentType) {
    throw new Error("Only JPG, PNG, WebP photos or MP4 short videos are allowed.");
  }
  const token = getDiaryToken();
  if (!token) throw new Error("Register with your mobile number first.");

  const init = await diaryRequest<{ uploadId: string; chunkSizeBytes: number }>(
    "/api/diaries/upload/init",
    {
      method: "POST",
      body: JSON.stringify({ fileName: file.name || "diary.jpg", contentType }),
    },
  );

  const chunkSize = init.chunkSizeBytes || 2 * 1024 * 1024;
  let offset = 0;
  while (offset < file.size) {
    const end = Math.min(file.size, offset + chunkSize);
    const chunk = await file.slice(offset, end).arrayBuffer();
    const res = await fetch(`${API_BASE}/api/diaries/upload/chunk/${init.uploadId}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/octet-stream",
        "x-diary-token": token,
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

  return diaryRequest<{ url: string; mediaType: "image" | "video" }>(
    `/api/diaries/upload/complete/${init.uploadId}`,
    { method: "POST" },
  );
}

export function createDiarySubmission(payload: {
  categoryId: string;
  caption: string;
  hashtags?: string;
  mediaUrl: string;
  mediaType: "image" | "video";
}) {
  return diaryRequest<{
    submission: DiarySubmission;
    usedToday: number;
    remainingToday: number;
  }>("/api/diaries/submissions", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
