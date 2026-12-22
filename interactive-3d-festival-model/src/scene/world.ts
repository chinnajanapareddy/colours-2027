import * as T from 'three'
import { mappedPlaces, type MappedPlace, type Point, type Place } from '../venue'
import { MapCamera } from './camera'
import { Kit, disposeGroup, uniforms } from './kit'
import { Ground, undergrowth } from './ground'
import { buildStalls, stallInteriors } from './stalls'
import { decorate, visitors } from './festival'
import { landmarks } from './landmarks'
import { rides } from './rides'
import { animatedRoute, marker } from './highlight'
import { ParkPass } from './pass'
import { CanvasPlan } from './plan'

export interface View {
  width: number
  height: number
  angle: number
  zoom: number
  flat: boolean
  project: (x: number, y: number, z: number) => Point
}

interface WorldEvents {
  pick: (place?: MappedPlace) => void
  hover: (place?: MappedPlace) => void
  move: (v: View) => void
}

const hitZones = mappedPlaces.flatMap(p => {
  const {x, z, width, depth, height, yaw} = p.site
  const d = Math.abs(Math.sin(yaw)) > .9
  function zone(x: number, z: number, w: number, h: number, l: number) {
    const box = new T.Box3().setFromCenterAndSize(new T.Vector3(x, h * .5, z), new T.Vector3(w, h, l))
    return { place: p, box }
  }
  const w = d ? depth : width, l = d ? width : depth
  const boxes = [zone(x, z, w, p.number ? 17 : height, l)]
  if (p.number) {
    // Approximate the taper instead of selecting the empty space beside the roof.
    const center = z - (depth > 30 ? 25 : 0)
    for (const [fraction, h] of [[.8,20],[.5,24],[.25,28],[.12,32]]) {
      boxes.push(zone(x, center, w * fraction, h, Math.min(l,24) * fraction))
    }
  }
  if (['dining','automobile'].includes(p.id)) boxes.push(zone(621, z, 17, 30, 52))
  return boxes
})

export class FestivalWorld {
  readonly has3D: boolean
  private renderer?: T.WebGLRenderer
  private parkPass?: ParkPass
  private plan?: CanvasPlan
  private scene = new T.Scene()
  private moving = new T.Scene()
  private lights = uniforms()
  private zoom = { value: 1 }
  private ray = new T.Raycaster()
  private pointer = new T.Vector2()
  private pos = new T.Vector3()
  private motion?: (time: number) => void
  private observer: ResizeObserver
  private raf = 0
  private day = false
  private dim = false
  private indicator?: T.Group
  private interiors?: T.Group
  private down?: Point
  private hover?: MappedPlace
  private lastFrame = 0
  private startTime = performance.now()
  private reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  private compact = matchMedia('(max-width: 720px), (pointer: coarse)').matches
  rig: MapCamera

  constructor(private canvas: HTMLCanvasElement, private events: WorldEvents) {
    this.rig = new MapCamera(canvas)
    const context = canvas.getContext('webgl2', { antialias: true, alpha: true, powerPreference: 'high-performance' })
    this.has3D = !!context
    if (context) {
      this.renderer = new T.WebGLRenderer({ canvas, context, alpha: true })
      this.renderer.setClearColor(0, 0)
      this.parkPass = new ParkPass(this.renderer)
      const ground = new Ground(this.compact)
      const kit = new Kit(this.lights)
      buildStalls(kit, ground)
      decorate(kit, ground)
      landmarks(kit, ground)
      this.motion = rides(kit, ground)
      visitors(kit, ground)
      // Signs and independently moving subassemblies are attached before batching.
      this.moving.add(...kit.group.children.slice())
      this.scene.add(undergrowth(), ground.build(this.lights), kit.build(this.moving))
    } else {
      this.plan = new CanvasPlan(canvas.getContext('2d')!, this.rig)
      this.rig.toggleFlat(true)
    }
    this.resize()
    this.observer = new ResizeObserver(this.resize)
    this.observer.observe(canvas)
    canvas.addEventListener('pointerdown', this.press)
    canvas.addEventListener('pointermove', this.pointerMove)
    canvas.addEventListener('pointerup', this.release)
    canvas.addEventListener('pointerleave', this.leave)
    canvas.addEventListener('pointercancel', this.leave)
    canvas.addEventListener('webglcontextrestored', this.refreshFrame)
    this.animate(performance.now())
  }

  private refreshFrame = () => { this.rig.dirty = true }

  private resize = () => {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight
    if (!w || !h) return
    const ratio = Math.min(devicePixelRatio || 1, this.compact ? 1.65 : 2, Math.sqrt(2_600_000/(w*h)))
    if (this.renderer) {
      if (Math.floor(w * ratio) !== this.canvas.width || Math.floor(h * ratio) !== this.canvas.height) {
        this.renderer.setDrawingBufferSize(w, h, ratio)
        this.rig.dirty = true
      }
    } else {
      this.canvas.width = Math.floor(w * ratio)
      this.canvas.height = Math.floor(h * ratio)
    }
    if (this.rig.width === w && this.rig.height === h && !this.plan) return
    this.rig.resize(w, h)
  }

  private hit(e: PointerEvent) {
    const rect = this.canvas.getBoundingClientRect()
    this.pointer.set((e.clientX - rect.left) * 2 / rect.width - 1, -(e.clientY - rect.top) * 2 / rect.height + 1)
    this.ray.setFromCamera(this.pointer, this.rig.camera)
    let distance = Infinity
    let match: MappedPlace | undefined
    for (const { place, box } of hitZones) {
      if (this.ray.ray.intersectBox(box, this.pos)) {
        const d = this.pos.distanceToSquared(this.ray.ray.origin)
        if (d < distance) { distance = d; match = place }
      }
    }
    return match
  }

  private press = (e: PointerEvent) => {
    this.down = e.isPrimary && e.button === 0 ? [e.clientX, e.clientY] : undefined
    this.setHover()
  }

  private setHover(p?: MappedPlace) {
    if (p === this.hover) return
    this.hover = p
    this.canvas.style.cursor = p ? 'pointer' : ''
    this.events.hover(p)
  }

  private pointerMove = (e: PointerEvent) => {
    if (this.down && Math.hypot(this.down[0] - e.clientX, this.down[1] - e.clientY) > 5) this.down = undefined
    if (!e.buttons && e.pointerType === 'mouse' && !this.rig.moving) this.setHover(this.hit(e))
  }

  private release = (e: PointerEvent) => {
    if (this.down && e.isPrimary && e.button === 0) this.events.pick(this.hit(e))
    this.down = undefined
  }

  private leave = () => { this.down = undefined; this.setHover() }

  select(p?: Place, route?: Point[], reset = false) {
    this.setHover()
    this.dim = !!p?.site && !!p.number
    this.lights.selected.value = this.dim ? p!.number! : -1
    if (this.plan) {
      this.plan.selected = p
      this.plan.path = route
    }
    if (this.indicator) {
      this.moving.remove(this.indicator)
      disposeGroup(this.indicator)
      this.indicator = undefined
    }
    if (p?.site && this.has3D) {
      this.indicator = new T.Group()
      this.indicator.add(marker(p.site, this.lights, !!p.number))
      if (route) this.indicator.add(animatedRoute(route, this.lights, this.zoom))
      this.moving.add(this.indicator)
    }
    this.rig.focus(p, route, reset)
    this.rig.dirty = true
  }

  setDay(day: boolean) { this.day = day; this.rig.dirty = true }

  private project = (x: number, y: number, z: number): Point => {
    const p = this.pos.set(x, y, z).project(this.rig.camera)
    return [(p.x + 1) * this.rig.width * .5, (1 - p.y) * this.rig.height * .5]
  }

  refresh() {
    const { width, height, angle, zoom, flat } = this.rig
    this.events.move({ width, height, angle, zoom, flat, project: this.project })
  }

  private animate = (now: number) => {
    this.raf = requestAnimationFrame(this.animate)
    if (document.hidden) return
    const { rig, lights } = this
    const dt = Math.max(0, (now - this.lastFrame) / 1000)
    const maxFps = rig.moving || rig.dirty ? 60 : this.compact ? 28 : 32
    if (dt < 1 / maxFps - .001) return
    this.lastFrame = now
    const elapsed = this.reduced ? 0 : (now - this.startTime) / 1000
    rig.update(now, dt)
    const changing = rig.dirty
    if (rig.dirty) {
      this.zoom.value = rig.zoom
      this.refresh()
      rig.dirty = false
    }
    if (this.plan) {
      if (changing || this.plan.path) this.plan.draw(this.day, elapsed)
      return
    }
    const close = rig.zoom > 1.55 && rig.elevation < 1.35
    if (close && !this.interiors) {
      this.interiors = stallInteriors(lights)
      this.scene.add(this.interiors)
    }
    if (this.interiors) this.interiors.visible = close
    const transition = Math.abs(lights.day.value - Number(this.day)) > .004 || Math.abs(lights.dim.value - Number(this.dim)) > .004
    if (this.reduced && !transition && !changing) return
    lights.time.value = elapsed
    lights.day.value = T.MathUtils.damp(lights.day.value, Number(this.day), 6, dt)
    lights.dim.value = T.MathUtils.damp(lights.dim.value, Number(this.dim), 9, dt)
    lights.overhead.value = T.MathUtils.smoothstep(rig.elevation, 1.07, 1.5)
    this.motion?.(elapsed)
    this.parkPass?.draw(this.scene, this.moving, rig.camera, changing, rig.moving || transition)
  }

  dispose() {
    cancelAnimationFrame(this.raf)
    this.observer.disconnect()
    this.rig.controls.dispose()
    this.canvas.removeEventListener('pointerdown', this.press)
    this.canvas.removeEventListener('pointermove', this.pointerMove)
    this.canvas.removeEventListener('pointerup', this.release)
    this.canvas.removeEventListener('pointerleave', this.leave)
    this.canvas.removeEventListener('pointercancel', this.leave)
    this.canvas.removeEventListener('webglcontextrestored', this.refreshFrame)
    disposeGroup(this.scene)
    disposeGroup(this.moving)
    this.parkPass?.dispose()
  }
}