export type Day = 1 | 2 | 3;

export const DAYS: { n: Day; short: string; long: string; date: number }[] = [
  { n: 1, short: "Thu", long: "Thursday", date: 7 },
  { n: 2, short: "Fri", long: "Friday", date: 8 },
  { n: 3, short: "Sat", long: "Saturday", date: 9 },
];

export const dayName = (d: Day) => DAYS[d - 1].long;

/** 810 becomes "1:30 pm". */
export function clock(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  const h12 = ((h + 11) % 12) + 1;
  return `${h12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "am" : "pm"}`;
}

/** "10 am to 1 pm", or "2 to 4:30 pm" when both ends share a half of the day. */
export function span(a: number, b: number): string {
  const sameHalf = a < 720 === b < 720;
  return `${sameHalf ? clock(a).slice(0, -3) : clock(a)} to ${clock(b)}`;
}

/** 95 becomes "1 h 35 min". */
export function duration(min: number): string {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return [h ? `${h} h` : "", m ? `${m} min` : ""].filter(Boolean).join(" ") || "0 min";
}

export type FestivalNow =
  | { phase: "before"; days: number }
  | { phase: "during"; day: Day; minutes: number }
  | { phase: "after" };

/** Where we are relative to the festival, always in Indian Standard Time. */
export function festivalNow(now = new Date()): FestivalNow {
  const ist = new Date(now.getTime() + 330 * 60_000);
  const today = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate());
  const diff = Math.round((Date.UTC(2027, 0, 7) - today) / 86_400_000);
  if (diff > 0) return { phase: "before", days: diff };
  if (diff > -3) return { phase: "during", day: (1 - diff) as Day, minutes: ist.getUTCHours() * 60 + ist.getUTCMinutes() };
  return { phase: "after" };
}

export function countdown(now: FestivalNow): string {
  if (now.phase === "before") return now.days === 1 ? "Starts tomorrow" : `${now.days} days to go`;
  if (now.phase === "during") return `Day ${now.day} of 3 is on now`;
  return "See you at the next one";
}
