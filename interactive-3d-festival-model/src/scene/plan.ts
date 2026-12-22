import { boundary, mappedPlaces, type Place, type Point } from '../venue'
import type { MapCamera } from './camera'

const nightPlan = new URL('../../public/night-plan.webp', import.meta.url).href
const dayPlan = new URL('../../public/day-plan.webp', import.meta.url).href

// The alternate 2D layer uses overhead renders of the same model. These assets
// are only loaded if WebGL2 is unavailable. Picking and routing stay live.
export class CanvasPlan {
  selected?: Place
  path?: Point[]
  private images: HTMLImageElement[]

  constructor(private ctx: CanvasRenderingContext2D, private rig: MapCamera) {
    this.images = [nightPlan, dayPlan].map(src => {
      const image = new Image()
      image.onload = () => { rig.dirty = true }
      image.src = src
      return image
    })
  }

  draw(day: boolean, time: number) {
    const { ctx: c, rig } = this
    const { width, height } = c.canvas
    const zoom = rig.zoom * width / rig.width
    c.setTransform(1,0,0,1,0,0)
    c.clearRect(0,0,width,height)
    c.translate(width / 2, height / 2)
    c.scale(zoom, zoom)
    c.rotate(rig.angle)
    c.translate(-rig.controls.target.x, -rig.controls.target.z)
    c.lineJoin = 'round'
    c.lineCap = 'round'

    function paint(points: Point[], width: number, color: string, fill?: string) {
      c.beginPath()
      for (const [x,z] of points) c.lineTo(x,z)
      if (fill) {
        c.closePath()
        c.fillStyle = fill
        c.fill()
      }
      c.strokeStyle = color
      c.lineWidth = width
      c.stroke()
    }

    const image = this.images[Number(day)]
    if (image.naturalWidth) {
      const h = image.naturalHeight / 1.1
      c.drawImage(image, 40, 1345 - h / 2, 1000, h)
    } else {
      paint(boundary, 5, '#ffc969', day ? '#c6c698' : '#1e3442')
    }
    for (const p of mappedPlaces) {
      const {width: w, depth: d, yaw, x,z} = p.site
      const active = this.selected === p
      const dim = !active && this.selected?.site && this.selected.number && p.number
      if (image.naturalWidth && !active && !dim) continue
      c.save()
      c.translate(x,z)
      c.rotate(yaw)
      c.fillStyle = dim ? '#180d2dae' : active ? '#ffc52447' : '#861f35'
      c.strokeStyle = active ? '#fff7ad' : '#241444'
      c.lineWidth = active ? 3 / rig.zoom : 1
      c.beginPath(); c.rect(-w/2, -d/2, w, d); c.fill(); c.stroke()
      c.restore()
    }
    if (this.path) {
      c.setLineDash([])
      paint(this.path, 9 / rig.zoom, '#64172f')
      paint(this.path, 6 / rig.zoom, '#ffb128')
      c.setLineDash([9 / rig.zoom, 9 / rig.zoom])
      c.lineDashOffset = -time * 16 / rig.zoom
      paint(this.path, 3 / rig.zoom, 'white')
      c.setLineDash([])
    }
  }
}