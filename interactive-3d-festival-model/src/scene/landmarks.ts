import * as T from 'three'
import { gates } from '../venue'
import { Kit, bulb, canvas, gold, iron, pi, TAU, type Paint } from './kit'
import { garland } from './festival'
import type { Ground } from './ground'
import coloursLogo from '../../public/colours.png'

function screen(k: Kit, canvas: HTMLCanvasElement, x: number, y: number, z: number, width: number, height: number, yaw: number) {
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const material = new T.MeshBasicMaterial({ map })
  const panel = new T.Mesh(new T.PlaneGeometry(width, height), material)
  panel.position.set(x, y, z)
  panel.rotation.y = yaw
  k.group.add(panel)
  return map
}

function signage(k: Kit) {
  const led = canvas(768, 390)
  const gradient = led.createLinearGradient(0, 0, 0, 400)
  gradient.addColorStop(0, '#9007ff')
  gradient.addColorStop(.37, '#3b0399')
  gradient.addColorStop(.62, '#4300a4')
  gradient.addColorStop(1, '#ff169f')
  led.fillStyle = gradient
  led.fillRect(0, 0, 768, 390)
  for (let i = 0; i < 80; i++) {
    led.fillStyle = `hsla(${230 + i},100%,80%,${i % 8 === 0 ? .62 : .15})`
    led.save()
    led.translate(384, 195)
    led.rotate(i * TAU / 80)
    led.fillRect(-.5, 106 + (i*47) % 92, i % 6 + 1.3, 376)
    led.restore()
  }
  led.strokeStyle = '#fcabff'
  led.lineWidth = 5
  led.strokeRect(7, 7, 754, 376)
  led.fillStyle = '#fff'
  led.font = 'bold 33px sans-serif'
  led.textAlign = 'center'
  led.fillText('A D I T Y A   U N I V E R S I T Y', 384, 327)
  const mainScreen = screen(k, led.canvas, 550.5, 48, 747, 104, 53, 0)

  const entry = canvas(576, 124)
  entry.fillStyle = '#580f96'
  entry.fillRect(0, 0, 576, 124)
  entry.fillStyle = '#ffedaf'
  entry.textAlign = 'center'
  entry.font = 'bold 86px sans-serif'
  entry.fillText('ENTRANCE', 288, 94)
  const mainEntry = canvas(576, 151)
  mainEntry.fillStyle = '#520888'
  mainEntry.fillRect(0, 0, 576, 151)
  const maps: T.Texture[] = []
  for (const { id, site } of gates) {
    if (id === 'north') continue
    const { x, z, height, width, yaw } = site
    for (const dir of [0, pi]) {
      const a = yaw + dir
      const map = screen(k, id === 'main' ? mainEntry.canvas : entry.canvas,
        x + Math.sin(a) * 3.2, (height - 2) * .84, z + Math.cos(a) * 3.2, width - 16, (height - 2) * .23, a)
      if (id === 'main') maps.push(map)
    }
  }

  const image = new Image()
  image.onload = () => {
    led.drawImage(image, 35, 65, 698, 201)
    mainScreen.needsUpdate = true
    mainEntry.drawImage(image, 18, 0, 536, 151)
    maps.forEach(t => { t.needsUpdate = true })
  }
  image.src = coloursLogo
}

function stage(k: Kit, g: Ground) {
  g.shadow(550, 774, 139, 66, .89)
  g.light(550, 808, 205, '#a914ff', .61, 141)
  k.at(550.5, 0, 768, 0, () => {
    k.box(0, 5.5, 0, 193, 11, 76, 0x331042)
    k.box(0, 11, 0, 193, .8, 76, 0xff46e3, 1)
    k.box(0, 11.5, 0, 191, 1, 74, 0x662082)
    k.box(0, 3, 0, 194, 1, 77, 0x9327ff, 1)
    for (let i = 0; i < 6; i++) {
      k.box(0, 10.4 - i * 1.8, 39 + 2 * i, 63 + i * 2, 2, 2.8, 0x6e2c70)
      k.box(0, 11 - i * 1.8, 40.4 + 2 * i, 63 + i * 2, .75, .86, i % 2 ? gold : 0xff5ad1, 1)
    }
    k.box(0, 46, -25, 110, 69, 6, 0x33174d)
    k.box(0, 47, -24, 107, 57, 5, 0xff47ca, .91)
    for (const s of [-1, 1]) {
      for (const u of [53, 89]) {
        const x = s * u
        for (const dx of [-1, 1]) {
          for (const z of [-31, -18]) {
            k.box(x + dx * 2.6, 47, z, 1.7, 72, 1.7, 0x985296)
          }
        }
        for (let j = 0; j < 9; j++) {
          const y = 12 + j * 7.6
          k.rod([x - 2.6, y, -17], [x + 2.6, y + 7.6, -17], 1.1, 0xffb0ff, .45)
          k.rod([x + 2.6, y, -17], [x - 2.6, y + 7.6, -17], 1.1, 0xa18eee, .55)
        }
        k.box(x, 82, -24, 12, 6, 19, 0x8e3592)
        k.box(x, 81, -24, 13, 1.5, 20, bulb, 1)
        k.orb(x, 86, -20, 6.8, 0xffb2fc, 1)
        k.glow(x, 86, -20, 66, 0xff2fe1, .97)
      }
      k.at(s * 70, 12, -13, -s * .32, () => {
        for (let i = -2; i <= 2; i++) {
          const x = i * 5.5, h = 61 - i * s * 5
          k.box(x, h / 2, 0, 4.7, h, 4, 0x4f1b94)
          k.box(x, h / 2, 2.5, 3.8, h - 1, 1.2, [0x652aff,0xfb18ed,0xff68b4,0xfe10bc,0x743dff][i+2], 1)
          k.box(x, h, 2.5, 4.6, 2.7, 1.2, 0xffd8ff, 1)
          for (let j = 0; j < 9; j++) k.box(x, 3 + j * 5.4, 3.13, 4.8, .8, .3, 0x6c0078)
        }
        k.glow(0, 27, 6, 97, 0xe614ff, .8)
      })
      for (const z of [-1, 25]) {
        for (let i = 0; i < 3; i++) {
          const x = 84 * s, y = 18 + i * 12
          k.box(x, y, z, 16, 11.5, 12, 0x17142e)
          k.part('drum', x, y, z + 6, 10, 1, 10, 0x685176, .25, 0, pi/2)
          k.part('drum', x, y, z + 6.5, 7.8, 1, 7.8, 0x1c1536, .3, 0, pi/2)
          k.orb(x, y, z + 7, 3, iron)
        }
      }
      for (let i = 0; i < 4; i++) {
        k.box(s * (34 + 11 * i), 14.1, 31, 8.3, 4.2, 7, 0x1f1834)
        k.glow(s * (34 + 11 * i), 15, 38, 55, 0xf024fa, .76)
      }
      for (let j = 0; j < 2; j++) {
        const y = 81 + j * 4
        k.rod([0, y + 12, -23], [s * 90, y, -23], 1.65, j ? 0xda74fe : 0xffc559, .85)
        for (let i = 0; i < 12; i++) {
          const x = s * 7.4 * i, h = y + 12 - i
          k.rod([x, h, -23], [x + s * 7.4, h + (j ? -5 : 3), -23], 1.1, 0xbe68cd)
        }
      }
      for (let i = 1; i <= 8; i++) {
        k.orb(s * i * 10, 89 - i * 1.35, -19, 3.9, 0xffeab5, 1)
        k.glow(s * i * 10, 89 - i * 1.35, -18, 25, i % 2 ? 0xff8d19 : 0xff5ef4, .91)
      }
      for (const [x, h, dx, dy, dz, color] of [
        [85, 73, 134, 161, 17, 0xa342ff], [52, 80, 94, 199, -34, 0xff32b1],
        [36, 80, -34, 180, -82, 0x7457ff], [84, 42, -56, 73, 138, 0xff60e1],
        [63, 20, -95, 106, 152, 0x814cff], [86, 34, 28, 124, 45, 0xffb440],
      ]) {
        k.beam(s * x, h, -4, s * dx, dy, dz, 38, color)
        k.orb(s*x, h, -4, 4, 0xffe6fc, 1)
        k.glow(s*x, h, -4, 83, color, .74)
      }
    }
    k.box(0, 19, 6, 42, 14, 11, 0x32114d)
    for (let i = -9; i <= 9; i++) {
      k.box(2 * i, 20, 12, 1.2, 4 + Math.sin(i * 4) * 3, 1, i % 2 ? 0xee81ff : gold, 1)
    }
    k.orb(0, 29, 2, 4, 0xff8356)
    k.glow(0, 31, 4, 159, 0xce19ff, .55)
  })
  signage(k)
}

function car(k: Kit, color: number, roof: number) {
  k.box(0, 3.7, 0, 29, 3.6, 12.6, color, .36)
  k.box(.3, 6, 0, 27, 2.7, 13.3, color, .43)
  k.box(0, 2.6, 0, 30, 1.35, 13.6, 0x30243f)
  k.box(.7, 8, 0, 15, 2.8, 11.5, 0x2b344a)
  k.box(1, 9.9, 0, 10.1, 1.58, 11.46, roof, .4)
  for (const s of [-1, 1]) {
    k.part('box', s * 6.4 + 1, 8.86, 0, 4.6, 1, 11.18, 0x505977, .16, 0, 0, -.62 * s)
    k.box(1, 8.4, 6 * s, .86, 2.9, .86, color)
    k.box(-5, 7.7, 7 * s, 1.8, .86, 2.5, color)
    for (const x of [-9, 9]) {
      k.part('drum', x, 3.2, 6.3 * s, 6.45, 2.1, 6.45, 0x181328, 0, 0, pi/2)
      k.part('drum', x, 3.2, 7.41 * s, 3.68, .45, 3.68, 0xb0a9bd, .27, 0, pi/2)
      k.part('drum', x, 3.2, 7.7 * s, 1.85, .28, 1.85, iron, 0, 0, pi/2)
    }
    k.box(-14.25, 5.3, s * 4.7, 1.1, 1.8, 3.2, 0xf5fdff, 1)
    k.box(14.25, 5.3, s * 4.7, 1.1, 1.8, 3.2, 0xff2031, 1)
    k.glow(-15, 5.3, s * 4.7, 19, 0x98ceff, .95)
  }
  k.box(-14.25, 4.8, 0, 1, 2.2, 6.4, 0x130e1e)
}

function counter(k: Kit, color: Paint) {
  k.box(0, 4, 0, 15, 8, 50, color)
  k.box(0, 8, 0, 16, 1, 52, 0xffdb99, .7)
  for (const z of [-23, 0, 23]) k.box(0, 13, z, 1.26, 21, 1.26, iron)
  for (const z of [-12.5, 12.5]) k.part('canopy', 0, 22, z, 16, 7, 25, color)
  k.box(0, 21, 0, 16, 2, 50, gold, 1)
  for (let i = -4; i <= 4; i++) {
    k.box(-3, 9, i * 5, 6, 2.6, 3.5, 0xf76e3e)
    k.glow(-8, 17, i * 5, 25, 0xffb637, .45)
  }
}

function autoShow(k: Kit, g: Ground) {
  g.shadow(549, 1136, 65, 66, .86)
  k.at(549, 0, 1136, 0, () => {
    k.box(0, 1, 0, 74, 2, 80, 0x4d3d70)
    k.box(0, 2.46, 0, 74, .92, 80, 0x53efff, 1)
    k.box(0, 3.25, 0, 73, 1, 79, 0x352a54)
    k.drum(0, 4.3, 0, 70, 1.5, 0x9f67fc, .72)
    k.drum(0, 5, 0, 68, 1, 0x564d7f)
    for (const s of [-1, 1]) {
      k.at(11 * s, 5.3, -14 * s, -.48, () => car(k, s === 1 ? 0xff4244 : 0xffd83e, 0x332139), 1.32)
      for (const z of [-1, 1]) {
        k.box(s * 32, 14, 34 * z, 3, 22, 3, 0x8e39d8)
        k.box(s * 32, 22, 34 * z, 4, 9, 4, 0x96f9ff, 1)
        k.glow(s * 32, 24, 34 * z, 49, 0x26c5ff, .72)
      }
      k.glow(s * 28, 5, 0, 55, 0x853aff, .65)
    }
    k.at(72, 0, 0, 0, () => counter(k, 0x4679ce))
  })
}

function dining(k: Kit, g: Ground) {
  k.at(549, 0, 1520, 0, () => {
    k.box(0, .6, 0, 74, 1.2, 80, 0xb27d54)
    for (let z = -38; z <= 38; z += 4) k.box(0, 1.25, z, 74, .22, .44, 0x805049)
    for (const u of [-1, 1]) {
      for (const v of [-1, 1]) {
        const x = 19 * u, z = 21 * v
        g.shadow(549 + x, 1520 + z, 23, 22)
        k.drum(x, 13, z, 1.7, 25, iron)
        k.drum(x, 9, z, 21, 1.56, 0xffdda1, .45)
        k.drum(x, 6, z, 4, 6, 0x683543)
        for (let j = 0; j < 6; j++) {
          const a = j * TAU / 6
          const dx = Math.sin(a), dz = Math.cos(a)
          k.drum(x + dx * 13, 3, z + dz * 13, 3.4, 5.2, 0xa14d44)
          k.drum(x + dx * 13, 5.8, z + dz * 13, 6.6, 1.1, 0xf2536c, .32)
          k.drum(x + dx * 7, 10, z + dz * 7, 3.5, .5, 0xf6eece, .52)
        }
        k.glow(x, 13, z, 46, 0xffab23, .7)
        k.part('canopy', x, 20, z, 30, 12, 30, u === v ? 0xffefc8 : 0xfa5c58)
        k.box(x, 19.7, z, 30, 1.57, 30, 0xffb12a, 1)
        k.orb(x, 32, z, 2.8, bulb, 1)
      }
      k.box(u * 37, 17, 0, 1.32, 33, 1.32, iron)
      k.box(0, 17, u * 40, 1.32, 33, 1.32, iron)
    }
    garland(k, [-37, 33, 0], [37, 33, 0], 7, 12)
    garland(k, [0, 33, -40], [0, 33, 40], 7, 12)
    k.at(72, 0, 0, 0, () => counter(k, 0xfd445a))
  })
}

export function landmarks(k: Kit, g: Ground) {
  stage(k, g)
  autoShow(k, g)
  dining(k, g)
}