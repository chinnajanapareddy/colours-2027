import * as T from 'three'

export type Paint = number | readonly [night: number, day: number]
export type XYZ = [number, number, number]
export const pi = Math.PI
export const TAU = Math.PI * 2
export const gold = 0xffcd65
export const bulb = 0xffefab
export const iron: Paint = [0x40324f, 0x3a3549]

export function randomSource(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export function uniforms() {
  return {
    day: { value: 0 }, time: { value: 0 }, selected: { value: -1 },
    dim: { value: 0 }, overhead: { value: 0 },
  }
}
export type Lighting = ReturnType<typeof uniforms>

type Part = 'box' | 'orb' | 'rock' | 'bead' | 'drum' | 'post' | 'spire' | 'canopy' | 'pennant' | 'palm' | 'glow' | 'beam' | 'numbers'

function canopy() {
  const vertices = []
  // The eaves are slightly flared, with a short ridgeline at the peak.
  const rings = [[0.5, 0, 0.5], [0.26, 0.34, 0.27], [0.015, 1, 0.07]]
  const loop = ([x, y, z]: number[]) => [[-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z]]
  for (let level = 0; level < 2; level++) {
    const lower = loop(rings[level]), upper = loop(rings[level + 1])
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      vertices.push(...lower[i], ...lower[j], ...upper[i], ...lower[j], ...upper[j], ...upper[i])
    }
  }
  return triangles(vertices)
}

function triangles(v: number[]) {
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(v, 3))
  geo.computeVertexNormals()
  return geo
}

function palmLeaf() {
  const v = []
  for (const sign of [1, -1]) {
    for (let i = 0; i < 5; i++) {
      const x = i / 5, u = x + 0.2
      const height = (t: number) => Math.sin(t * 2.8) * 0.36 - t * t * 0.65
      const a = [x, height(x), 0]
      const b = [u, height(u), 0]
      const c = [u + 0.035, height(u) - 0.15, Math.sin((x + 0.06) * pi) * sign * 0.19]
      const d = [x + 0.04, height(x) - 0.1, Math.sin(x * pi) * sign * 0.17]
      v.push(...a, ...b, ...c, ...a, ...c, ...d)
    }
  }
  return triangles(v)
}

function geometry(kind: Part) {
  switch (kind) {
    case 'box': return new T.BoxGeometry()
    case 'orb': return new T.IcosahedronGeometry(0.5, 1)
    case 'rock': return new T.IcosahedronGeometry(0.5, 0)
    case 'bead': return new T.OctahedronGeometry(.5)
    case 'drum': return new T.CylinderGeometry(0.5, 0.5, 1, 16)
    case 'post': return new T.CylinderGeometry(0.5, 0.5, 1, 6)
    case 'spire': return new T.CylinderGeometry(0.035, 0.5, 1, 12)
    case 'pennant': return triangles([-0.5, 0, 0, 0, -1, 0, 0.5, 0, 0])
    case 'canopy': return canopy()
    case 'palm': return palmLeaf()
    default: return new T.PlaneGeometry(1, 1)
  }
}

const lighting = `
  uniform float day;
  uniform float selected;
  uniform float dim;
  uniform float time;
  uniform float overhead;
  attribute vec3 dusk;
  attribute vec3 sun;
  attribute vec2 props;
  varying vec3 tint;
  float brightness() {
    return (props.y > 0. && props.y != selected) ? 1. - 0.65 * dim : 1.;
  }
`

// Shading is in display space so the night and day palettes can be art-directed
// separately. Faceted key, rim and fill lights only need to run per vertex.
const solidVS = lighting + `
  varying vec2 texCoord;
  void main() {
    mat4 world = modelMatrix * instanceMatrix;
    vec4 p = world * vec4(position, 1.);
    mat3 m = mat3(world);
    vec3 n = normalize(m * (normal / vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))));
    #ifdef FOLIAGE
      if (n.y < 0.) n = -n;
    #endif
    float facing = max(0.,dot(n,vec3(-.82,.49,-.28)));
    float rim = max(0., dot(n,vec3(.77,.47,-.43)));
    float sky = max(n.y, 0.);
    vec3 color = mix(dusk, sun, day);
    vec3 moon = vec3(.37,.32,.54) + vec3(.57,.61,.56) * facing + vec3(.22,.24,.26)*sky + vec3(.34,.18,.49) * rim;
    vec3 noon = vec3(.53,.55,.72) + vec3(.58,.54,.32)*facing + vec3(.17,.16,.09)*sky + vec3(.08,.09,.07)*rim;
    vec3 light = mix(moon, noon, day);
    #ifdef ROUND
      light *= .87 + .63 * position.y;
    #endif
    #ifdef CANOPY
      light *= .88 + .37 * position.y;
    #endif
    vec3 lit = color * light + vec3(.028,.013,.055) * (1. - day);
    tint = mix(lit, color, props.x * (1. - .42 * day)) * brightness();
    if (props.y == selected) tint = tint * 1.1 + vec3(.042,.025,.01);
    texCoord = (uv + vec2(mod(props.y - 1., 16.), 6. - floor((props.y - 1.) / 16.))) / vec2(16., 7.);
    gl_Position = projectionMatrix * viewMatrix * p;
  }
`
const solidFS = `
  varying vec3 tint;
  varying vec2 texCoord;
  #ifdef NUMBERS
    uniform sampler2D atlas;
  #endif
  void main() {
    vec3 color = tint;
    #ifdef NUMBERS
      color *= texture2D(atlas, texCoord).rgb;
    #endif
    gl_FragColor = vec4(color, 1.);
  }
`

const glowVS = lighting + `
  varying vec2 coord;
  varying float power;
  void main() {
    mat4 world = modelMatrix * instanceMatrix;
    vec4 pos = viewMatrix * world[3];
    float phase = world[3].x * 7.1 + world[3].z;
    float flicker = .91 + .09 * sin(time * 2.3 + phase);
    coord = uv - .5;
    tint = dusk;
    power = props.x * (1. - day) * flicker * brightness() * (1. - .48 * overhead);
    pos.xy += position.xy * length(world[0].xyz);
    gl_Position = projectionMatrix * pos;
  }
`
const glowFS = `
  varying vec3 tint;
  varying vec2 coord;
  varying float power;
  void main() {
    float r = 4. * dot(coord, coord);
    float strength = exp(-5.8*r)*.32 + exp(-32.*r)*.55 + exp(-205.*r)*.84;
    gl_FragColor = vec4(tint * power * strength, strength * .18 * power);
  }
`
const beamVS = lighting + `
  varying vec2 coord;
  void main() {
    mat4 world = modelMatrix * instanceMatrix;
    vec4 start = viewMatrix * world[3];
    vec4 delta = viewMatrix * world[1];
    delta.x += sin(time*.67 + world[3].x) * 24.;
    vec2 perp = normalize(vec2(delta.y, -delta.x));
    vec4 point = start + delta * uv.y;
    point.xy += perp * position.x * (3. + uv.y * length(world[0].xyz));
    coord = uv;
    tint = dusk * (1. - day) * (1. - overhead) * props.x;
    gl_Position = projectionMatrix * point;
  }
`
const beamFS = `
  varying vec2 coord;
  varying vec3 tint;
  void main(){
    float power = pow(1.-coord.y,1.18) * (1. - smoothstep(.21,.5,abs(coord.x-.5)));
    gl_FragColor = vec4(tint*power, power * .16 * tint.r);
  }
`

export function canvas(width: number, height: number) {
  const el = document.createElement('canvas')
  el.width = width
  el.height = height
  return el.getContext('2d')!
}

function numberAtlas() {
  const c = canvas(2048, 448)
  c.fillStyle = '#271531'
  c.fillRect(0, 0, 2048, 448)
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = 'bold 54px sans-serif'
  c.strokeStyle = '#ffbd55'
  c.lineWidth = 4
  c.fillStyle = '#ffefbc'
  for (let i = 0; i < 112; i++) {
    const x = (i % 16) * 128, y = Math.floor(i / 16) * 64
    c.strokeRect(x + 4, y + 4, 120, 56)
    c.fillText(String(i + 1), x + 64, y + 35)
  }
  return new T.CanvasTexture(c.canvas)
}

type Batch = { matrices: number[]; night: number[]; day: number[]; props: number[] }
const up = new T.Vector3(0, 1, 0)
const rgb = (a: number[], c: number) => a.push((c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255)

/** One instanced draw per shape, even for the thousands of tiny bulbs and stall details. */
export class Kit {
  group = new T.Group()
  tag = 0
  private batches = new Map<Part, Batch>()
  private frame = new T.Matrix4()
  private matrix = new T.Matrix4()
  private q = new T.Quaternion()
  private vec = new T.Vector3()
  private scale = new T.Vector3()
  private angles = new T.Euler()

  constructor(readonly lights: Lighting) {}

  at(x: number, y: number, z: number, yaw: number, make: () => void, scale = 1) {
    const prev = this.frame
    this.frame = new T.Matrix4().makeRotationY(yaw).scale(this.scale.setScalar(scale)).setPosition(x, y, z).premultiply(prev)
    make()
    this.frame = prev
  }

  private write(kind: Part, color: Paint, bright: number) {
    let b = this.batches.get(kind)
    if (!b) {
      b = { matrices: [], day: [], night: [], props: [] }
      this.batches.set(kind, b)
    }
    this.matrix.premultiply(this.frame).toArray(b.matrices, b.matrices.length)
    rgb(b.night, typeof color === 'number' ? color : color[0])
    rgb(b.day, typeof color === 'number' ? color : color[1])
    b.props.push(bright, this.tag)
  }

  part(kind: Part, x: number, y: number, z: number, w: number, h: number, d: number, color: Paint, bright = 0, yaw = 0, tilt = 0, roll = 0) {
    if (kind === 'rock' && bright >= .9 && w < 3.5) kind = 'bead'
    if (kind === 'orb' && w < 6) kind = 'rock'
    this.q.setFromEuler(this.angles.set(tilt, yaw, roll, 'YXZ'))
    this.matrix.compose(this.vec.set(x, y, z), this.q, this.scale.set(w, h, d))
    this.write(kind, color, bright)
  }

  box(x: number, y: number, z: number, w: number, h: number, d: number, color: Paint, bright = 0, yaw = 0) {
    this.part('box', x, y, z, w, h, d, color, bright, yaw)
  }

  drum(x: number, y: number, z: number, w: number, h: number, color: Paint, bright = 0) {
    this.part('drum', x, y, z, w, h, w, color, bright)
  }

  orb(x: number, y: number, z: number, size: number, color: Paint, bright = 0) {
    this.part('orb', x, y, z, size, size, size, color, bright)
  }

  rod(a: XYZ, b: XYZ, width: number, color: Paint, bright = 0, square = false) {
    const delta = this.vec.set(b[0] - a[0], b[1] - a[1], b[2] - a[2])
    const len = delta.length()
    if (len < 0.001) return
    this.q.setFromUnitVectors(up, delta.normalize())
    this.matrix.compose(this.vec.set((a[0]+b[0])/2, (a[1]+b[1])/2, (a[2]+b[2])/2), this.q, this.scale.set(width, len, width))
    this.write(square ? 'box' : 'post', color, bright)
  }

  glow(x: number, y: number, z: number, size: number, color: number, power = 0.6) {
    this.part('glow', x, y, z, size, size, size, color, power)
  }

  beam(x: number, y: number, z: number, dx: number, dy: number, dz: number, width: number, color: number) {
    this.matrix.set(width, dx, 0, x, 0, dy, 0, y, 0, dz, 1, z, 0, 0, 0, 1)
    this.write('beam', color, 0.94)
  }

  build(animated?: T.Object3D) {
    for (const [kind, b] of this.batches) {
      const geo = geometry(kind)
      geo.setAttribute('dusk', new T.InstancedBufferAttribute(new Float32Array(b.night), 3))
      geo.setAttribute('sun', new T.InstancedBufferAttribute(new Float32Array(b.day), 3))
      geo.setAttribute('props', new T.InstancedBufferAttribute(new Float32Array(b.props), 2))
      const light = kind === 'glow' || kind === 'beam'
      const mat = new T.ShaderMaterial({
        uniforms: kind === 'numbers' ? { ...this.lights, atlas: { value: numberAtlas() } } : this.lights,
        defines: {
          ROUND: kind === 'orb' || kind === 'rock',
          FOLIAGE: kind === 'palm',
          CANOPY: kind === 'canopy',
          NUMBERS: kind === 'numbers',
        },
        vertexShader: kind === 'glow' ? glowVS : kind === 'beam' ? beamVS : solidVS,
        fragmentShader: kind === 'glow' ? glowFS : kind === 'beam' ? beamFS : solidFS,
        transparent: light, depthWrite: !light, premultipliedAlpha: light,
        side: ['pennant','canopy','palm','beam'].includes(kind) ? T.DoubleSide : T.FrontSide,
        blending: light ? T.AdditiveBlending : T.NormalBlending,
      })
      mat.forceSinglePass = true
      const mesh = new T.InstancedMesh(geo, mat, b.props.length / 2)
      mesh.instanceMatrix.array.set(b.matrices)
      mesh.frustumCulled = false
      mesh.renderOrder = light ? 3 : 0
      if (animated && kind === 'beam') animated.add(mesh)
      else this.group.add(mesh)
    }
    this.batches.clear()
    return this.group
  }
}

export function disposeGroup(group: T.Object3D) {
  group.traverse(o => {
    if (o instanceof T.Mesh || o instanceof T.Points || o instanceof T.Line) {
      o.geometry.dispose()
      if (o instanceof T.InstancedMesh) o.dispose()
      for (const mat of Array.isArray(o.material) ? o.material : [o.material]) {
        if (mat.map) mat.map.dispose()
        if (mat instanceof T.ShaderMaterial) {
          for (const uniform of Object.values(mat.uniforms)) {
            if (uniform.value instanceof T.Texture) uniform.value.dispose()
          }
        }
        mat.dispose()
      }
    }
  })
}