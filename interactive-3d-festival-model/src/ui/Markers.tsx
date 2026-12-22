import type { CSSProperties } from 'react'
import { landmarks, stallSites, type MappedPlace, type Place, type Point } from '../venue'
import type { View } from '../scene/world'
import { iconFor } from './icons'

interface Props {
  labels: boolean
  selected?: Place
  hover?: MappedPlace
  origin?: MappedPlace
  onPick: (p: MappedPlace) => void
}

function Pin({ p, onPick, active, small, temporary }: {
  p: MappedPlace; onPick: Props['onPick']; active?: boolean; small?: boolean; temporary?: boolean
}) {
  const [Icon, color] = iconFor(p)
  const accent = active ? 'var(--accent-gold)' : color
  return (
    <div data-id={p.id} className={`marker${active ? ' active-marker' : ''}${temporary ? ' is-hover' : ''}`}
      style={{ '--pin': accent } as CSSProperties}>
      <span className="pin-stem" />
      <i className="pin-dot" />
      <button type="button" className={`pin-label${small ? ' icon-only' : ''}`} onClick={() => onPick(p)}
        aria-label={p.name} tabIndex={temporary ? -1 : 0} title={small ? p.name : undefined}>
        <Icon strokeWidth={2.4} aria-hidden="true" />
        <span>{p.name}</span>
      </button>
    </div>
  )
}

export function Markers({ labels, selected, origin, hover, onPick }: Props) {
  const focused = selected?.site ? selected as MappedPlace : undefined
  return (
    <>
      {focused && <Pin key={focused.id} p={focused} onPick={onPick} active />}
      {origin && <Pin key={origin.id} p={origin} onPick={onPick} />}
      {hover && hover.id !== focused?.id && hover.id !== origin?.id && (hover.number || !labels || focused || hover.id === 'north' || hover.id === 'sugar') && (
        <Pin p={hover} key={'hover-' + hover.id} onPick={onPick} temporary />
      )}
      {labels && !focused && landmarks.map(p => (
        <Pin key={p.id} p={p} onPick={onPick} small={p.category === 'entrances' && p.id !== 'main'} />
      ))}
      {labels && stallSites.map(p => (
        <button key={`n-${p.number}`} className="stall-digit" data-number={p.number} aria-label={`Show stall ${p.number}`}
          type="button" tabIndex={-1} onClick={() => onPick(p)}>{p.number}</button>
      ))}
    </>
  )
}

const pinsById = new Map([...landmarks, ...stallSites].map(p => [p.id, p]))
type Box = { x: number; y: number; w: number; h: number }

// Pin positions are camera projections. Only transforms change while orbiting;
// there is no React render loop and no fixed screen coordinates for landmarks.
export function positionMarkers(layer: HTMLElement, compass: HTMLElement | null, view: View) {
  const { width: w, height: h, zoom, flat, project } = view
  const short = h <= 500
  const mobile = w <= 700 || short
  if (compass) compass.style.transform = `rotate(${view.angle}rad)`
  const occupied: Box[] = []
  const selected = layer.querySelector<HTMLElement>('.active-marker')?.dataset.id
  const individual = flat ? zoom >= .51 : zoom > 1.64 && zoom < 3.85 && !selected
  layer.classList.toggle('with-numbers', individual)
  layer.classList.toggle('overhead', flat)
  layer.style.setProperty('--digit-size', (flat ? Math.max(7, Math.min(15, zoom * 14)) : 12) + 'px')

  for (const element of layer.children) {
    const el = element as HTMLElement
    const num = el.dataset.number
    if (num) {
      if (!individual) continue
      if (selected === `stall-${num}`) {
        el.style.visibility = 'hidden'
        continue
      }
      const s = stallSites[+num - 1].site
      const [x, y] = project(s.x, flat ? 0 : s.height + 7, s.depth > 30 ? s.z - 25 : s.z)
      const inView = x > 5 && x < w - 5 && y > 8 && y < h - 8
      el.style.visibility = inView ? 'visible' : 'hidden'
      if (inView) el.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%, -50%)`
      continue
    }

    const p = pinsById.get(el.dataset.id!)!
    const { id, site } = p
    const highlight = el.classList.contains('active-marker') || el.classList.contains('is-hover')
    const btn = el.lastElementChild as HTMLButtonElement
    const simple = !highlight && btn.classList.contains('icon-only')
    if (!highlight && (id === 'north' || id === 'sugar') && zoom < Math.max(1.03, w/1280) && !flat && (simple || id === 'sugar')) {
      el.style.visibility = 'hidden'
      continue
    }
    const horizontal = flat && view.angle < -1.2
    const bottom = !highlight && (id === 'main' || id === 'southwest' || id === 'west' || id === 'sugar' && horizontal)
    const elevation = bottom ? 3 : site.height + (id === 'stage' ? 12 : 4)
    const [px, py] = project(site.x, elevation, site.depth > 30 && p.number ? site.z - 25 : site.z)
    if (px < 6 || px > w - 6 || py < 0 || py > h) {
      el.style.visibility = 'hidden'
      continue
    }
    const tiny = simple || (!highlight && (mobile || flat && zoom < .7 || w < 870 && w < h) && (id === 'toe' || id === 'columbus'))
    const ph = mobile ? 28 : 34
    const pw = tiny ? ph : (mobile ? 37 + p.name.length * 6 : 48 + p.name.length * 7)
    const side = bottom ? 1 : -1
    const base = (tiny ? (mobile ? 16 : 22) : mobile ? 23 : 36) + (id === 'toe' && !mobile && zoom < 1.23 ? 17 : 0)
    const shift = !highlight && horizontal && id === 'wheel' && zoom < .92 ? 25 : 0
    const candidates: Point[] = [[shift, side * base], [shift, side * (base + 17)], [28, side * base], [-28, side * base], [shift, -side * base]]
    if (!highlight && !flat && mobile && id === 'main' && h > 500) candidates.unshift([-66, 17])
    if (horizontal && id === 'wheel' && zoom < 1 && !highlight) candidates.unshift([16, -64])
    let placed = false
    for (const [dx, dy] of candidates) {
      const cx = Math.max(pw/2 + 5, Math.min(w - pw/2 - 5, px + dx)), cy = py + dy
      if (cy < ph / 2 + 3 || cy > h - ph / 2 - 4) continue
      if (!highlight) {
        if (cy < (short ? 58 : mobile ? 133 : 72) || (cy > h - (short ? 61 : 94) && Math.abs(cx - w/2) < (mobile ? w/2 : 326))) continue
        if (occupied.some(a => Math.abs(a.x - cx) < (a.w + pw) / 2 + 3 && Math.abs(a.y - cy) < (a.h + ph) / 2 + 5)) continue
      }
      occupied.push({ x: cx, y: cy, w: pw, h: ph })
      el.style.transform = `translate3d(${px}px,${py}px,0)`
      el.style.setProperty('--mx', `${cx - px}px`)
      el.style.setProperty('--my', `${dy}px`)
      const stem = el.firstElementChild as HTMLElement
      stem.style.transform = `rotate(${Math.atan2(dy, cx - px)}rad) scaleX(${Math.hypot(cx - px, dy)})`
      btn.classList.toggle('tiny', tiny)
      placed = true
      break
    }
    el.style.visibility = placed ? 'visible' : 'hidden'
  }
}