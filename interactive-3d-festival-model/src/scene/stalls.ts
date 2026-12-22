import { Group } from 'three'
import { stallSites, type Site } from '../venue'
import { bulb, gold, Kit, pi, randomSource, type Lighting, type Paint } from './kit'
import type { Ground } from './ground'

const roofs = [
  0xff4365, 0xffcb73, 0xfff1ce, 0xc353ee, 0xffedf5, 0xf63769,
  0xff9b35, 0xfff4db, 0x9262f5, 0xf94270, 0xfff3df, 0xffb638,
]
const foods = [0xffe177, 0xff6634, 0x9bd26a, 0xf25a78, 0xffbf5c]
const frame: Paint = [0xba4c49, 0xb34744]
const tan: Paint = [0xffbb66, 0xffde93]

export function buildStalls(k: Kit, ground: Ground) {
  function stall(s: Pick<Site, 'width' | 'depth'>, num: number) {
    const w = s.width - .5, d = Math.min(24, s.depth)
    const shade = num === 0 ? 0x60bd53 : roofs[num % roofs.length]
    const accent = [0xfff1ce, 0xffedf5, 0xfff4db, 0xfff3df].includes(shade) ? 0xcc2462 : shade
    const trim = num % 4 === 0 ? gold : 0xfff1ce
    k.box(0, .75, 0, w, 1.5, d, 0x622948)
    k.box(0, 1.49, 0, w, .6, d, 0xf89a52, .35)
    if (s.depth > 30) {
      k.box(0, 7, -36, w, 14, 50, 0xc69488)
      k.box(0, 14.5, -36, w, 1, 50, 0xd77362)
      for (const z of [-24, -49]) k.part('canopy', 0, 15, z, w, 6.8, 25, 0xffcbc6)
    }
    // Open counters on both sides of the tent, with an illuminated prep wall.
    k.box(0, 8, -.5, w - 1, 13, 1.4, tan, .94)
    for (const x of [-1, 1]) {
      for (const side of [-1, 1]) {
        k.box((w / 2 - .85) * x, 9.2, (d / 2 - 1.2) * side, .87, 15, .87, 0xffda87, .6)
      }
      k.box((w / 2 - .8) * x, 5.2, 0, .45, 8, d - 2, frame)
    }
    for (const direction of [0, pi]) {
      k.at(0, 0, 0, direction, () => {
        const side = d / 2
        k.box(0, 3.6, side - 2.95, w - 2, 4.1, 3.5, accent, .4)
        k.box(0, 5.8, side - 2.8, w - 1.4, .66, 4.2, 0xd88b51, .58)
        k.box(0, 2.1, side - 1, w - 2, .45, .3, gold, 1)
        k.box(0, 13.4, 1.2, w - 2, .85, 1.5, bulb, 1)
        k.box(0, 15.1, side - .28, w, 3, .86, accent, .48)
        for (let i = 0; i < 7; i++) {
          const x = w * (i - 3) / 7
          if (i % 2 !== 0) k.box(x, 15.1, side + .23, w / 7, 3, .36, trim, .5)
          if (i === 0 || i === 6) {
            k.part('rock', x, 12.9, side + .55, 1.7, 2, 1.7, bulb, 1)
            k.glow(x, 12.7, side + .9, 13, 0xffae2a, .95)
          }
        }
        if (num) k.part('numbers', 0, 15.4, side + .76, 10.6, 5.3, 1, 0xffffff, 1)
        k.glow(0, 10, side - 2, 27, 0xff780e, .36)
      })
    }
    k.box(0, 16.63, 0, w + .2, .7, d + 1.1, bulb, 1)
    k.part('canopy', 0, 16.9, 0, w + .15, 14.2, d + 1, shade, .06)
    k.part('rock', 0, 31.1, 0, 1.7, 1.9, 1.7, gold, 1)
    if (num % 3 === 0) {
      k.box(0, 34.5, 0, .49, 7.8, .49, 0xe5b560)
      k.part('pennant', 0, 35.8, 0, 5.3, 6.1, 1, accent, .56, .2, 0, pi / 2)
      k.glow(0, 31.2, 0, 13, 0xffb94d, .55)
    }
  }

  for (const { site: s, number } of stallSites) {
    const z = s.z - (s.depth > 30 ? 25 : 0)
    const x = s.x, ax = Math.sin(s.yaw), az = Math.cos(s.yaw)
    ground.shadow(x, z, 20, 20, .84)
    for (const side of [-1, 1]) {
      ground.light(x + side * ax * 14, z + side * az * 14, 27, '#ff920f', .79)
      ground.light(x + side * ax * 17, z + side * az * 17, 13, '#ffdd61', .44)
    }
    k.tag = number
    k.at(x, 0, z, s.yaw, () => stall(s, number))
  }
  k.tag = 0
  k.at(282, 0, 709, 0, () => stall({ width: 35, depth: 26 }, 0))
}

// Only load counters at street level. Short runs can be culled independently,
// so zooming in on a single tent does not also render 111 sets of dishes.
export function stallInteriors(lights: Lighting) {
  const group = new Group()
  const rand = randomSource(241)
  function counter(k: Kit, w: number, side: number, n: number) {
    const fabric = roofs[n % roofs.length]
    k.box(-w * .19, 9.2, 1.4, w * .46, 6.2, .44, 0x391f42)
    for (let l = 0; l < 3; l++) {
      k.box(-w * .23, 7.5 + l * 1.45, 1.7, w * (.22 + rand() * .13), .36, .18, 0xffd075, .8)
      k.box(-w * .03, 7.5 + l * 1.45, 1.7, .74, .36, .18, bulb, .8)
    }
    for (let i = 0; i < 7; i++) {
      const x = w * (i - 3) / 7
      const trim = i % 2 === 0 ? fabric : 0xffebce
      k.part('rock', x, 13.75, side, w / 6.6, 1.9, 1.35, trim, .6)
      k.box(x, 3.76, side - 1.1, w/8.5, 2.6, .32, i % 2 === 0 ? 0xfaac50 : 0x8e3d49, .45)
    }
    // Aproned vendor, cap and small hanging menu.
    k.at(.1 * w, 0, side - 5.95, 0, () => {
      const shirt = n % 2 ? 0xec517b : 0x438699
      k.box(0, 6.9, 0, 3.72, 4.2, 2.5, shirt)
      k.box(0, 6.85, 1.21, 2.9, 3.3, .55, 0xfed49f, .34)
      k.orb(0, 10, 0, 3.43, 0xc17d54, .29)
      k.part('post', 0, 11.35, 0, 3.84, 1.34, 3.73, fabric, .27)
      k.box(0, 10.93, 1.59, 3.34, .35, 1.67, fabric)
      for (const dx of [-1, 1]) {
        k.box(.72 * dx, 10.12, 1.57, .32, .39, .18, 0x362037)
        k.box(1.94 * dx, 7.72, .64, 1.02, 1.48, 2.14, shirt)
      }
    })
    for (let i = 0; i < 3; i++) {
      const x = (i - 1.53) * w * .175, z = side - 2.47
      k.box(x, 6.37, z, 2.93, .61, 2.91, 0x503044)
      k.box(x, 6.71, z, 2.84, .29, 2.81, 0xffdfae, .6)
      const color = foods[Math.floor(rand() * foods.length)]
      for (const s of [1, -1]) {
        for (const d of [-1, 1]) k.part('rock', x + s * .65, 7.16, z + d * .65, 1.5, 1.38, 1.38, color, .4)
      }
      k.part('rock', x, 7.84, z, 1.32, 1.19, 1.41, color, .58)
    }
    for (let i = 0; i < 3; i++) {
      const x = w * .29 + i * 1.23 - 1.34, z = side - 3
      const c = [0xfb4552, 0x64ca96, 0xa15583][i]
      k.part('post', x, 7.67, z, 1.08, 3.1, 1.08, c, .47)
      k.part('post', x, 7.53, z, 1.14, 1, 1.14, 0xffdfb8, .3)
      k.part('post', x, 9.44, z, .68, .78, .68, gold)
    }
  }
  for (let i = 0; i < stallSites.length; i += 7) {
    const kit = new Kit(lights)
    for (const { site: s, number } of stallSites.slice(i, i + 7)) {
      kit.tag = number
      for (const angle of [s.yaw, s.yaw + pi]) {
        if (s.depth > 30 && angle !== s.yaw) continue
        kit.at(s.x, 0, s.z - (s.depth > 30 ? 25 : 0), angle, () => counter(kit, s.width - .5, Math.min(24, s.depth) / 2, number))
      }
    }
    const run = kit.build()
    run.children.forEach(mesh => { mesh.frustumCulled = true })
    group.add(run)
  }
  return group
}