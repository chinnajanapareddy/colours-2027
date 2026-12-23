import type { PlaceId } from "@/data/places";
import type { StrandId } from "@/data/strands";
import { API_BASE, apiRequest, getStoredSession, tryRefreshSession } from "@/services/api/client";

export interface Story {
  id: string;
  name: string;
  text: string;
  strand: StrandId;
  /** Milliseconds since the epoch. */
  at: number;
  place?: PlaceId;
  /** Original uploaded photo URL or sample photo URL. */
  src?: string;
  /** Sample posts use a stock photograph instead. */
  stock?: number;
  alt?: string;
  mine?: boolean;
  seed?: boolean;
  views: number;
  loves: number;
  loved?: boolean;
}

const MINE_IDS_KEY = "colours27.stories.mine.v2";
const LOVED_IDS_KEY = "colours27.stories.loved.v2";
const SEEN_KEY = "colours27.seen";
const LIFETIME = 24 * 60 * 60 * 1000;

/** The festival's own feed, so the section is never empty on a first visit. */
const SEED: Omit<Story, "id" | "at" | "views" | "loves" | "seed">[] = [
  { name: "Sravani", text: "Squares chalked at nine. Mine was finished by two.", strand: "art", stock: 10147068, alt: "Young woman colouring a rangoli on the ground", place: "mango-park" },
  { name: "Sai Teja", text: "Kabaddi raid at CV Raman Ground. My shoulders are done.", strand: "sport", stock: 35887578, alt: "Volleyball match seen through the net on a red-earth court", place: "raman-ground" },
  { name: "Meher", text: "Third plate of punugulu. No regrets.", strand: "food", stock: 30183073, alt: "Busy night market with a food stall lit up", place: "food-street" },
  { name: "Nikhil", text: "Band night from the third row. My voice is gone.", strand: "music", stock: 35340079, alt: "Concert crowd with phone lights held up at night", place: "main-stage" },
  { name: "Ayesha", text: "Rangoli powder in my hair until Thursday.", strand: "fiesta", stock: 37470683, alt: "Three friends in silk sarees laughing together", place: "gate" },
];

export function seedStories(now = Date.now()): Story[] {
  const lovedIds = readLovedIds();
  return SEED.map((s, i) => {
    const id = `seed-${i}`;
    return {
      ...s,
      id,
      seed: true,
      at: now - (2 + i * 2) * 3_600_000,
      views: 14 + i * 9,
      loves: 5 + i * 4,
      loved: lovedIds.includes(id),
    };
  });
}

export function timeAgo(at: number): string {
  const mins = Math.max(1, Math.round((Date.now() - at) / 60_000));
  if (mins < 60) return `${mins} min`;
  const hours = Math.round(mins / 60);
  return hours < 24 ? `${hours} h` : "1 d";
}

function readIdList(key: string): string[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function writeIdList(key: string, list: string[]) {
  try {
    localStorage.setItem(key, JSON.stringify(list.slice(-200)));
  } catch {
    /* ignore storage errors */
  }
}

export const readSeen = (): string[] => readIdList(SEEN_KEY);
export const writeSeen = (list: string[]) => writeIdList(SEEN_KEY, list);
export const readMineIds = (): string[] => readIdList(MINE_IDS_KEY);
export const addMineId = (id: string) => writeIdList(MINE_IDS_KEY, [...new Set([...readMineIds(), id])]);
export const removeMineId = (id: string) => writeIdList(MINE_IDS_KEY, readMineIds().filter((x) => x !== id));
export const readLovedIds = (): string[] => readIdList(LOVED_IDS_KEY);
export const setLovedId = (id: string, loved: boolean) => {
  const current = readLovedIds();
  writeIdList(
    LOVED_IDS_KEY,
    loved ? [...new Set([...current, id])] : current.filter((x) => x !== id),
  );
};

export function resolvePhotoMimeType(file: File): "image/jpeg" | "image/png" | "image/webp" | null {
  const mime = file.type.toLowerCase();
  if (mime === "image/jpeg" || mime === "image/jpg") return "image/jpeg";
  if (mime === "image/png") return "image/png";
  if (mime === "image/webp") return "image/webp";

  const ext = file.name.split(".").pop()?.toLowerCase();
  if (ext === "jpg" || ext === "jpeg") return "image/jpeg";
  if (ext === "png") return "image/png";
  if (ext === "webp") return "image/webp";
  return null;
}

/**
 * Streams any original JPG, JPEG, PNG, or WEBP photo in 2 MB binary chunks
 * with no file-size limit and zero quality-reducing compression.
 */
export async function uploadStoryPhotoChunked(
  file: File,
  onProgress?: (percent: number) => void,
): Promise<string> {
  const contentType = resolvePhotoMimeType(file);
  if (!contentType) {
    throw new Error("Only JPG, JPEG, PNG, and WEBP photos are allowed.");
  }

  const session = getStoredSession();
  if (!session?.access_token) {
    throw new Error("Please sign in to upload a photo.");
  }

  const init = await apiRequest<{ uploadId: string; chunkSizeBytes: number }>("/api/stories/upload/init", {
    method: "POST",
    body: JSON.stringify({ fileName: file.name || "story.jpg", contentType }),
  });

  const chunkSize = init.chunkSizeBytes || 2 * 1024 * 1024;
  const totalBytes = file.size;
  let offset = 0;

  while (offset < totalBytes) {
    const end = Math.min(totalBytes, offset + chunkSize);
    const chunkBuffer = await file.slice(offset, end).arrayBuffer();

    const sendChunk = async (token: string) =>
      fetch(`${API_BASE}/api/stories/upload/chunk/${init.uploadId}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/octet-stream",
          Authorization: `Bearer ${token}`,
        },
        body: chunkBuffer,
      });

    let activeToken = getStoredSession()?.access_token ?? session.access_token;
    let res: Response;
    try {
      res = await sendChunk(activeToken);
    } catch {
      // Retry once on transient mobile network drop
      try {
        res = await sendChunk(activeToken);
      } catch {
        throw new Error("Network error while uploading photo chunk. Please check your connection and try again.");
      }
    }

    if (res.status === 401) {
      const refreshed = await tryRefreshSession();
      if (refreshed?.access_token) {
        activeToken = refreshed.access_token;
        res = await sendChunk(activeToken);
      }
    }

    if (!res.ok) {
      const errJson = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(errJson.error ?? `Chunk upload failed (${res.status}).`);
    }
    offset = end;
    onProgress?.(Math.round((offset / totalBytes) * 100));
  }

  const done = await apiRequest<{ url: string }>(`/api/stories/upload/complete/${init.uploadId}`, {
    method: "POST",
  });
  return done.url;
}

export interface ContestLeaderEntry {
  rank: number;
  id: string;
  name: string;
  text: string;
  strand: StrandId;
  src: string | null;
  views: number;
  loves: number;
  at: number;
}

export interface ContestWinnerRecord {
  contest_date: string;
  rank: number;
  story_id: string | null;
  author_name: string;
  image_url: string | null;
  caption: string;
  loves: number;
  prize: string;
  verified_at: string;
}

export interface PhotoContestData {
  contestDate: string;
  windowLabel: string;
  config: {
    title: string;
    prize1: string;
    prize2: string;
    prize3: string;
    rules: string;
    active: boolean;
  };
  leadingNow: ContestLeaderEntry[];
  todaysWinners: ContestWinnerRecord[];
  pastWinners: ContestWinnerRecord[];
}

export async function fetchPhotoContest(): Promise<PhotoContestData> {
  return apiRequest<PhotoContestData>("/api/stories/contest");
}

export async function fetchStories(): Promise<Story[]> {
  const now = Date.now();
  const mineIds = readMineIds();
  const lovedIds = readLovedIds();

  const res = await apiRequest<{ stories: Story[] }>("/api/stories");
  const remote = res.stories
    .filter((s) => now - s.at < LIFETIME)
    .map((s) => ({
      ...s,
      mine: Boolean(s.mine) || mineIds.includes(s.id),
      loved: typeof s.loved === "boolean" ? s.loved : lovedIds.includes(s.id),
    }));
  return [...remote, ...seedStories(now)].sort((a, b) => b.at - a.at);
}

export async function createRemoteStory(input: {
  name: string;
  text: string;
  strand: StrandId;
  place?: PlaceId;
  imageUrl?: string;
}): Promise<Story> {
  const res = await apiRequest<{ story: Story }>("/api/stories", {
    method: "POST",
    body: JSON.stringify(input),
  });
  addMineId(res.story.id);
  return { ...res.story, mine: true, loved: false };
}

export async function incrementRemoteView(id: string): Promise<void> {
  if (id.startsWith("seed-")) return;
  await apiRequest<{ ok: boolean }>(`/api/stories/${encodeURIComponent(id)}/view`, {
    method: "POST",
  }).catch(() => {});
}

export async function toggleRemoteLove(id: string): Promise<{ loved: boolean; loves: number } | null> {
  if (id.startsWith("seed-")) return null;
  try {
    return await apiRequest<{ ok: boolean; loved: boolean; loves: number }>(
      `/api/stories/${encodeURIComponent(id)}/love`,
      { method: "POST" },
    );
  } catch {
    return null;
  }
}

export async function deleteRemoteStory(id: string): Promise<void> {
  removeMineId(id);
  if (id.startsWith("seed-")) return;
  await apiRequest<{ ok: boolean }>(`/api/stories/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}
