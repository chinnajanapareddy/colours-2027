import { PLACE } from "@/data/places";
import { STRANDS } from "@/data/strands";
import { LETTER_PATHS } from "./letters";
import { mix, type PlanItem } from "./planner";
import { clock, DAYS } from "./time";

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

const stamp = (item: PlanItem, minutes: number) => {
  // Festival times are IST, five and a half hours ahead of UTC.
  const d = new Date(Date.UTC(2027, 0, 6 + item.day, 0, minutes - 330));
  return d.toISOString().replace(/[-:]|\.\d{3}/g, "");
};

const escape = (s: string) => s.replace(/([,;\\])/g, "\\$1");

export function saveCalendar(items: PlanItem[]) {
  const body = items.flatMap((i) => [
    "BEGIN:VEVENT",
    `UID:${i.token.replace(/[^a-z0-9]/gi, "-")}@colours27`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d{3}/g, "")}`,
    `DTSTART:${stamp(i, i.start)}`,
    `DTEND:${stamp(i, i.end)}`,
    `SUMMARY:${escape(i.title)}`,
    `LOCATION:${escape(`${PLACE[i.place].name}, Aditya University, Surampalem`)}`,
    "END:VEVENT",
  ]);
  const text = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//COLOURS 27//Festival plan//EN", ...body, "END:VCALENDAR"].join("\r\n");
  download(new Blob([text], { type: "text/calendar" }), "colours-27.ics");
}

const loadImage = async (src: string) => {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
};

/** A 1080 x 1920 story: the festival wordmark, reshaped by the plan. */
export async function savePoster(items: PlanItem[]): Promise<"shared" | "saved"> {
  await Promise.all([document.fonts.load("600 60px Anek"), document.fonts.load("500 30px Anek")]);
  const W = 1080;
  const H = 1920;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#fff";
  c.fillRect(0, 0, W, H);

  const m = mix(items);
  const total = m.reduce((a, b) => a + b, 0) || 1;
  const grow = m.map((v) => 1 + (v / total) * 7);
  const sum = grow.reduce((a, b) => a + b, 0);
  const margin = 56;
  const gap = 10;
  const room = W - margin * 2 - gap * 6;
  const letters = { y: 150, h: 200, sw: 25 };
  const strip = { y: 374, h: 800 };
  const photos = await Promise.all(STRANDS.map((s) => loadImage(s.photo)));

  let x = margin;
  STRANDS.forEach((s, i) => {
    const w = (room * grow[i]) / sum;
    const p = new Path2D();
    p.addPath(new Path2D(LETTER_PATHS[s.letter]), new DOMMatrix([(w - letters.sw) / 100, 0, 0, (letters.h - letters.sw) / 100, x + letters.sw / 2, letters.y + letters.sw / 2]));
    c.strokeStyle = "#101114";
    c.lineWidth = letters.sw;
    c.lineCap = "square";
    c.lineJoin = "miter";
    c.stroke(p);

    const img = photos[i];
    const k = Math.max(w / img.width, strip.h / img.height);
    const sw = w / k;
    const sh = strip.h / k;
    c.filter = m[i] ? "none" : "grayscale(1) opacity(0.45)";
    c.drawImage(img, (img.width - sw) / 2, (img.height - sh) * 0.35, sw, sh, x, strip.y, w, strip.h);
    c.filter = "none";
    x += w + gap;
  });

  c.fillStyle = "#101114";
  c.textBaseline = "alphabetic";
  const type = (size: number, weight: number, stretch: CanvasFontStretch) => {
    c.font = `${weight} ${size}px Anek, sans-serif`;
    if ("fontStretch" in c) c.fontStretch = stretch;
  };
  type(66, 600, "expanded");
  c.fillText("My three days", margin, 1280);

  const col = (W - margin * 2) / 3;
  DAYS.forEach((d, i) => {
    const left = margin + col * i;
    type(38, 600, "semi-expanded");
    c.fillText(`${d.short} ${d.date}`, left, 1364);
    const mine = items.filter((it) => it.day === d.n).slice(0, 7);
    mine.forEach((it, n) => {
      const y = 1416 + n * 52;
      c.fillStyle = STRANDS.find((s) => s.id === it.strand)!.hex;
      c.fillRect(left, y - 20, 18, 18);
      c.fillStyle = "#101114";
      type(27, 500, "condensed");
      let t = `${clock(it.start)} ${it.title}`;
      while (c.measureText(t).width > col - 46 && t.length > 6) t = `${t.slice(0, -2).trimEnd()}…`;
      c.fillText(t, left + 30, y);
    });
    if (!mine.length) {
      type(27, 500, "condensed");
      c.fillStyle = "#5a5e69";
      c.fillText("Free day", left, 1416);
      c.fillStyle = "#101114";
    }
  });

  type(30, 500, "normal");
  c.fillText("7 to 9 January 2027, Aditya University, Surampalem", margin, H - 76);

  const blob = await new Promise<Blob>((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("Could not draw the poster"))), "image/png"));
  const file = new File([blob], "my-colours-27.png", { type: "image/png" });
  if (window.matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: "My COLOURS ’27" });
      return "shared";
    } catch (e) {
      if ((e as Error).name === "AbortError") return "shared";
    }
  }
  download(blob, file.name);
  return "saved";
}

export const shareLink = (tokens: string[]) =>
  `${window.location.origin}${window.location.pathname}${window.location.search}#plan=${encodeURIComponent(tokens.join(","))}`;
