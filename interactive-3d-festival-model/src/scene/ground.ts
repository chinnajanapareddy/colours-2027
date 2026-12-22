import * as T from 'three'
import { boundary, type Point } from '../venue'
import { canvas, pi, randomSource, TAU, type Lighting } from './kit'

type Ctx = CanvasRenderingContext2D

function path(c: Ctx, pts: Point[], width: number, color: string) {
  c.beginPath()
  pts.forEach(([x, z]) => c.lineTo(x, z))
  c.strokeStyle = color
  c.lineWidth = width
  c.stroke()
}

function pool(c: Ctx, x: number, z: number, w: number, h: number, color: string, middle = 0.32) {
  c.save()
  c.translate(x, z)
  c.scale(w, h)
  const g = c.createRadialGradient(0, 0, middle, 0, 0, 1)
  g.addColorStop(0, color)
  g.addColorStop(1, 'transparent')
  c.fillStyle = g
  c.fillRect(-1, -1, 2, 2)
  c.restore()
}

function rangoli(c: Ctx, x: number, z: number, size: number) {
  c.save()
  c.translate(x, z)
  c.scale(size, size)
  c.strokeStyle = '#ffce80a1'
  c.fillStyle = '#ffc88515'
  c.lineWidth = 1.3
  for (const r of [13, 21, 45, 48, 77, 80]) {
    c.beginPath()
    c.arc(0, 0, r, 0, TAU)
    c.stroke()
  }
  for (let a = 0; a < 24; a++) {
    c.rotate(TAU / 24)
    c.beginPath()
    c.moveTo(0, 35)
    c.quadraticCurveTo(-18, 50, 0, 71)
    c.quadraticCurveTo(18, 50, 0, 35)
    c.stroke()
    c.fill()
    c.beginPath()
    c.arc(0, 57, 2.5, 0, TAU)
    c.stroke()
    c.beginPath()
    c.moveTo(0, 6)
    c.lineTo(5, 25)
    c.lineTo(0, 37)
    c.lineTo(-5, 25)
    c.closePath()
    c.stroke()
    c.beginPath()
    c.arc(0, 86, 2, 0, TAU)
    c.stroke()
  }
  c.restore()
}

function carpet(c: Ctx, points: Point[], w: number) {
  path(c, points, w + 3, '#40243a')
  path(c, points, w + 1.7, '#eda34c')
  path(c, points, w, '#b52347')
  path(c, points, w - 3, '#ff916a')
  path(c, points, w - 4.25, '#c41e42')
  c.setLineDash([0.75, 4])
  path(c, points, w - 4, '#ff999023')
  c.setLineDash([])
}

const fullPath = [...boundary, boundary[0]]

function paintGround(c: Ctx, day: boolean) {
  const rand = randomSource(922)
  const color = (a: string, b: string) => day ? b : a
  c.scale(c.canvas.width / 700, c.canvas.height / 1800)
  c.translate(-200, -450)
  c.fillStyle = color('#253848', '#68844d')
  c.fillRect(200, 450, 700, 1800)
  c.fillStyle = color('#143c3a', '#8bbc59')
  c.fillRect(247, 509, 579, 1690)
  c.lineJoin = 'round'
  for (let i = 0; i < 730; i++) {
    const x = 232 + rand() * 620, z = 500 + rand() * 1660
    const r = 13 + rand() * 56
    pool(c, x, z, r, r, rand() < 0.54 ? '#ffd7600c' : '#18064c17')
  }
  const stone = color('#42315a','#cead89')
  const curb = color('#895565','#e7c697')
  const walkway = color('#503754','#d6b18b')
  const ring: Point[] = [[280, 751], [316, 699], [778, 699], [793, 741], [793, 1794], [280, 1794], [280, 751]]
  c.lineCap = 'round'
  path(c, ring, 90, stone)
  path(c, [[277, 708],[277, 1780]], 41, walkway)
  path(c, [[799, 656],[799, 1799]], 50, walkway)
  const north: Point[] = [[246, 664], [384, 664], [437, 708], [437, 797], [465, 824], [632, 824], [666, 797], [666, 701], [697, 665], [847, 665]]
  path(c, north, 41, stone)
  path(c, [[547, 698], [547, 817]], 215, stone)
  const promenade: Point[] = [[346, 744],[346, 1757], [744,1757], [744,742]]
  path(c, promenade, 53, curb)
  path(c, promenade, 50, walkway)
  path(c, [[345, 745],[417, 745]], 49, walkway)
  path(c, [[744, 745],[681, 745]], 49, walkway)
  c.lineCap = 'butt'
  path(c, [[645, 1799],[645, 2166]], 387, stone)
  path(c, [[535, 1819],[535, 1979]], 129, walkway)
  path(c, [[754, 1819],[754, 2128]], 126, walkway)
  path(c, [[583, 1894],[754, 1894],[754, 2051],[673, 2051]], 55, walkway)
  const gatePaths: Point[][] = [
    [[645, 1737],[645, 2137]], [[214, 1138],[364, 1138]], [[212, 1741],[370, 1741]],
    [[835, 665],[747, 665]], [[530, 500],[530, 537]],
  ]
  for (const pts of gatePaths) {
    path(c, pts, 64, curb)
    path(c, pts, 59, walkway)
  }
  c.fillStyle = '#1d163b1a'
  // Fine square pavers outside the grass, with a staggered brick bond.
  for (let j = 0; j < 207; j++) {
    const z = 518 + j * 8
    for (let x = 233 + j % 2 * 6; x < 844; x += 12) {
      if (z > 860 && z < 1722 && x > 366 && x < 718) continue
      if (rand() > .7) c.fillRect(x + .8, z + .8, 11, 7)
    }
  }

  // Worn turf across the pedestrian crossing, not a road through the open field.
  for (const z of [1136, 1520]) {
    for (const x of [433, 671]) pool(c, x, z, 135, 35, '#f4b36b3a')
    c.beginPath()
    c.arc(549, z, 58, 0, TAU)
    c.fillStyle = stone
    c.fill()
    c.lineWidth = 2
    c.strokeStyle = '#f2bb6c'
    c.stroke()
    c.fillStyle = walkway
    c.fillRect(610, z - 29, 22, 58)
  }
  pool(c, 549, 1327, 165, 137, '#61369b5c')
  rangoli(c, 549, 1327, .94)
  for (const z of [930, 1663]) rangoli(c, 549, z, 0.48)
  path(c, fullPath, 29, color('#211937','#6c5c66'))
  path(c, fullPath, 15, color('#494264','#ae9480'))
  path(c, fullPath, 10, color('#382753','#544d6a'))
  c.lineJoin = 'miter'
  carpet(c, [[331,724], [404,724]], 12)
  carpet(c, [[329,721],[329,1096]], 12)
  carpet(c, [[328,1175],[328,1697]], 12)
  carpet(c, [[319,1780],[614,1780]], 12)
  carpet(c, [[677,1778],[761,1778],[761,724],[686,724]], 12)
  for (const [i, p] of gatePaths.entries()) carpet(c, p, i === 0 ? 36 : 27)

  if (!day) {
    c.globalCompositeOperation = 'screen'
    pool(c, 550, 780, 240, 237, '#7925ff96', 0.1)
    pool(c, 541, 833, 169, 112, '#ff297579', 0.1)
    pool(c, 532, 1890, 143, 153, '#ad24e17a')
    pool(c, 711, 1978, 184, 278, '#7038f866')
    pool(c, 549, 1136, 151, 150, '#3296ff52')
    pool(c, 549, 1520, 140, 154, '#ff971452')
    c.globalCompositeOperation = 'source-over'
  }
}

function grain() {
  const size = 256, values = new Uint8Array(size * size)
  const rand = randomSource(42)
  for (let i = 0; i < values.length; i++) values[i] = 255 * rand()
  const t = new T.DataTexture(values, size, size, T.RedFormat)
  t.magFilter = T.LinearFilter
  t.minFilter = T.LinearMipMapLinearFilter
  t.generateMipmaps = true
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.needsUpdate = true
  return t
}

/** Paint both light maps once. Hundreds of lamps need no per-frame point lights. */
export class Ground {
  private night: Ctx
  private day: Ctx

  constructor(compact: boolean) {
    const factor = compact ? 1 : 1.6
    this.night = canvas(700 * factor, 1800 * factor)
    this.day = canvas(700 * factor, 1800 * factor)
    paintGround(this.night, false)
    paintGround(this.day, true)
  }

  shadow(x: number, z: number, w: number, h: number, strength = 0.65) {
    pool(this.night, x, z, w, h, `rgba(10,3,28,${strength})`)
    pool(this.day, x + w * .37, z + h * .25, w * 1.27, h, `rgba(46,15,44,${strength * .91})`)
  }

  light(x: number, z: number, r: number, color = '#ff9500', intensity = .45, height = r) {
    this.night.globalCompositeOperation = 'screen'
    this.night.globalAlpha = intensity
    pool(this.night, x, z, r, height, color, 0.02)
    this.night.globalCompositeOperation = 'source-over'
    this.night.globalAlpha = 1
  }

  build(lights: Lighting) {
    const shape = new T.Shape(boundary.map(([x, z]) => new T.Vector2(x, -z)))
    const mesh = new T.Mesh(new T.ShapeGeometry(shape), new T.ShaderMaterial({
      uniforms: {
        day: lights.day,
        dark: { value: new T.CanvasTexture(this.night.canvas) },
        light: { value: new T.CanvasTexture(this.day.canvas) },
        noise: { value: grain() },
      },
      vertexShader: `
        varying vec2 pos;
        void main(){
          pos = vec2(position.x, -position.y);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }`,
      fragmentShader: `
        varying vec2 pos;
        uniform sampler2D noise;
        uniform sampler2D dark;
        uniform sampler2D light;
        uniform float day;
        void main(){
          vec2 p = (pos - vec2(200., 450.))/vec2(700.,1800.);
          p.y = 1.-p.y;
          vec3 col = mix(texture2D(dark,p).rgb, texture2D(light,p).rgb, day);
          float value = .12*(texture2D(noise,pos/900.).r-.5) + .25*(texture2D(noise,pos/282.).r-.5)
                      + .16*(texture2D(noise,pos/69.).r-.5);
          gl_FragColor = vec4(col*(1.+value),1.);
        }`,
    }))
    mesh.rotation.x = -pi / 2
    return mesh
  }
}

// A feathered, transparent bed of shade connects the diorama to the trees below.
export function undergrowth() {
  const c = canvas(560, 1050)
  c.scale(.5, .5)
  c.translate(20, -300)
  c.filter = 'blur(37px)'
  path(c, fullPath, 232, '#251048ab')
  c.filter = 'blur(21px)'
  path(c, fullPath, 142, '#0d0925ea')
  c.fillStyle = '#0e0b26'
  c.fill()
  c.filter = 'none'
  const m = new T.Mesh(new T.PlaneGeometry(1120, 2100), new T.ShaderMaterial({
    uniforms: { map: { value: new T.CanvasTexture(c.canvas) } },
    transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec2 v; uniform sampler2D map;
      void main(){ vec4 col = texture2D(map, v); gl_FragColor = vec4(pow(col.rgb,vec3(.51)),col.a); }`,
  }))
  m.position.set(540, -31, 1350)
  m.rotation.x = -pi / 2
  m.renderOrder = -1
  return m
}