import { groundMap, type Slot } from "@/data";

export interface Pt {
  x: number;
  y: number;
}
export interface RouteResult {
  points: Pt[];
  steps: string[];
  /** Path length in map units (the ground map has no verified real-world scale). */
  length: number;
}

const LANDMARK: Record<string, string> = {
  gate: "Main Entrance",
  "gate-in": "just inside the gate",
  nw: "the north-west corner",
  "n-mid": "the north walkway",
  ne: "the north-east corner",
  "e-mid": "the east walkway",
  se: "the south-east corner",
  "s-mid": "the south walkway",
  sw: "the south-west corner",
  centre: "the centre of the ground",
};
const SIDE_LABEL = { top: "north", right: "east", bottom: "south", left: "west" } as const;

/** The point on a stall's frontage that faces the open walkway. */
export function slotDoor(s: Slot): Pt {
  switch (s.side) {
    case "top":
      return { x: s.x + s.width / 2, y: s.y + s.height };
    case "bottom":
      return { x: s.x + s.width / 2, y: s.y };
    case "left":
      return { x: s.x + s.width, y: s.y + s.height / 2 };
    default:
      return { x: s.x, y: s.y + s.height / 2 };
  }
}
export const slotCentre = (s: Slot): Pt => ({ x: s.x + s.width / 2, y: s.y + s.height / 2 });

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

function closestOnSegment(p: Pt, a: Pt, b: Pt): Pt {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2));
  return { x: a.x + t * dx, y: a.y + t * dy };
}

/** Shortest walk from the Main Entrance to a stall, over the ground map's own walkway graph. */
export function routeToSlot(slot: Slot): RouteResult {
  const nodes = new Map<string, Pt>(groundMap.nodes.map((n) => [n.id, { x: n.x, y: n.y }]));
  let edges: [string, string][] = groundMap.edges.map((e) => [...e] as [string, string]);
  const door = slotDoor(slot);

  // find nearest walkway point and split that edge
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

  // Dijkstra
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
  const steps = [
    `Start at the ${LANDMARK.gate}`,
    ...landmarks.map((id) => `Head to ${LANDMARK[id]}`),
    `Stall ${slot.number} is on the ${SIDE_LABEL[slot.side]} row`,
  ];
  return { points, steps, length: d.get("__door") ?? 0 };
}

export const pointsToPath = (pts: Pt[]) => pts.map((p, i) => `${i ? "L" : "M"}${p.x} ${p.y}`).join(" ");
