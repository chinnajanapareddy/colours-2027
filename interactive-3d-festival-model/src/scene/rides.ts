import * as T from 'three'
import type { Ground } from './ground'
import { bulb, gold, Kit, pi, TAU, type XYZ } from './kit'

const colors = [0xff2763, 0xfc9f2f, 0x2ed8fa, 0xec49fa, 0xffdf38]
const gondolas = 16
const radius = 55
const wheelYaw = -.42
const wheelHeight = 73

function ferrisWheel(k: Kit, g: Ground) {
  const wheel = new Kit(k.lights)
  const cabins = new Kit(k.lights)
  const point = (a: number, r: number, z = 0): XYZ => [Math.cos(a) * r, Math.sin(a) * r, z]
  g.shadow(527, 1894, 60, 43, .95)
  g.light(527, 1894, 84, '#e800cb', .62)
  k.at(527, 0, 1894, 0, () => {
    k.box(0, 2, 0, 88, 4, 48, 0x93235a)
    k.box(0, 4, 0, 88, 1.3, 48, gold, 1)
    k.box(0, 5, 0, 86, 1.6, 46, 0xda4488)
    k.at(0, 0, 0, wheelYaw, () => {
      for (const side of [-1, 1]) {
        const z = 10 * side
        for (const dx of [-1, 1]) {
          k.rod([dx * 23, 5, z], [0, wheelHeight, z], 5.7, 0x9b459e)
          k.rod([dx * 23, 5, z + side * 2.87], [0, wheelHeight, z + side * 2.87], 1.7, bulb, 1)
          k.glow(dx * 23, 8, z, 55, 0xff6328, .75)
        }
        k.rod([-20, 17, z], [20, 17, z], 3.3, 0xf53ba1)
        k.rod([-17, 27, z], [17, 27, z], 2.6, 0xff5096)
      }
      k.rod([0, wheelHeight, -17], [0, wheelHeight, 17], 8, gold, 1)
    })
  })

  const n = gondolas * 3
  for (let i = 0; i < n; i++) {
    const a = i * TAU / n, b = a + TAU / n
    for (const side of [-1, 1]) {
      const z = side * 5.5
      wheel.rod(point(a, radius, z), point(b, radius, z), 2.3, 0xffb032, 1)
      wheel.rod(point(a, radius - 5, z), point(b, radius - 5, z), 1.16, 0xff48db, 1)
      wheel.rod(point(a, 24, z), point(b, 24, z), 1, 0xa65bff, 1)
      wheel.rod(point(a, radius - 4.8, z), point(b, radius, z), .7, 0xfe7fb3, .9)
      if (i % 3 === 0) {
        wheel.rod([0, 0, z], point(a, radius - 1, z), 1.3, i % 2 ? 0xf678ff : bulb, 1)
        wheel.rod(point(a + TAU / gondolas, 24, z), point(a, radius, z), .72, 0xff892c, 1)
        wheel.rod(point(a - TAU / gondolas, 24, z), point(a, radius, z), .72, 0xff8a36, 1)
        for (let j = 10; j < 53; j += 6.5) {
          wheel.part('rock', ...point(a, j, z + side * .4), 1.68, 1.68, 1.68, 0xffface, 1)
        }
      }
      wheel.orb(...point(a, radius, z + side), 2.38, 0xfff6a8, 1)
      wheel.glow(...point(a, radius, z + side), 23, i % 3 === 0 ? 0xff40c1 : 0xff952c, .54)
    }
    if (i % 3 === 0) {
      wheel.rod(point(a, radius, -6), point(a, radius, 6), 1.8, 0xf28c49, 1)
      const c = colors[(i / 3) % colors.length]
      cabins.at(...point(a, radius), 0, () => {
        cabins.box(0, -7.3, 0, 9.8, 5, 9, c, .69)
        cabins.box(0, -5.34, 0, 10, .82, 9.2, gold, 1)
        cabins.box(0, -.16, 0, 10.4, 1.32, 9.5, c, .86)
        cabins.part('canopy', 0, .27, 0, 10.5, 3.14, 9.6, c, .5)
        for (const dx of [-4,4]) for (const z of [-3.7,3.7]) cabins.box(dx, -2.8, z, .61, 6.7, .68, bulb, .86)
        cabins.glow(0, -3.24, 4, 19, 0xffae19, .82)
      })
    }
  }
  for (const sign of [-1, 1]) {
    wheel.part('drum', 0, 0, 15 * sign, 19, 3, 19, 0xe02da2, .88, 0, pi/2)
    wheel.part('drum', 0, 0, 17 * sign, 15, 2, 15, bulb, 1, 0, pi/2)
    for (let j = 0; j < 8; j++) {
      wheel.rod([0, 0, 18.3 * sign], point(j * TAU / 8, 7, 18.3 * sign), 2.7, 0xff4882, .96)
    }
    wheel.orb(0, 0, 19 * sign, 6, bulb, 1)
    wheel.glow(0, 0, 20 * sign, 88, 0xffad25, .83)
  }
  const rotator = wheel.build(), cars = cabins.build()
  const mount = new T.Group()
  mount.position.set(527, wheelHeight, 1894)
  mount.rotation.y = wheelYaw
  mount.add(rotator, cars)
  k.group.add(mount)

  // Translate each cabin with its axle instead of rotating the passengers upside down.
  const instances = (cars.children as T.InstancedMesh[]).map(mesh => {
    const original = mesh.instanceMatrix.array.slice()
    const indices = Array.from({ length: mesh.count }, (_, j) => {
      const angle = Math.atan2(original[j * 16 + 13] + 3.5, original[j * 16 + 12])
      return (Math.round(angle * gondolas / TAU) + gondolas) % gondolas
    })
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    return { mesh, original, indices }
  })
  const xs = new Float32Array(gondolas), ys = new Float32Array(gondolas)
  return (time: number) => {
    const rotation = time * .117
    rotator.rotation.z = rotation
    for (let i = 0; i < gondolas; i++) {
      const a = i * TAU / gondolas
      xs[i] = radius * (Math.cos(a + rotation) - Math.cos(a))
      ys[i] = radius * (Math.sin(a + rotation) - Math.sin(a))
    }
    for (const { mesh, original, indices } of instances) {
      const array = mesh.instanceMatrix.array
      for (let i = 0; i < mesh.count; i++) {
        const j = i * 16 + 12
        array[j] = original[j] + xs[indices[i]]
        array[j + 1] = original[j + 1] + ys[indices[i]]
      }
      mesh.instanceMatrix.needsUpdate = true
    }
  }
}

function columbus(k: Kit, g: Ground) {
  g.light(757, 2056, 76, '#ffa12e', .7)
  g.shadow(757, 2056, 61, 29)
  k.at(757, 0, 2056, 0, () => {
    k.box(0, 1.5, 0, 88, 3, 48, 0xbc2655)
    k.box(0, 3.2, 0, 87, 1.1, 48, gold, 1)
    k.box(0, 4, 0, 86, .9, 47, 0xc64f3e)
    for (const z of [-16, 16]) {
      for (const s of [-1, 1]) {
        k.rod([s * 25, 5, z], [0, 63, z], 5, 0xfe2b6e)
        k.rod([s * 21, 5, z], [0, 63, z], 1.5, bulb, 1)
        for (let i = 0; i < 10; i++) {
          k.orb(s * (25 - 2.5 * i), 5 + i * 5.8, z + Math.sign(z) * 2.4, 2, gold, 1)
        }
      }
      k.rod([-16, 25, z], [16, 25, z], 2.1, 0xff8134)
      k.orb(0, 63, z, 10, gold, .86)
      k.glow(0, 63, z, 63, 0xff952c, .88)
    }
    k.rod([0, 63, -18], [0, 63, 18], 5, 0x803897)
  })
  const boat = new Kit(k.lights)
  for (let i = -6; i <= 6; i++) {
    const x = i * 5.3, y = -46 + i * i * .33
    const d = 19 - Math.abs(i) * .95
    boat.box(x, y, 0, 5.6, 8, d, 0xe88333, .5)
    boat.box(x, y + 3, 0, 5.6, 2.5, d + 1, 0xff3349, .74)
    boat.box(x, y + 4.7, 0, 5.6, .9, d + 1, gold, 1)
    boat.orb(x, y, d / 2, 2.24, bulb, 1)
    boat.orb(x, y, -d / 2, 2.24, bulb, 1)
    boat.box(x, y + 6, 0, 3.6, 3, d - 4, 0x542155)
  }
  for (const s of [-1, 1]) {
    for (const z of [-9, 9]) boat.rod([0,0,z], [s*23,-38,z], 1.57, gold, .82)
    boat.rod([s * 31, -32, 0], [s * 31, -17, 0], 1.27, 0xffd470)
    boat.part('pennant', s * 31, -20, 0, 7, 11, 1, 0xfa2258, .87, 0, 0, s * pi / 2)
    boat.glow(s * 26, -32, 1, 31, 0xff5225, .78)
  }
  const pendulum = boat.build()
  pendulum.position.set(757, 63, 2056)
  k.group.add(pendulum)
  return (time: number) => { pendulum.rotation.z = Math.sin(time * .87) * .4 }
}

function toeToe(k: Kit, g: Ground) {
  g.shadow(753, 1917, 62, 41)
  g.light(753, 1917, 66, '#8634ff', .61)
  k.at(753, 0, 1917, 0, () => {
    k.box(0, 2, 0, 88, 4, 48, 0x7614bc)
    k.box(0, 4, 0, 88, 1.1, 48, 0x50ccff, 1)
    k.box(0, 5, 0, 87, 1, 47, 0xe34a92)
    for (const x of [-38, 38]) {
      for (const z of [-19, 19]) {
        k.box(x, 15, z, 1.5, 21, 1.5, gold, .7)
        k.orb(x, 26, z, 5.3, 0xff8fc8, 1)
        k.glow(x, 26, z, 47, 0xf434da, .81)
      }
    }
  })
  const ride = new Kit(k.lights)
  ride.drum(0, 6.5, 0, 52, 3, gold, 1)
  ride.drum(0, 8, 0, 49, 2, 0xb63bad)
  ride.drum(0, 21, 0, 6.5, 26, gold, 1)
  for (let j = 0; j < 10; j++) {
    ride.at(0, 0, 0, j * TAU / 10, () => {
      ride.drum(18, 19, 0, 1.1, 20, 0xffefd6, .86)
      ride.box(18, 13, 0, 7, 6, 9.5, colors[j % 5], .68)
      ride.box(18, 15.8, 0, 7.3, 1, 9.9, bulb, .85)
      ride.box(25, 29, 0, 2.2, 4, 16, j % 2 ? 0xff1664 : 0xffdc8a, .72)
      ride.rod([24, 32, 0], [0, 45, 0], 1.4, bulb, 1)
      ride.orb(25, 27, 0, 3, bulb, 1)
      ride.glow(25, 27, 0, 25, 0xffaa37, .87)
    })
  }
  ride.part('spire', 0, 38, 0, 52, 14, 52, 0xff498b, .36)
  ride.orb(0, 46, 0, 4, 0xffec96, 1)
  const carousel = ride.build()
  carousel.position.set(753, 0, 1917)
  k.group.add(carousel)
  return (time: number) => { carousel.rotation.y = time * .32 }
}

export function rides(k: Kit, g: Ground) {
  const updates = [ferrisWheel(k, g), columbus(k, g), toeToe(k, g)]
  return (time: number) => updates.forEach(fn => fn(time))
}