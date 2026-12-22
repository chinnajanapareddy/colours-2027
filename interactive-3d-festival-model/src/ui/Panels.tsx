import { useEffect, useRef } from 'react'
import {
  ArrowLeft, ArrowRight, Check, ChevronDown, ChevronRight, Footprints, LayoutGrid, LogIn, MapPin,
  MousePointerClick, Move, Rotate3d, Ruler, X, ZoomIn,
} from 'lucide-react'
import { categoryNames, gates, getPlace, landmarks, stalls, type ExploreCategory, type FestivalStallRecord, type MappedPlace, type Place, type Point } from '../venue'
import { metres } from '../walking'
import { categoryColor, categoryIcons, iconFor } from './icons'

export function BrowsePanel({ category, onPick, close }: {
  category: ExploreCategory; onPick: (p: Place) => void; close: () => void
}) {
  const isAll = category === 'all'
  const Icon = isAll ? LayoutGrid : categoryIcons[category]
  const title = isAll ? 'All places' : categoryNames[category]
  const showStalls = category === 'stalls' || isAll
  const groups = [
    { name: 'North & east rows', places: stalls.slice(0, 49) },
    { name: 'South row', places: stalls.slice(49, 70) },
    { name: 'West & north rows', places: stalls.slice(70, 112) },
    { name: 'Not marked on the plan', places: stalls.slice(112) },
  ]
  return (
    <div className="browse-content">
      <div className="panel-heading flex items-center justify-between">
        <h2 className="flex items-center gap-3"><Icon size={24} color={isAll ? 'var(--primary)' : categoryColor[category]} />{title}</h2>
        <button aria-label="Close directory" className="round-icon" onClick={close}><X size={18} /></button>
      </div>
      <div className="panel-scroll nice-scroll">
        {isAll && (
          <section>
            <h3 className="caption">Festival features</h3>
            {landmarks.map(p => {
              const [Symbol, accent] = iconFor(p)
              return (
                <button key={p.id} onClick={() => onPick(p)} className="result-row flex w-full items-center text-left">
                  <Symbol size={21} color={accent} />
                  <span className="flex flex-1 flex-col">
                    <strong>{p.name}</strong>
                    <small>{p.id === 'dining' ? 'Food Court / Central lawn' : p.location}</small>
                  </span>
                  <ChevronRight size={17} />
                </button>
              )
            })}
          </section>
        )}
        {showStalls ? groups.map(group => (
          <section key={group.name}>
            <h3 className="caption">{group.name}</h3>
            <div className="number-grid grid grid-cols-7">
              {group.places.map(p => (
                <button key={p.id} type="button" onClick={() => onPick(p)} aria-label={p.name}
                  className={p.site ? '' : 'unmapped'}>{p.number}</button>
              ))}
            </div>
          </section>
        )) : landmarks.filter(p => p.category === category).map(p => {
          const [Symbol, accent] = iconFor(p)
          return (
            <button key={p.id} onClick={() => onPick(p)} className="result-row flex w-full items-center text-left">
              <Symbol size={21} color={accent} />
              <span className="flex flex-1 flex-col">
                <strong>{p.name}</strong>
                <small>{p.id === 'dining' ? 'Food Court / Central lawn' : p.location}</small>
              </span>
              <ChevronRight size={17} />
            </button>
          )
        })}
      </div>
    </div>
  )
}

interface DetailsProps {
  place: Place
  record?: FestivalStallRecord
  close: () => void
  origin?: MappedPlace
  path?: Point[]
  onPick: (p: Place) => void
  onRoute: (p?: MappedPlace) => void
  fromHere: () => void
}

function Walk({ place, origin, path, onRoute }: Required<Pick<DetailsProps, 'place' | 'origin' | 'path' | 'onRoute'>>) {
  const distance = metres(path)
  return (
    <div className="route-view">
      <label className="select-origin flex items-center">
        <LogIn size={18} color={categoryColor.entrances} />
        <span>From</span>
        <select aria-label="Route starting entrance" value={origin.id} onChange={e => onRoute(getPlace(e.target.value))}>
          {gates.filter(g => g.id !== place.id).map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select>
        <ChevronDown size={16} />
      </label>
      <div className="walk-length flex items-center gap-2" aria-live="polite">
        <Footprints size={18} />
        <span>About {distance} m</span><i /><span>{Math.max(1, Math.round(distance / 70))} min walk</span>
      </div>
      <button className="primary-action" onClick={() => onRoute()}><Check size={19} />End route</button>
    </div>
  )
}

export function DetailPanel({ place, record, close, onPick, origin, path, onRoute, fromHere }: DetailsProps) {
  const [Icon, accent] = iconFor(place)
  const entrance = place.category === 'entrances'
  const n = place.number
  const direction = n && (place.site ? 'Food stall' : 'Stall directory')
  const title = direction || (entrance ? 'Entrance' : place.id === 'dining' ? 'Food Court' : place.id === 'sugar' ? 'Refreshments' : 'Attraction')
  return (
    <div className="detail-content">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5" style={{ color: accent }}>
          <Icon size={20} strokeWidth={2.3} />
          <span className="caption">{origin ? 'Walking route' : title}</span>
        </div>
        <button className="round-icon" aria-label="Close information" onClick={close}><X size={18} /></button>
      </div>
      <div className="detail-name flex items-center justify-between">
        <h2 aria-live="polite">{record?.name ?? place.name}</h2>
        {n && !origin && (
          <div className="flex items-center gap-1.5">
            <button className="round-icon" onClick={() => onPick(stalls[n-2])} disabled={n === 1} aria-label="Previous stall"><ArrowLeft size={17} /></button>
            <button className="round-icon" onClick={() => onPick(stalls[n])} disabled={n === stalls.length} aria-label="Next stall"><ArrowRight size={17} /></button>
          </div>
        )}
      </div>
      {origin && path ? <Walk place={place} origin={origin} path={path} onRoute={onRoute} /> : (
        <>
          <div className="place-meta flex flex-wrap items-center">
            <span><MapPin size={16} />{place.location}</span>
            {place.size && <span><Ruler size={16} />{place.size}</span>}
          </div>
          {record?.image && <img className="stall-record-image" src={record.image} alt={record.name} loading="lazy" />}
          {record ? (
            <div className="verified-record">
              <span className="record-category">{record.category}</span>
              <strong>{record.vendor}</strong>
              {record.description && <p>{record.description}</p>}
              {record.menuItems.length > 0 && (
                <section className="record-list" aria-label="Available menu items">
                  <h3>Available menu</h3>
                  {record.menuItems.map(item => (
                    <div className="record-row" key={item.id}>
                      <span>{item.name}</span>
                      <strong>₹{item.price.toLocaleString('en-IN')}</strong>
                    </div>
                  ))}
                </section>
              )}
              {record.offers.length > 0 && (
                <section className="record-list" aria-label="Current offers">
                  <h3>Offers</h3>
                  {record.offers.map(offer => (
                    <div className="record-row" key={offer.id}>
                      <span>{offer.title}</span>
                      <strong>₹{offer.offerPrice.toLocaleString('en-IN')}</strong>
                    </div>
                  ))}
                </section>
              )}
            </div>
          ) : place.number && place.site ? (
            <p className="unmapped-record">
              Physical Stall #{place.number}. Vendor, menu and allocation details have not been verified for this Arena position.
            </p>
          ) : place.number ? (
            <p className="unmapped-record">
              Stall #{place.number} is listed in the directory only; it has no verified physical Arena position.
            </p>
          ) : place.description ? <p>{place.description}</p> : null}
          {place.site && (
            <button type="button" className="primary-action" onClick={() => entrance ? fromHere() : onRoute(gates[0])}>
              <Footprints size={20} strokeWidth={2.2} />
              {entrance ? 'Walk from here' : 'Walking route'}
            </button>
          )}
        </>
      )}
    </div>
  )
}

export function Guide({ close }: { close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog className="guide surface nice-scroll" ref={ref} aria-label="Map guide" onCancel={close}
      onClick={e => { if (e.target === e.currentTarget) close() }}>
      <div>
        <div className="flex items-center justify-between">
          <h2>Map guide</h2>
          <button className="round-icon" aria-label="Close guide" onClick={close}><X size={18} /></button>
        </div>
        <p>Explore the COLOURS 2027 food festival at Aditya University.</p>
        <dl>
          <div><dt><Rotate3d />Rotate</dt><dd>Drag with one finger or the left mouse button in 3D.</dd></div>
          <div><dt><Move />Pan</dt><dd>Drag with two fingers or the right mouse button. In 2D, simply drag.</dd></div>
          <div><dt><ZoomIn />Zoom</dt><dd>Pinch, scroll, or use the + and - buttons. Zoom in to read stall numbers.</dd></div>
          <div><dt><MousePointerClick />Explore</dt><dd>Choose a stall, ride or gate on the map. Press / to search by name or stall number.</dd></div>
          <div><dt><Footprints />Walk</dt><dd>Choose a destination and select Walking route to see a suggested path from an entrance.</dd></div>
        </dl>
        <h3 className="caption">About the layout</h3>
        <p>The Arena layout shows physical positions for stalls 1 to 112. Stalls 113 to 152 are listed in the directory only and have no verified Arena position. Vendor identities are withheld until an approved stall-to-record mapping is available. Walking distances are estimates.</p>
      </div>
    </dialog>
  )
}