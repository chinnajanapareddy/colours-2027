import { slots, type Slot } from "@/data";
import { buildAerialSlotMap, MAIN_ENTRANCE } from "./aerialLayout";

export interface Pt {
  x: number;
  y: number;
}

const SIDE_LABEL: Record<string, string> = {
  top: "Top Row (Ferris Wheel Side)",
  right: "Right Row (East Perimeter)",
  bottom: "Bottom Row (Entrance Side)",
  left: "Left Row (West Perimeter)",
  pending: "Perimeter Row",
};

const LANDMARK: Record<string, string> = {
  gate: "Main Entrance Archway",
  "gate-in": "Central Blue-White Pavilion",
  "s-left": "Bottom-Left Walkway",
  "s-right": "Bottom-Right Walkway",
  sw: "South-West Corner (Water)",
  se: "South-East Corner (Water)",
  "w-mid": "Left Perimeter Promenade",
  nw: "North-West Corner (First Aid)",
  "n-mid": "Top Perimeter Promenade",
  ne: "North-East Corner (Washrooms)",
  "e-mid": "Right Perimeter Promenade",
};

// Perimeter inner promenade walkway matching 1024x576 festival-ground-topview.jpg
const WALKWAY_NODES: { id: string; x: number; y: number }[] = [
  { id: "gate", x: MAIN_ENTRANCE.x, y: MAIN_ENTRANCE.y },
  { id: "gate-in", x: 512, y: 454 },
  { id: "s-left", x: 300, y: 454 },
  { id: "s-right", x: 724, y: 454 },
  { id: "sw", x: 86, y: 454 },
  { id: "se", x: 938, y: 454 },
  { id: "w-mid", x: 86, y: 285 },
  { id: "nw", x: 86, y: 120 },
  { id: "n-mid", x: 512, y: 120 },
  { id: "ne", x: 938, y: 120 },
  { id: "e-mid", x: 938, y: 285 },
];

const WALKWAY_EDGES: [string, string][] = [
  ["gate", "gate-in"],
  ["gate-in", "s-left"],
  ["gate-in", "s-right"],
  ["s-left", "sw"],
  ["s-right", "se"],
  ["sw", "w-mid"],
  ["w-mid", "nw"],
  ["nw", "n-mid"],
  ["n-mid", "ne"],
  ["ne", "e-mid"],
  ["e-mid", "se"],
];

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

function closestOnSegment(p: Pt, a: Pt, b: Pt): Pt {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const len2 = vx * vx + vy * vy;
  if (!len2) return a;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / len2));
  return { x: a.x + t * vx, y: a.y + t * vy };
}

export function slotCentre(s: Slot): Pt {
  const map = buildAerialSlotMap(slots);
  const rect = map.get(s.id);
  if (rect) return { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 };
  return { x: s.x + s.width / 2, y: s.y + s.height / 2 };
}

export function slotDoor(s: Slot): Pt {
  const map = buildAerialSlotMap(slots);
  const rect = map.get(s.id);
  const box = rect ?? { x: s.x, y: s.y, w: s.width, h: s.height, side: s.side as "top" | "right" | "bottom" | "left" };
  const pad = 6;
  switch (box.side) {
    case "top":
      return { x: box.x + box.w / 2, y: box.y + box.h + pad };
    case "bottom":
      return { x: box.x + box.w / 2, y: box.y - pad };
    case "left":
      return { x: box.x + box.w + pad, y: box.y + box.h / 2 };
    case "right":
      return { x: box.x - pad, y: box.y + box.h / 2 };
    default:
      return { x: box.x + box.w / 2, y: box.y + box.h / 2 };
  }
}

export interface RouteResult {
  points: Pt[];
  steps: string[];
  length: number;
}

export function routeToSlot(slot: Slot): RouteResult {
  const map = buildAerialSlotMap(slots);
  const rect = map.get(slot.id);
  const effectiveSide = rect?.side ?? slot.side;
  const door = slotDoor(slot);
  const nodes = new Map<string, Pt>(WALKWAY_NODES.map((n) => [n.id, { x: n.x, y: n.y }]));
  let edges: [string, string][] = [...WALKWAY_EDGES];

  let best = { d: Infinity, idx: 0, pt: door };
  edges.forEach(([a, b], idx) => {
    const c = closestOnSegment(door, nodes.get(a)!, nodes.get(b)!);
    const d = dist(c, door);
    if (d < best.d) best = { d, idx, pt: c };
  });
  const [ea, eb] = edges[best.idx];
  nodes.set("__join", best.pt);
  nodes.set("__door", door);
  edges = edges.filter((_, i) => i !== best.idx);
  edges.push([ea, "__join"], ["__join", eb], ["__join", "__door"]);

  const adj = new Map<string, { to: string; w: number }[]>();
  edges.forEach(([a, b]) => {
    const w = dist(nodes.get(a)!, nodes.get(b)!);
    adj.set(a, [...(adj.get(a) ?? []), { to: b, w }]);
    adj.set(b, [...(adj.get(b) ?? []), { to: a, w }]);
  });

  const d = new Map<string, number>([["gate", 0]]);
  const prev = new Map<string, string>();
  const todo = new Set<string>(nodes.keys());
  while (todo.size) {
    let u: string | null = null;
    todo.forEach((n) => {
      if (d.has(n) && (u === null || d.get(n)! < d.get(u)!)) u = n;
    });
    if (u === null || u === "__door") break;
    todo.delete(u);
    (adj.get(u) ?? []).forEach(({ to, w }) => {
      const nd = d.get(u!)! + w;
      if (nd < (d.get(to) ?? Infinity)) {
        d.set(to, nd);
        prev.set(to, u!);
      }
    });
  }

  const ids: string[] = [];
  for (let cur: string | undefined = "__door"; cur; cur = prev.get(cur)) ids.unshift(cur);
  const points = ids.map((id) => nodes.get(id)!);
  const landmarks = ids.filter((id) => LANDMARK[id] && id !== "gate" && id !== "gate-in");
  const numLabel = slot.stallNumber ?? slot.number;
  const steps = [
    `Start at ${LANDMARK.gate} (Bottom Center)`,
    ...landmarks.map((id) => `Walk via ${LANDMARK[id]}`),
    `Arrive at Stall #${numLabel} on the ${SIDE_LABEL[effectiveSide] ?? "Perimeter Row"}`,
  ];
  return { points, steps, length: d.get("__door") ?? 0 };
}

export const pointsToPath = (pts: Pt[]) => pts.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
