export type Point = [x: number, z: number]
export type Category = 'stalls' | 'attractions' | 'dining' | 'entrances'
export type ExploreCategory = Category | 'all'

export interface Site {
  x: number
  z: number
  width: number
  depth: number
  height: number
  yaw: number
}

export interface Place {
  id: string
  name: string
  category: Category
  location: string
  site?: Site
  number?: number
  size?: string
  description?: string
  tags?: string
}

export type MappedPlace = Place & { site: Site }
export type Stall = MappedPlace & { number: number }

export interface FestivalStallRecord {
  name: string
  vendor: string
  category: string
  description: string
  image?: string
  menuItems: { id: string; name: string; price: number }[]
  offers: { id: string; title: string; offerPrice: number; originalPrice: number }[]
}

// Plan-space coordinates: x grows to the right, z down the supplied sheet.
// Keep the drawing's proportions rather than re-spacing rows from the size key.
function site(x: number, z: number, width: number, depth: number, height: number, yaw = 0): Site {
  return { x, z, width, depth, height, yaw }
}

export const stallSites: Stall[] = []

function row(first: number, last: number, from: Point, to: Point, depth: number, yaw: number, location: string) {
  const count = last - first + 1
  const dx = (to[0] - from[0]) / count
  const dz = (to[1] - from[1]) / count
  for (let i = 0; i < count; i++) {
    const number = first + i
    const extended = number >= 63 && number <= 65
    const x = from[0] + (i + 0.5) * dx
    const z = from[1] + (i + 0.5) * dz
    stallSites.push({
      id: `stall-${number}`, name: `Stall ${number}`, category: 'stalls', number, location,
      site: site(x, z + (extended ? 25 : 0), Math.hypot(dx, dz), extended ? 74 : depth, 31, yaw),
      size: '10 x 12 ft', tags: 'food vendors',
    })
  }
}

row(1, 4, [686, 706], [759, 706], 24, 0, 'North row, east of Juke Box')
row(5, 49, [778, 718], [778, 1785], 19, -Math.PI / 2, 'East row')
row(50, 54, [769, 1797], [677, 1797], 24, Math.PI, 'South row, east of the main aisle')
row(55, 70, [614, 1798], [320, 1798], 24, Math.PI, 'South row, west of the main aisle')
row(71, 92, [312, 1697], [312, 1175], 19, Math.PI / 2, 'West row, dining side')
row(93, 108, [314, 1097], [314, 717], 19, Math.PI / 2, 'West row, stage side')
row(109, 112, [331, 705], [404, 705], 24, 0, 'North row, west of Juke Box')

// The drawing ends at 112. Directory-only numbers must never produce a map pin or a route.
export const stalls: Place[] = [
  ...stallSites,
  ...Array.from({ length: 152 - stallSites.length }, (_, i): Place => {
    const number = stallSites.length + i + 1
    return {
      id: `stall-${number}`, name: `Stall ${number}`, number, category: 'stalls',
      location: 'Not marked on the plan',
      description: 'The FETE 2027 drawing only marks stalls 1 to 112. A location and walking route are not available for this number.',
    }
  }),
]

export const landmarks: MappedPlace[] = [
  {
    id: 'stage', category: 'attractions', name: 'Juke Box', site: site(550.5, 768, 193, 76, 91),
    location: 'North end', size: '110 x 30 ft', tags: 'stage music concert jukebox',
    description: 'The main music stage faces the open festival lawn, just in front of the curved stands.',
  },
  {
    id: 'wheel', category: 'attractions', name: 'Giant Wheel', site: site(527, 1894, 88, 48, 132),
    location: 'South rides', size: '50 x 25 ft', tags: 'ferris wheel ride',
    description: 'Look for the illuminated wheel on the left of the main entrance walk, behind stalls 56 to 61.',
  },
  {
    id: 'automobile', category: 'attractions', name: 'Automobile', site: site(549, 1136, 74, 80, 25),
    location: 'Central lawn', size: '40 x 40 ft', tags: 'cars exhibit show auto mobile',
    description: 'A vehicle display in the middle of the open ground, directly across from the west entrance.',
  },
  {
    id: 'columbus', category: 'attractions', name: 'Columbus', site: site(757, 2056, 88, 48, 65),
    location: 'South rides', size: '50 x 25 ft', tags: 'swinging ship boat ride',
    description: 'The swinging ship is the first ride on the right as you enter through the main gate.',
  },
  {
    id: 'toe', category: 'attractions', name: 'Toe Toe', site: site(753, 1917, 88, 48, 46),
    location: 'South rides', tags: 'toetoe ride',
    description: 'On the east side of the main walk, between Columbus and the south row of food stalls.',
  },
  {
    id: 'dining', category: 'dining', name: 'Dining Area', site: site(549, 1520, 74, 80, 34),
    location: 'Central lawn', size: '40 x 40 ft', tags: 'food court foodcourt tables seating eat',
    description: 'Shared seating near the south row. The plan key lists a Food Court of this size but does not mark a separate location.',
  },
  {
    id: 'sugar', category: 'dining', name: 'Sugar Cane Shop', site: site(282, 711, 40, 32, 27),
    location: 'Northwest corner', tags: 'sugarcane drinks juice shop',
    description: 'A refreshment stop at the north end of the west row, beside stall 108.',
  },
  {
    id: 'main', category: 'entrances', name: 'Main Entrance', site: site(645, 2081, 63, 20, 45),
    location: 'South gate', tags: 'entry exit south gate',
    description: 'Follow the walk between the rides to enter the food festival between stalls 54 and 55.',
  },
  {
    id: 'west', category: 'entrances', name: 'West Entrance', site: site(251, 1138, 75, 20, 37, -Math.PI / 2),
    location: 'West gate', tags: 'entry exit gate',
    description: 'The side gate between stalls 92 and 93 opens onto the central lawn opposite Automobile.',
  },
  {
    id: 'southwest', category: 'entrances', name: 'Southwest Entrance', site: site(251, 1741, 85, 20, 37, -Math.PI / 2),
    location: 'Southwest gate', tags: 'entry exit gate',
    description: 'Enter by stalls 70 and 71, where the south and west rows meet.',
  },
  {
    id: 'east', category: 'entrances', name: 'East Entrance', site: site(833, 665, 58, 20, 37, Math.PI / 2),
    location: 'Northeast gate', tags: 'entry exit gate',
    description: 'The east gate opens behind stalls 1 to 4, near the Juke Box stage.',
  },
  {
    id: 'north', category: 'entrances', name: 'North Entrance', site: site(531, 511, 106, 18, 23, Math.PI),
    location: 'North opening', tags: 'entry exit gate',
    description: 'The opening at the back of the curved stands. Take the north aisle around to the stage.',
  },
]

export const allPlaces = [...landmarks, ...stalls]
export const mappedPlaces = [...landmarks, ...stallSites]
export const gates = landmarks.filter(p => p.category === 'entrances')
export const mainGate = gates[0]
export const getPlace = (id: string) => mappedPlaces.find(p => p.id === id)!
export const categoryNames: Record<Category, string> = {
  stalls: 'Food stalls', attractions: 'Attractions', dining: 'Dining', entrances: 'Entrances',
}

function curve(cx: number, cz: number, radius: number, start: number, end: number): Point[] {
  return Array.from({ length: 11 }, (_, i) => {
    const a = start + i / 10 * (end - start)
    return [cx + Math.cos(a) * radius, cz + Math.sin(a) * radius]
  })
}

const pi = Math.PI
export const boundary: Point[] = [
  [234, 1812], [234, 565], ...curve(300, 568, 66, pi, 1.5 * pi).slice(1),
  [769, 502], ...curve(770, 580, 78, 1.5 * pi, 2 * pi).slice(1),
  [848, 2140], [846, 2154], [838, 2163], [824, 2174], [809, 2182], [794, 2186], [781, 2186],
  [320, 1912], [316, 1895], [309, 1876], [298, 1858], [284, 1842], [269, 1829], [253, 1819],
]

// Fence sections stop at the gate openings. The south fence follows the sloping site edge.
export const fence: Point[][] = [
  [[234, 1101], ...boundary.slice(1, 12), [478, 502]],
  [[584, 502], ...boundary.slice(12, 23), [848, 636]],
  [[848, 694], ...boundary.slice(23, 30), [677, 2124]],
  [[614, 2087], ...boundary.slice(30), boundary[0], [234, 1784]],
  [[234, 1698], [234, 1176]],
]