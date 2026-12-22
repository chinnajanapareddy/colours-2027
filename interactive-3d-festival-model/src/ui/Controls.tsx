import {
  Box, CircleHelp, LayoutGrid, LocateFixed, Map, Maximize, Minimize, Minus, MoonStar,
  Plus, Sun, type LucideIcon,
} from 'lucide-react'
import { useEffect, useState, type RefObject } from 'react'
import type { ExploreCategory } from '../venue'
import { categories, categoryColor, categoryIcons } from './icons'

type ModesProps = {
  flat: boolean
  setFlat: (flat: boolean) => void
  day: boolean
  setDay: (day: boolean) => void
  available: boolean
}

export function Modes({ flat, setFlat, day, setDay, available }: ModesProps) {
  return (
    <div className="modes flex items-center">
      {available && <div className="dimension toggle glass" role="group" aria-label="Map view">
        <button className={!flat ? '' : 'chosen'} aria-pressed={flat} onClick={() => setFlat(true)}><Map /><span>2D</span></button>
        <button className={flat ? '' : 'chosen'} aria-pressed={!flat} onClick={() => setFlat(false)}><Box /><span>3D</span></button>
      </div>}
      <div className="lighting toggle glass" role="group" aria-label="Time of day">
        <button className={day ? 'chosen' : ''} aria-label="Day mode" title="Day mode" aria-pressed={day} onClick={() => setDay(true)}><Sun /></button>
        <button className={!day ? 'chosen' : ''} aria-label="Night mode" title="Night mode" aria-pressed={!day} onClick={() => setDay(false)}><MoonStar /></button>
      </div>
    </div>
  )
}

type Props = {
  compass: RefObject<HTMLSpanElement | null>
  fullscreenTarget: RefObject<HTMLElement | null>
  north: () => void
  zoom: (factor: number) => void
  reset: () => void
}

function Tool({ label, icon: Icon, onClick }: { label: string; icon: LucideIcon; onClick: () => void }) {
  return <button className="tool" aria-label={label} data-hint={label} onClick={onClick}><Icon /></button>
}

export function ViewControls({ compass, fullscreenTarget, zoom, reset, north }: Props) {
  const [full, setFull] = useState(false)
  const [supported, setSupported] = useState(document.fullscreenEnabled)
  useEffect(() => {
    const handle = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', handle)
    return () => document.removeEventListener('fullscreenchange', handle)
  }, [])

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else if (fullscreenTarget.current) await fullscreenTarget.current.requestFullscreen()
    } catch {
      setSupported(false)
    }
  }

  return (
    <div className="view-controls flex flex-col items-center" aria-label="Camera controls">
      <button className="tool compass glass" aria-label="Face north" data-hint="Face north" onClick={north}>
        <span ref={compass} className="dial">
          <svg viewBox="0 0 60 60" aria-hidden="true">
            {Array.from({ length: 32 }, (_, i) => i > 1 && i < 31 && (
              <path key={i} transform={`rotate(${11.25 * i} 30 30)`} d={`M30 5v${i % 8 === 0 ? 4 : 1.5}`}
                stroke={i % 8 ? 'var(--text-secondary, #786a60)' : 'var(--text-primary, #39231e)'} strokeWidth={i % 8 ? 1 : 1.5} strokeLinecap="round" opacity={i % 8 ? .7 : .95} />
            ))}
            <text x="30" y="12.25" fontSize="10.5" fontWeight="800" fill="var(--text-primary, #39231e)" textAnchor="middle">N</text>
            <path d="M30 15L36.5 31.5 30 29 23.5 31.5Z" fill="var(--primary, #861f35)" />
            <path d="M30 15V29L23.5 31.5Z" fill="var(--accent-orange, #f28c28)" />
            <path d="M30 47.9L36.5 31.5 30 29 23.5 31.5Z" fill="var(--surface, #fff)" />
            <path d="M30 47.9V29L23.5 31.5Z" fill="var(--border, #ebdccb)" />
          </svg>
        </span>
      </button>
      <div className="glass zoom-stack">
        <Tool label="Zoom in" icon={Plus} onClick={() => zoom(1.4)} />
        <Tool label="Zoom out" icon={Minus} onClick={() => zoom(1/1.4)} />
      </div>
      <div className="glass"><Tool label="Reset view" icon={LocateFixed} onClick={reset} /></div>
      {supported && fullscreenTarget.current && <div className="glass fullscreen"><Tool label={full ? 'Exit fullscreen' : 'Fullscreen'} icon={full ? Minimize : Maximize} onClick={toggleFullscreen} /></div>}
    </div>
  )
}

interface FooterProps {
  category?: ExploreCategory
  browse: (next?: ExploreCategory) => void
  labels: boolean
  onLabels: () => void
  onGuide: () => void
}

export function Footer({ category, browse, labels, onLabels, onGuide }: FooterProps) {
  return (
    <footer>
      <button className="guide-link footer-control" onClick={onGuide} aria-label="Map guide"><CircleHelp size={20} /><span>Map guide</span></button>
      <nav className="explorer glass" aria-label="Explore the venue">
        <button className={!category || category === 'all' ? 'chosen' : ''} aria-pressed={!category || category === 'all'} onClick={() => browse('all')}>
          <LayoutGrid size={19} strokeWidth={2.25} /><span>All</span>
        </button>
        {categories.map(c => {
          const Icon = categoryIcons[c]
          return (
            <button key={c} onClick={() => browse(c)} className={c === category ? 'chosen' : ''} aria-pressed={c === category}>
              <Icon color={c === category ? 'white' : categoryColor[c]} strokeWidth={2} /><span>{c[0].toUpperCase()+c.slice(1)}</span>
            </button>
          )
        })}
      </nav>
      <button role="switch" className="labels-switch footer-control" aria-label="Map labels" aria-checked={labels} onClick={onLabels}>
        <span>Labels</span><i />
      </button>
    </footer>
  )
}