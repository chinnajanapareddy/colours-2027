import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { boundary, type Place, type Point } from '../venue'
import { pi } from './kit'

type Frame = { x: number; z: number; zoom: number; angle: number; elevation: number }
type Move = { from: Frame; to: Frame; start: number; duration: number }
const clamp = T.MathUtils.clamp
const lerp = T.MathUtils.lerp
const vertical = pi / 2 - .0001

function bounds(points: Point[], angle: number, elevation: number) {
  const c = Math.cos(angle), s = Math.sin(angle), tilt = Math.sin(elevation)
  let l = Infinity, r = -Infinity, t = Infinity, b = -Infinity
  for (const [x,z] of points) {
    const u = x * c - z * s, v = (x * s + z * c) * tilt
    l = Math.min(l, u); r = Math.max(r, u)
    t = Math.min(t, v); b = Math.max(b, v)
  }
  const midU = (l + r) * .5, midV = (t + b) * .5 / tilt
  return { width: r - l, height: b - t, x: midU*c + midV*s, z: midV*c - midU*s }
}

function offset(frame: Frame, dx: number, dy: number) {
  const { angle, zoom, elevation } = frame
  const c = Math.cos(angle), s = Math.sin(angle)
  const v = dy / Math.sin(elevation)
  frame.x -= (dx*c + v*s) / zoom
  frame.z -= (v*c - dx*s) / zoom
  return frame
}

export class MapCamera {
  camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 7500)
  controls: OrbitControls
  width = 1
  height = 1
  flat = false
  dirty = true
  private move?: Move
  private atHome = true
  private current?: Place
  private route?: Point[]
  private reduced = matchMedia('(prefers-reduced-motion: reduce)').matches

  constructor(el: HTMLCanvasElement) {
    this.camera.position.set(0, 2000, 2400)
    const controls = new OrbitControls(this.camera, el)
    this.controls = controls
    controls.enableDamping = true
    controls.dampingFactor = .135
    controls.screenSpacePanning = false
    controls.zoomToCursor = true
    controls.minPolarAngle = .19
    controls.maxPolarAngle = pi / 2 - .315
    controls.maxZoom = 13
    controls.rotateSpeed = .61
    controls.zoomSpeed = 1.3
    controls.addEventListener('change', () => { this.dirty = true })
    controls.addEventListener('start', () => {
      if (this.move) {
        if (this.flat) this.apply(this.move.to)
        this.move = undefined
      }
      this.atHome = false
    })
    this.resize(el.clientWidth, el.clientHeight)
  }

  get angle() { return this.controls.getAzimuthalAngle() }
  get zoom() { return this.camera.zoom }
  get moving() { return !!this.move }
  get compact() { return this.width <= 700 }
  get portrait() { return this.height > this.width * 1.03 }
  get elevation() { return pi/2 - this.controls.getPolarAngle() }

  resize(w: number, h: number) {
    const initial = this.atHome
    const old = this.home()
    this.width = Math.max(1, w)
    this.height = Math.max(1, h)
    const c = this.camera
    c.left = -w / 2; c.right = w / 2; c.top = h / 2; c.bottom = -h / 2
    const home = this.home()
    this.controls.minZoom = home.zoom * .54
    this.controls.maxZoom = clamp(w / 80, 7.5, 18)
    if (this.current?.site && !initial) this.apply(this.focused(this.current, this.route))
    else if (initial) this.apply(home)
    else {
      const view = this.view()
      view.zoom = clamp(view.zoom * home.zoom / old.zoom, this.controls.minZoom, this.controls.maxZoom)
      if (this.flat) view.angle = home.angle
      this.apply(view)
    }
    this.move = undefined
  }

  home(): Frame {
    const { width: w, height: h } = this
    const slim = this.compact && this.portrait
    const areaW = w * (slim ? .89 : .844)
    const areaH = h - Math.min(slim ? 289 : 241, h * (slim ? .412 : .294))
    const ratio = areaW / areaH
    let angle = this.portrait ? 0 : -pi/2, elevation = vertical
    if (!this.flat) {
      // Keep the entire long site in frame by trading yaw for tilt on narrow phones.
      let cost = Infinity
      const ideal = slim ? .846 : .612
      for (let i = 0; i <= 102; i++) {
        const a = -.01 * i
        const b = bounds(boundary, a, pi/2)
        const e = Math.asin(clamp(b.width / (b.height * ratio), .47, .88))
        const error = Math.abs(e - ideal) + Math.abs(b.width / (b.height * Math.sin(e)) - ratio) * 3
        if (error < cost) { cost = error; angle = a; elevation = e }
      }
    }
    const box = bounds(boundary, angle, elevation)
    const zoom = Math.min(areaW / box.width, areaH / box.height)
    return offset({ ...box, zoom, angle, elevation }, slim ? -3 : -12, slim ? 11 : 1)
  }

  private focused(place: Place, route?: Point[]): Frame {
    const site = place.site
    const home = this.home()
    if (!site) return home
    const { width: w, height: h } = this
    const bottomPanel = this.compact && h > 500
    const panelW = bottomPanel ? 0 : Math.min(366, w * .4)
    const freeW = w - panelW - (bottomPanel ? 60 : 114)
    const freeH = h - (bottomPanel ? 389 : h < 530 ? 118 : 210)
    if (route) {
      const pts: Point[] = [...route, [site.x, site.z]]
      const angle = home.angle
      const elevation = this.flat ? vertical : .91
      const fit = bounds(pts, angle, elevation)
      const zoom = clamp(Math.min(freeW / (fit.width + 152), Math.max(156, freeH) / (fit.height + 175)), home.zoom * .5, 3.2)
      return offset({ ...fit, angle, elevation, zoom }, (panelW - 43) / 2, bottomPanel ? -68 : 18)
    }
    const angle = this.flat ? home.angle : place.number ? site.yaw - .38 : place.id === 'wheel' ? -.68 : site.yaw - .41
    const elevation = this.flat ? vertical : place.number ? .44 : place.id === 'wheel' ? .39 : ['stage','columbus'].includes(place.id) ? .47 : .72
    const span = place.number ? 106 : Math.max(170,site.width * 1.78,site.height * 1.72)
    const zoom = clamp(Math.min(freeW / span, Math.max(166, freeH) / (span * .67)), home.zoom * 1.54, 10)
    return offset({ x: site.x, z: place.number && site.depth > 30 ? site.z - 25 : site.z, angle, elevation, zoom },
      panelW / 2 - 18, (bottomPanel ? -73 : 3) + Math.cos(elevation) * site.height * .48 * zoom)
  }

  private view(): Frame {
    const {x,z} = this.controls.target
    return { x, z, angle: this.angle, elevation: this.elevation, zoom: this.zoom }
  }

  private apply(v: Frame) {
    const c = this.camera
    this.controls.target.set(v.x, 0, v.z)
    c.position.setFromSphericalCoords(3200, pi / 2 - v.elevation, v.angle).add(this.controls.target)
    c.zoom = v.zoom
    c.updateProjectionMatrix()
    this.controls.update()
    this.dirty = true
  }

  private fly(to: Frame, duration = 940) {
    this.controls.enableDamping = false
    this.controls.update()
    this.controls.enableDamping = true
    const from = this.view()
    to.angle = from.angle + Math.atan2(Math.sin(to.angle - from.angle), Math.cos(to.angle - from.angle))
    this.move = { from, to, duration: this.reduced ? 1 : duration, start: performance.now() }
  }

  focus(place?: Place, route?: Point[], reset = false) {
    this.current = place
    this.route = route
    if (!place?.site && !reset) return
    this.atHome = !place?.site
    this.fly(place?.site ? this.focused(place, route) : this.home())
  }

  toggleFlat(flat: boolean) {
    this.flat = flat
    this.controls.minPolarAngle = .00001
    this.controls.enableRotate = !flat
    this.controls.mouseButtons.LEFT = flat ? T.MOUSE.PAN : T.MOUSE.ROTATE
    this.controls.touches.ONE = flat ? T.TOUCH.PAN : T.TOUCH.ROTATE
    this.atHome = !this.current?.site
    this.fly(this.current ? this.focused(this.current, this.route) : this.home(), 820)
  }

  magnify(by: number) {
    const v = this.move?.to ?? this.view()
    this.atHome = false
    this.fly({ ...v, zoom: clamp(v.zoom * by, this.controls.minZoom, this.controls.maxZoom) }, 325)
  }

  north() {
    this.atHome = false
    this.fly({ ...this.view(), angle: 0 }, 710)
  }

  update(now: number, dt: number) {
    const { controls, camera } = this
    controls.dampingFactor = this.reduced ? 1 : 1 - Math.pow(.865, clamp(dt * 60, .5, 16))
    controls.minPolarAngle = this.flat || this.move ? .00001 : .15
    if (this.move) {
      const { from, to, start, duration } = this.move
      const time = clamp((now - start) / duration, 0, 1)
      const t = time * time * (3 - 2 * time)
      // Pull back on long journeys instead of flying past tents at close range.
      const travel = Math.hypot(from.x - to.x, from.z - to.z) * Math.min(from.zoom, to.zoom)
      const retreat = Math.max(1, travel / Math.max(this.width, this.height))
      const mid = Math.sin(t * pi) ** 2
      this.apply({
        x: lerp(from.x, to.x, t), z: lerp(from.z, to.z, t),
        zoom: Math.exp(lerp(Math.log(from.zoom), Math.log(to.zoom), t)) / Math.pow(retreat, .82 * mid),
        elevation: lerp(from.elevation, to.elevation, t), angle: lerp(from.angle, to.angle, t),
      })
      if (time >= 1) this.move = undefined
    } else {
      controls.update()
      const t = controls.target
      const dx = clamp(t.x, 155, 934) - t.x, dz = clamp(t.z, 414, 2246) - t.z
      if (dx || dz) {
        t.x += dx; t.z += dz
        camera.position.x += dx; camera.position.z += dz
        this.dirty = true
      }
    }
    camera.updateMatrixWorld()
  }
}