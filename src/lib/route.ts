import { anchors, graphEdges as E, graphNodes as N } from "@/data/campus";
import { PLACES, type PlaceId } from "@/data/places";

export interface Route {
  points: [number, number][];
  metres: number;
  minutes: number;
  /** Grounds and halls the path goes past, in walking order. */
  past: PlaceId[];
}

const count = N.length / 2;
const links: [number, number][][] = Array.from({ length: count }, () => []);
for (let i = 0; i < E.length; i += 2) {
  const a = E[i];
  const b = E[i + 1];
  const w = Math.hypot(N[a * 2] - N[b * 2], N[a * 2 + 1] - N[b * 2 + 1]);
  links[a].push([b, w]);
  links[b].push([a, w]);
}

const cache = new Map<string, Route>();

/** Shortest walking route over the campus paths (Dijkstra, 75 m a minute). */
export function walk(from: PlaceId, to: PlaceId): Route {
  const key = `${from}>${to}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const s = anchors[from];
  const t = anchors[to];
  const dist = new Array<number>(count).fill(Infinity);
  const prev = new Array<number>(count).fill(-1);
  const done = new Array<boolean>(count).fill(false);
  dist[s] = 0;
  for (;;) {
    let u = -1;
    for (let i = 0; i < count; i++) if (!done[i] && dist[i] < Infinity && (u < 0 || dist[i] < dist[u])) u = i;
    if (u < 0 || u === t) break;
    done[u] = true;
    for (const [v, w] of links[u]) {
      if (dist[u] + w < dist[v]) {
        dist[v] = dist[u] + w;
        prev[v] = u;
      }
    }
  }

  const points: [number, number][] = [];
  for (let u = t; u >= 0; u = prev[u]) points.unshift([N[u * 2], N[u * 2 + 1]]);
  const metres = Math.round(dist[t] / 10) * 10;

  const past: PlaceId[] = [];
  for (const [x, y] of points) {
    for (const p of PLACES) {
      if (p.kind !== "ground" || p.id === from || p.id === to || past.includes(p.id)) continue;
      if (Math.hypot(p.x - x, p.y - y) < 95) past.push(p.id);
    }
  }

  const route = { points, metres, minutes: from === to ? 0 : Math.max(1, Math.round(dist[t] / 75)), past };
  cache.set(key, route);
  return route;
}

export const distanceLabel = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${m} m`);
