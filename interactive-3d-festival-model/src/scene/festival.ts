import { boundary, fence, gates, stallSites, type Point } from '../venue'
import { Kit, bulb, gold, iron, pi, randomSource, TAU, type Paint, type XYZ } from './kit'
import type { Ground } from './ground'

const silks = [0xff2666, 0xffbb28, 0xbb46fc, 0xff8334, 0xff5486]

export function garland(k: Kit, a: XYZ, b: XYZ, fall: number, count: number, flags = false, tint = 0xffb034) {
  let last = a
  const yaw = Math.atan2(a[2] - b[2], b[0] - a[0])
  for (let i = 1; i <= count; i++) {
    const f = i / count
    const p: XYZ = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f - 4 * fall * f * (1 - f), a[2] + (b[2] - a[2]) * f]
    k.rod(last, p, .45, 0xffba68, .65, true)
    const [x, y, z] = p
    if (flags && i % 2 === 1) {
      k.part('pennant', x, y, z, 5.5, 8, 1, silks[i % silks.length], .68, yaw)
    } else {
      k.part('rock', x, y - .72, z, 2.25, 2.7, 2.25, 0xfff7b2, 1)
      k.glow(x, y - 1, z, 16, tint, .67)
    }
    last = p
  }
}

function run(k: Kit, start: Point, end: Point, y: number, h: number, d: number, color: Paint, bright = 0) {
  const [x, z] = start, [u, v] = end
  k.box((x + u) / 2, y, (z + v) / 2, Math.hypot(x - u, z - v) + .4, h, d, color, bright, Math.atan2(z - v, u - x))
}

function sample(lines: Point[], step: number, offset: number, cb: (x: number, z: number, angle: number, i: number) => void) {
  let distance = 0, index = 0
  for (let i = 1; i < lines.length; i++) {
    const [x, z] = lines[i - 1], [u, v] = lines[i]
    const len = Math.hypot(u - x, v - z)
    const dx = (u - x) / len, dz = (v - z) / len
    while (distance < len) {
      cb(x + dx * distance + dz * offset, z + dz * distance - dx * offset, Math.atan2(-dz, dx), index++)
      distance += step
    }
    distance -= len
  }
}

function groundsEdge(k: Kit, g: Ground) {
  for (let j = 0; j < boundary.length; j++) {
    const a = boundary[j], b = boundary[(j + 1) % boundary.length]
    run(k, a, b, -13, 25, 3, [0x2d2148, 0x856947])
    run(k, a, b, -5, 2.1, 4, [0x9451ff, 0xd3b068], .94)
    run(k, a, b, -1, 2.3, 5, [0x88609f, 0x96785a])
  }
  for (const line of fence) {
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i]
      run(k, a, b, 2.3, 4.8, 4.8, [0x694977, 0xb3936a])
      run(k, a, b, 4.9, .65, 5.4, gold, .94)
      run(k, a, b, 7, .54, 1.3, iron)
      run(k, a, b, 10, .85, 1.7, 0xffb645, .94)
    }
    sample(line, 13, 0, (x, z, yaw, i) => {
      k.box(x, 6.3, z, 1.65, 10.9, 1.65, iron, 0, yaw)
      k.part('rock', x, 11.7, z, 2.5, 2.65, 2.5, bulb, 1)
      k.glow(x, 11.9, z, 23, 0xffa022, .71)
      if (i % 4 === 0) {
        k.box(x, 10.3, z, 3.5, 14, 3.5, 0x55285a, 0, yaw)
        k.box(x, 17.5, z, 3.9, 5, 3.9, bulb, 1, yaw)
        k.part('spire', x, 22, z, 7.3, 4.2, 7.3, iron)
        k.glow(x, 17.5, z, 57, 0xff9b1d, .67)
        g.light(x, z, 36, '#fe9617', .71)
      }
    })
  }
}

function arch(k: Kit, g: Ground) {
  for (const { site, id } of gates) {
    const { x, z, width, height, yaw } = site
    const main = id === 'main'
    const w = width - 7, h = height - 2
    g.light(x, z, 73, '#ff8925', .62)
    k.at(x, 0, z, yaw, () => {
      for (let s = -1; s <= 1; s += 2) {
        const a = s * w / 2
        k.box(a, h * .45, 0, 8, h * .9, 9, 0x652794)
        k.box(a, 3, 0, 10, 7, 11, 0x96267b)
        for (const y of [4, 7, h * .66, h * .7, h * .88]) k.box(a, y, 0, 10, 1.1, 11, gold, .95)
        for (const side of [-1, 1]) {
          k.box(a + side * 3, h * .42, 0, .9, h * .53, 10, bulb, .9)
          k.glow(a, h * .67, side * 6, 28, 0xff9a19, .77)
        }
        k.part('spire', a, h * .98, 0, 13, 11, 13, 0xff9f31, .45)
        k.orb(a, h + 6, 0, 3.2, bulb, 1)
        k.glow(a, h + 6, 0, 43, 0xffac28, .88)
        k.box(a, h + 11, 0, .5, 12, .5, gold)
        k.part('pennant', a, h + 14, 0, 6, 11, 1, 0xff3170, .66, 0, 0, s * pi / 2)
      }
      if (id === 'north') {
        garland(k, [-w / 2, h, 0], [w / 2, h, 0], 5, 16, true)
        return
      }
      k.box(0, h * .84, 0, w, h * .3, 6, 0x7f188c)
      for (const y of [.69, .975]) k.box(0, y * h, 0, w - 4, 1.25, 7, gold, 1)
      for (let i = -5; i <= 5; i++) {
        const x = i * w * .071
        k.box(x, h + 1.4, 0, .98, 2.7 + (5 - Math.abs(i)) * 1.4, 3, 0xffb337, .75)
        k.orb(x, h + 3 + (5 - Math.abs(i)) * 1.1, 0, 1.8, bulb, 1)
      }
      if (main) {
        for (const s of [-1, 1]) {
          for (const i of [1, 2, 3]) {
            const x = s * 26, z = -i * 62
            k.box(x, 16, z, 2, 32, 2, 0x914963)
            k.orb(x, 32, z, 4, gold, 1)
            garland(k, [x, 31, z], [x, 31, z + 62], 6, 8)
          }
        }
      }
    })
  }
}

function lamps(k: Kit, g: Ground) {
  function mast(x: number, z: number, y: number, flag: boolean) {
    k.drum(x, 1.3, z, 6.8, 2.6, iron)
    k.part('post', x, y / 2, z, 1.16, y, 1.16, 0x956040)
    k.part('post', x, y - 1, z, 2.77, 4, 2.77, gold, 1)
    k.orb(x, y + 1, z, 3.26, bulb, 1)
    k.glow(x, y, z, 47, 0xff9e19, .77)
    if (flag) {
      k.part('post', x, y + 5.5, z, .7, 9, .7, gold)
      k.part('pennant', x, y + 7, z, 7.7, 12, 1, 0xff3375, .59, .3, 0, pi / 2)
    }
    g.light(x, z, 49, '#ffa523', .57)
    g.light(x, z, 18, '#ffe887', .4)
    g.shadow(x, z, 6.8, 6.8)
  }

  const h = 34
  for (const x of [369, 720]) {
    for (let i = 0; i <= 12; i++) {
      const z = 789 + i * 78
      mast(x, z, h, i % 3 === 0)
      if (i) garland(k, [x, h, z - 78], [x, h, z], 8.6, 12, i % 2 === 0)
    }
  }
  for (const x of [273, 812]) {
    for (let i = 0; i <= 14; i++) {
      const z = 751 + i * 73
      if (x === 273 && [5, 6, 13, 14].includes(i)) continue
      mast(x, z, 28, true)
      if (i && !(i === 7 && x === 273)) garland(k, [x, 28, z - 73], [x, 28, z], 6.5, 11)
    }
  }
  for (const [a, b] of [[345, 597], [693, 753]]) {
    const n = Math.round((b - a) / 64), step = (b - a) / n
    for (let i = 0; i <= n; i++) {
      const x = a + step * i
      mast(x, 1732, h, false)
      if (i) garland(k, [x - step, h, 1732], [x, h, 1732], 8, 10, true)
    }
  }
  // Fine strings over the lawn, leaving the open floor unobstructed.
  for (const [z, x] of [[1003, 369], [1405, 720], [1619, 369]]) {
    const u = 1089 - x
    for (const i of [x, u]) mast(i, z, 55, false)
    garland(k, [x, 55, z], [u, 55, z], 24, 40, false)
  }
  for (const x of [407, 683]) {
    for (const z of [910, 1232, 1460, 1650]) {
      k.at(x, 0, z, x < 500 ? pi / 2 : -pi / 2, () => {
        k.box(0, 4.8, -2.6, 16, 4.8, 1.2, 0xba6247)
        k.box(0, 3.2, 0, 16.4, 1.4, 5.3, 0xf6a651)
        for (const s of [-1, 1]) k.box(6.4 * s, 1.5, 0, 1.4, 3, 4.3, iron)
      })
      g.shadow(x, z, 9, 12)
    }
  }
}

function landscaping(k: Kit, g: Ground) {
  const rand = randomSource(993)
  const greens: Paint[] = [
    [0x37794f, 0x8bb754], [0x276359, 0x4e9344], [0x55642c, 0xa1be40], [0x24496a, 0x39764a],
    [0x225446, 0x3e9945], [0x4d386c, 0x969051], [0x697632, 0xb6b941],
  ]
  const dark: Paint[] = [[0x151335, 0x2a6047], [0x1e1c39, 0x497b50], [0x141f28, 0x2f7654], [0x251944, 0x4b7441]]
  function tree(x: number, z: number, size: number, far: boolean) {
    const colors = far ? dark : greens
    const col = colors[Math.floor(rand() * colors.length)]
    const base = far ? -23 : 0
    const w = size * (.53 + rand() * .36)
    if (!far) {
      g.shadow(x, z, w * .84, w * .91, .85)
      k.part('post', x, base + size * .3, z, size * .088, size * .64, size * .088, 0x5d3947)
    }
    for (let i = 0; i < 5; i++) {
      const dx = i === 0 ? 0 : w * (.14 + .16 * rand()) * Math.sin(i * 1.55)
      const dz = i === 0 ? 0 : w * (.14 + .16 * rand()) * Math.cos(i * 1.55)
      const v = i === 0 ? .8 : .48 + rand() * .24
      const y = i === 0 ? .79 : .52 + .14 * rand()
      k.part(i === 0 && !far ? 'orb' : 'rock', x + dx, base + size * y, z + dz, w * v, size * v * .78, w * v, col, 0, rand() * pi, rand() * .3)
    }
  }
  function palm(x: number, z: number, h: number) {
    const dx = (rand() - .5) * 9
    k.rod([x, 0, z], [x + dx, h, z], 2.34, 0xaf765b)
    g.shadow(x, z, 12, 14)
    g.light(x, z, 24, '#f6a32d', .65)
    for (let i = 0; i < 11; i++) {
      const r = (rand() * 6 + 14) * (i % 2 ? 1 : .83)
      const col: Paint = i % 2 ? [0x37924c, 0x6db33d] : [0x73a143, 0x9ecb46]
      k.part('palm', x + dx, h, z, r, r, r, col, 0, i * TAU / 11, 0, i % 2 ? .03 : .59)
    }
    for (let y = 4; y < h - 2; y += 4.1) {
      k.part('rock', x + dx * y / h, y, z, 2.7, 1.1, 2.7, 0xffbd44, 1)
    }
    k.glow(x + dx, h - 6, z, 33, 0xffa020, .42)
  }
  function bushes(x: number, z: number, radius: number) {
    g.shadow(x, z, radius * 1.55, radius * 1.45, .82)
    k.drum(x, .81, z, radius * 2.1, 1.6, 0xcb876e)
    for (let i = 0; i < 9; i++) {
      const a = i * TAU / 9
      const u = x + Math.sin(a) * radius * .77, v = z + Math.cos(a) * radius * .77
      k.part('rock', u, 3, v, 6.3, 4 + rand() * 5, 6, greens[i % 3])
      k.part('rock', u + 1, 5.3, v, 2.5, 2.5, 2.5, silks[Math.floor(rand()*5)], .55)
    }
  }

  for (const points of fence) {
    for (const lane of [0, 1, 2]) {
      sample(points, lane === 0 ? 19 : 24, 13 + 20 * lane, (x, z, yaw, i) => {
        const size = lane === 0 ? 24 + 19 * rand() : 32 + rand() * 28
        tree(x + 11 * rand() - 4, z + 11 * rand() - 4, size, true)
        if (lane === 0 && i % 2 === 1) {
          const color = [0x731dff, 0xff329f, 0x514fff, 0xf4891f][i % 5 % 4]
          k.glow(x, 12, z, 114, color, .52)
        } else if (lane === 2 && i % 4 === 0) {
          k.glow(x, 22, z, 50, 0xff871f, .57)
          k.orb(x, 22, z, 1.5, gold, 1)
        }
        if (lane === 1 && i % 3 === 0) {
          tree(x - Math.sin(yaw) * 40, z - Math.cos(yaw) * 40, 25 + 23 * rand(), true)
        }
      })
    }
    sample(points, 24, -17, (x, z, _yaw, i) => {
      if (z > 2030 && x < 706 || x < 400 && z > 1760 || x > 780 && z > 1873 && z < 2100) return
      if (z > 680 && z < 1780 && i % 4 === 0) palm(x, z, 38 + rand() * 22)
      else tree(x, z, 16 + rand() * 21, false)
    })
  }
  for (const x of [389, 698]) {
    for (const z of [826, 973, 1081, 1204, 1365, 1515, 1610, 1700]) {
      bushes(x, z, 10)
      if ([826, 1081, 1365, 1610].includes(z)) palm(x, z, 41 + rand() * 6)
      else tree(x, z, 24 + rand() * 7, false)
    }
  }
  for (const [x, z] of [[304, 780],[342, 619],[781, 593],[437, 1910],[593, 1974],[798, 1982],[776, 2119],[688, 1987],[484, 1966]]) {
    bushes(x, z, 12)
    palm(x, z, 44 + rand() * 15)
  }
  for (const x of [288, 340, 746, 796]) tree(x, 557, 50, false)
}

function northStand(k: Kit, g: Ground) {
  const arc = (row: number, f: number): Point => [
    540 + (f - .5) * (344 - row * 7.3),
    532 + row * 14.8 + Math.pow(f * 2 - 1, 2) * (58 - row * 3.3),
  ]
  for (let i = 0; i < 9; i++) {
    const h = (9 - i) * 3
    for (let j = 0; j < 30; j++) {
      if (i > 4 && j >= 13 && j < 17) continue
      const a = arc(i, j / 30), b = arc(i, (j + 1) / 30)
      run(k, a, b, h / 2, h, 15.3, [0x362756, 0x93858b])
      run(k, a, b, h, .65, 12, [i % 2 ? 0x513681 : 0x695186, 0xa78487])
      run(k, a, b, h + .5, .7, 1.1, [i % 3 ? 0xb763ff : 0xffb34f, 0xfce2ac], .94)
      if (i < 6 && j % 5 === 0) k.glow(a[0], h + 2, a[1], 32, 0xa947ff, .32)
    }
  }
  for (const x of [306, 755]) {
    g.shadow(x, 594, 32, 32)
    g.light(x, 594, 58, '#f51ab8', .5)
    k.drum(x, 1.7, 594, 49, 3.4, 0x66437a)
    k.drum(x, 3.65, 594, 47, .9, gold, 1)
    k.drum(x, 5.4, 594, 44, 2.9, 0x955299)
    k.orb(x, 23, 594, 37, 0xec5993, .24)
    k.glow(x, 37, 594, 93, 0xff128e, .74)
    for (const y of [15, 23, 31]) k.drum(x, y, 594, y === 23 ? 38 : 34, 1.3, gold, 1)
  }
}

export function decorate(k: Kit, g: Ground) {
  groundsEdge(k, g)
  arch(k, g)
  lamps(k, g)
  northStand(k, g)
  landscaping(k, g)
  // Low netting along the southwest side of the Giant Wheel.
  for (const z of [1861, 1917]) {
    for (const x of [371, 403, 435, 467]) k.box(x, 9, z, 1.6, 18, 1.6, iron)
    for (let i = 0; i < 25; i++) k.box(371 + 4 * i, 8.3, z, .41, 16, .41, 0x9797bd)
    for (let i = 0; i < 5; i++) k.box(419, 4 * i + .5, z, 96, .4, .4, 0xb79fca)
    k.box(419, 17, z, 96, .83, 1.4, gold, .76)
  }
}

export function visitors(k: Kit, ground: Ground) {
  const rng = randomSource(428)
  const clothes = [0xfa5072,0xff733c,0xecab3b,0xee6cfd,0xfec7c2,0x8c78f4,0x32cbd3,0x4276df,0xffecd3,0xffde5f,0xb2335b]
  function person(x: number, z: number, yaw: number) {
    const dress = rng() < .38, hat = rng() < .22
    const shirt = clothes[Math.floor(rng() * clothes.length)]
    const skin = rng() < .55 ? 0xe59560 : 0xa96041
    const hair = hat ? 0xffc657 : 0x371932
    ground.shadow(x, z, 4.3, 3.3, .65)
    k.at(x, 0, z, yaw, () => {
      for (const d of [-1, 1]) {
        k.box(d * .92, 2.5, .41 * d, 1.14, 5, 1.42, 0x341e4b)
        k.box(d * 2, 6.4, -.38 * d, .98, 3.76, 1.2, shirt, .3)
      }
      k.part('post', 0, 6.4, 0, 3.8, 4.8, 3.2, shirt, .38)
      if (dress) k.part('spire', 0, 6.2, 0, 5.5, 8.5, 5.1, shirt, .31)
      k.part('rock', 0, 10.1, .26, 3.15, 3.7, 3.3, skin, .4)
      k.part('rock', 0, 11, -.21, 3.46, 2.67, 3.45, hair, .18)
    }, .74 + rng() * .32)
  }
  for (const { site, number } of stallSites) {
    const yaw = site.yaw
    for (let i = 0; i < Math.floor(rng() * 3.5); i++) {
      const dist = 19 + rng() * 14 + (number >= 63 && number <= 65 ? 25 : 0)
      const side = rng() * 16 - 8
      person(site.x + Math.sin(yaw) * dist + Math.cos(yaw) * side, site.z + Math.cos(yaw) * dist - Math.sin(yaw) * side, yaw + pi + rng() - .5)
    }
  }
  for (let i = 0; i < 81; i++) {
    const x = 406 + 273 * rng(), z = 866 + rng() * 859
    if (x > 477 && x < 650 && (Math.abs(z - 1136) < 67 || Math.abs(z - 1520) < 67)) continue
    const n = 1 + rng() * 2
    for (let j = 0; j < n; j++) {
      const t = TAU * j / n
      person(x + Math.sin(t) * 5, z + Math.cos(t) * 5, t + pi)
    }
  }
  for (let i = 0; i < 78; i++) person(460 + 179 * rng(), 820 + 75 * rng(), pi + rng() * .51)
  for (let i = 0; i < 39; i++) person(624 + 42 * rng(), 1775 + 288 * rng(), pi * Math.floor(rng() * 2))
  for (const [x,z] of [[599,1890],[696,1936],[704,2050],[314,1735],[306,1137],[771,660],[474,1522],[588,1476],[577,1187]]) {
    for (let i = 0; i < 8; i++) person(x + rng() * 27 - 14, z + rng() * 37 - 18, TAU * rng())
  }
}