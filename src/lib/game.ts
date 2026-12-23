import { STRANDS } from "@/data/strands";

/** Everything the games share: scores per game, names, and the campus total. */
export interface Scores {
  kabaddi: number;
  punugulu: number;
  mango: number;
  dj: number;
}

export interface BoardRow {
  name: string;
  kabaddi?: number;
  punugulu?: number;
  mango?: number;
  dj?: number;
  mine?: boolean;
}

const KEY = "colours27.games";
const NAME = "colours27.gamer";

export const ZERO: Scores = { kabaddi: 0, punugulu: 0, mango: 0, dj: 0 };

export function readScores(): Scores {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    const s = { ...ZERO, ...(typeof raw === "object" && raw ? raw : {}) } as Scores;
    return { kabaddi: +s.kabaddi || 0, punugulu: +s.punugulu || 0, mango: +s.mango || 0, dj: +s.dj || 0 };
  } catch {
    return { ...ZERO };
  }
}

export function writeScores(s: Scores) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* old storage, games still count for the session */
  }
}

export function gamerName(): string {
  return localStorage.getItem(NAME) ?? "";
}

export function setGamerName(name: string) {
  try {
    localStorage.setItem(NAME, name);
  } catch {
    /* no name needed to play */
  }
}

export const total = (s: Scores) => s.kabaddi + s.punugulu + s.mango + s.dj;

/** Other people's devices can talk to each other at the fest; this simulates it. */
export function campusBoard(me: Scores): BoardRow[] {
  const seeds: BoardRow[] = [
    { name: "Meher", kabaddi: 7, punugulu: 41, dj: 13 },
    { name: "Sravani", punugulu: 12, mango: 27 },
    { name: "Nikhil", kabaddi: 5, dj: 17, mango: 6 },
    { name: "Ayesha", kabaddi: 3, punugulu: 30 },
    { name: "Teja", dj: 9, mango: 19 },
  ];
  const rows = [...seeds, { name: gamerName() || "You", ...me, mine: true } as BoardRow];
  rows.forEach((r) => {
    (r as BoardRow & { sum: number }).sum = (r.kabaddi ?? 0) + (r.punugulu ?? 0) + (r.mango ?? 0) + (r.dj ?? 0);
  });
  return rows.sort((a, b) => (b as never)["sum"] - (a as never)["sum"]);
}

export const GAME_STRAND = {
  kabaddi: STRANDS.find((s) => s.id === "sport")!,
  punugulu: STRANDS.find((s) => s.id === "food")!,
  mango: STRANDS.find((s) => s.id === "art")!,
  dj: STRANDS.find((s) => s.id === "music")!,
};

export type GameId = keyof Scores;
