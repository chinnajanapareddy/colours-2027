import type { MappedPlace, Point } from './venue'

const blocks = [
  [496, 1083, 641, 1189],
  [496, 1467, 641, 1573],
]

const corners: Point[] = blocks.flatMap(([l, t, r, b]) => [[l, t], [l, b], [r, t], [r, b]] as Point[])

// Each spur walks out of a gate/queue and ends in the unobstructed part of the lawn.
const spurs: Record<string, Point[]> = {
  main: [[645, 2087], [645, 1745]],
  west: [[246, 1138], [351, 1138]],
  southwest: [[246, 1741], [351, 1741]],
  east: [[833, 665], [701, 665], [667, 695], [667, 834]],
  north: [[531, 511], [397, 540], [352, 596], [377, 667], [430, 704], [430, 834]],
  stage: [[551, 833]],
  automobile: [[549, 1189]],
  dining: [[549, 1573]],
  wheel: [[585, 1894], [645, 1894], [645, 1745]],
  toe: [[697, 1917], [645, 1917], [645, 1745]],
  columbus: [[700, 2056], [645, 2056], [645, 1745]],
  sugar: [[281, 684], [379, 680], [430, 704], [430, 834]],
}

function approach(p: MappedPlace): Point[] {
  if (!p.number) return spurs[p.id]
  const { x, z } = p.site
  if (p.number <= 4) return [[x, 735], [x, 834]]
  if (p.number > 108) return [[x, 735], [x, 834]]
  if (p.number >= 50 && p.number <= 70) return [[x, 1767], [Math.max(345, Math.min(x, 747)), 1740]]
  const right = p.number < 50
  return [[right ? 755 : 337, z], [right ? 744 : 349, Math.max(832, Math.min(z, 1745))]]
}

function clear(a: Point, b: Point) {
  return !blocks.some(([l, t, r, bottom]) => {
    // Clip against open rectangles, permitting travel along an edge.
    let start = 0
    let end = 1
    for (const i of [0, 1] as const) {
      const lo = i === 0 ? l : t
      const hi = i === 0 ? r : bottom
      const delta = b[i] - a[i]
      if (delta === 0) {
        if (a[i] <= lo || a[i] >= hi) return false
      } else {
        const t0 = (lo - a[i]) / delta
        const t1 = (hi - a[i]) / delta
        start = Math.max(start, Math.min(t0, t1))
        end = Math.min(end, Math.max(t0, t1))
      }
    }
    return start + 0.00001 < end
  })
}

const length = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1])

function across(a: Point, b: Point) {
  if (clear(a, b)) return []
  // Visibility graph around the Automobile and Dining Area footprints.
  const points = [a, b, ...corners]
  const distances = points.map(() => Infinity)
  const prev: number[] = []
  const visited = new Set<number>()
  distances[0] = 0
  while (true) {
    let closest = -1
    for (let i = 0; i < points.length; i++) {
      if (!visited.has(i) && (closest < 0 || distances[i] < distances[closest])) closest = i
    }
    if (closest === 1 || closest === -1) break
    visited.add(closest)
    points.forEach((p, i) => {
      if (visited.has(i) || !clear(p, points[closest])) return
      const next = distances[closest] + length(points[closest], p)
      if (next < distances[i]) {
        distances[i] = next
        prev[i] = closest
      }
    })
  }
  const path = []
  for (let i = prev[1]; i; i = prev[i]) path.unshift(points[i])
  return path
}

export function walkingRoute(from: MappedPlace, to: MappedPlace): Point[] {
  const start = approach(from)
  const finish = [...approach(to)].reverse()
  if (from.id === 'main' && ['toe', 'columbus', 'wheel'].includes(to.id)) return [start[0], ...finish.slice(1)]
  if (to.id === 'main' && ['toe', 'columbus', 'wheel'].includes(from.id)) return [...start.slice(0, -1), finish[1]]
  return [...start, ...across(start[start.length - 1], finish[0]), ...finish]
}

export function metres(points: Point[]) {
  const distance = points.reduce((sum, p, i) => sum + (i ? length(points[i - 1], p) : 0), 0)
  return Math.round(distance * 0.16)
}