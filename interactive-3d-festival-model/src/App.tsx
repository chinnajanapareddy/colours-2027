import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { LoaderCircle } from 'lucide-react'
import { FestivalWorld, type View } from './scene/world'
import { BrowsePanel, DetailPanel, Guide } from './ui/Panels'
import { Footer, Modes, ViewControls } from './ui/Controls'
import { Markers, positionMarkers } from './ui/Markers'
import { Search } from './ui/Search'
import { mappedPlaces, type ExploreCategory, type FestivalStallRecord, type MappedPlace, type Place, type Point } from './venue'
import { walkingRoute } from './walking'
import coloursLogo from '../public/colours.png'

type Selection = { place: Place; origin?: MappedPlace; path?: Point[] }
type SheetSnap = 'peek' | 'expanded'
type MapPanel =
  | { kind: 'closed' }
  | { kind: 'category'; category: ExploreCategory; snap: SheetSnap }
  | { kind: 'place'; selection: Selection; snap: SheetSnap }

const sparks = Array.from({ length: 41 }, (_, i) => ({
  left: `${(i * 73.13 + 2) % 100}%`,
  top: `${(i * i * 4.55 + 5.72 * i + 15.88) % 100}%`,
  animationDelay: `${-i * 1.31}s`,
  animationDuration: `${6 + i % 7}s`,
}))

type ArenaAppProps = {
  stallRecords?: ReadonlyMap<number, FestivalStallRecord>
  day?: boolean
  setDay?: (day: boolean) => void
  locationId?: string | null
  onClearLocation?: () => void
}

export default function App({
  stallRecords = new Map<number, FestivalStallRecord>(),
  day: controlledDay,
  setDay: onSetDay,
  locationId,
  onClearLocation,
}: ArenaAppProps) {
  const root = useRef<HTMLElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const world = useRef<FestivalWorld | null>(null)
  const layer = useRef<HTMLDivElement>(null)
  const compass = useRef<HTMLSpanElement>(null)
  const [ready, setReady] = useState(false)
  const [available, setAvailable] = useState(true)
  const [flat, setFlat] = useState(false)
  const [localDay, setLocalDay] = useState(true)
  const day = controlledDay ?? localDay
  const setDay = (nextDay: boolean) => onSetDay ? onSetDay(nextDay) : setLocalDay(nextDay)
  const [labels, setLabels] = useState(true)
  const [guide, setGuide] = useState(false)
  const [searching, setSearching] = useState(false)
  const [routeStart, setRouteStart] = useState<MappedPlace>()
  const [panel, setPanel] = useState<MapPanel>({ kind: 'closed' })
  const [hover, setHover] = useState<MappedPlace>()
  const [error, setError] = useState<string | null>(null)
  const [mapLinkMessage, setMapLinkMessage] = useState<string | null>(null)
  const lastLinkedLocation = useRef<string | null>(null)
  const sheetPointerStart = useRef<number | null>(null)
  const ignoreSheetClick = useRef(false)
  const active = panel.kind === 'place' ? panel.selection : undefined

  const closeSearch = useCallback(() => {
    setSearching(false)
    setRouteStart(undefined)
  }, [])

  const closePanel = useCallback((resetCamera = false) => {
    closeSearch()
    setPanel({ kind: 'closed' })
    world.current?.select(undefined, undefined, resetCamera)
    if (lastLinkedLocation.current) {
      lastLinkedLocation.current = null
      onClearLocation?.()
    }
  }, [closeSearch, onClearLocation])

  const show = useCallback((place?: Place, origin?: MappedPlace, reset = false) => {
    closeSearch()
    const path = place?.site && origin ? walkingRoute(origin, place as MappedPlace) : undefined
    setPanel(place
      ? { kind: 'place', selection: { place, path, origin }, snap: 'expanded' }
      : { kind: 'closed' })
    world.current?.select(place, path, reset || (!!place && !place.site))
  }, [closeSearch])

  const reset = useCallback(() => closePanel(true), [closePanel])
  const linkedPlace = locationId ? mappedPlaces.find((place) => place.id === locationId) : undefined

  function browse(next?: ExploreCategory) {
    if (!next) { closePanel(); return }
    if (panel.kind === 'category' && panel.category === next) { closePanel(); return }
    closeSearch()
    setPanel({ kind: 'category', category: next, snap: 'peek' })
    world.current?.select(undefined, undefined, false)
  }

  function handleSheetPointerDown(event: ReactPointerEvent<HTMLButtonElement>) {
    sheetPointerStart.current = event.clientY
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function handleSheetPointerUp(event: ReactPointerEvent<HTMLButtonElement>) {
    const start = sheetPointerStart.current
    sheetPointerStart.current = null
    if (start === null || panel.kind === 'closed') return
    const delta = event.clientY - start
    if (Math.abs(delta) < 32) return
    ignoreSheetClick.current = true
    window.setTimeout(() => { ignoreSheetClick.current = false }, 350)
    if (delta < 0) {
      setPanel(current => current.kind === 'closed' ? current : { ...current, snap: 'expanded' })
    } else if (panel.snap === 'expanded') {
      setPanel(current => current.kind === 'closed' ? current : { ...current, snap: 'peek' })
    } else {
      closePanel()
    }
  }

  function toggleSheetSnap() {
    if (ignoreSheetClick.current) {
      ignoreSheetClick.current = false
      return
    }
    setPanel(current => current.kind === 'closed' ? current : {
      ...current,
      snap: current.snap === 'peek' ? 'expanded' : 'peek',
    })
  }

  function changeView(next: boolean) {
    if (flat === next) return
    setFlat(next)
    world.current?.rig.toggleFlat(next)
  }

  useEffect(() => {
    const drawPins = (v: View) => {
      if (layer.current) positionMarkers(layer.current, compass.current, v)
    }
    // Let the UI paint before the first WebGL frame. Also avoids building twice in strict mode.
    const frame = requestAnimationFrame(() => {
      if (!canvas.current) return
      try {
        const map = new FestivalWorld(canvas.current, { pick: show, hover: setHover, move: drawPins })
        world.current = map
        if (!map.has3D) { setAvailable(false); setFlat(true) }
        setReady(true)
      } catch (sceneError) {
        console.error('Arena festival map failed to initialize.', sceneError)
        setError('The Arena map could not be initialized. Refresh the page to try again.')
      }
    })
    return () => {
      cancelAnimationFrame(frame)
      world.current?.dispose()
      world.current = null
    }
  }, [show])

  useLayoutEffect(() => { world.current?.refresh() }, [labels, hover, panel, ready, flat])
  useEffect(() => { world.current?.setDay(day) }, [day, ready])

  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (guide || event.metaKey || event.ctrlKey || event.altKey) return
      if (event.key === 'Escape') {
        if (searching) closeSearch()
        else if (panel.kind !== 'closed') closePanel()
      }
      if (searching || event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) return
      if (event.key === '+' || event.key === '=') world.current?.rig.magnify(1.4)
      if (event.key === '-') world.current?.rig.magnify(1/1.4)
      if (event.key === 'Home') reset()
      if (event.key === '?') setGuide(true)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [closePanel, closeSearch, guide, panel, reset, searching])

  useEffect(() => {
    if (!locationId) {
      if (lastLinkedLocation.current) {
        lastLinkedLocation.current = null
        setMapLinkMessage(null)
        setPanel({ kind: 'closed' })
        world.current?.select(undefined, undefined, true)
      }
      return
    }

    lastLinkedLocation.current = locationId
    if (!linkedPlace) {
      setMapLinkMessage('This location is not present in the verified festival map. No place was highlighted.')
      if (ready) {
        setPanel({ kind: 'closed' })
        world.current?.select(undefined, undefined, true)
      }
      return
    }

    if (ready) {
      setMapLinkMessage(null)
      show(linkedPlace, undefined, true)
    }
  }, [linkedPlace, locationId, ready, show])

  const footerCategory: ExploreCategory | undefined = panel.kind === 'category'
    ? panel.category
    : panel.kind === 'place' ? panel.selection.place.category : undefined

  return (
    <section ref={root} aria-label="Interactive festival grounds" className={`festival relative isolate h-full w-full overflow-hidden${day ? ' day' : ''}${ready ? ' ready' : ''}${active ? ' showing-place' : ''}${panel.kind === 'category' ? ' browsing' : ''}${panel.kind !== 'closed' ? ' has-map-panel' : ''}`}>
      <div className="backdrop" aria-hidden="true">
        <div className="daylight" />
        {sparks.map((style, i) => <span key={i} style={style} />)}
      </div>
      <canvas className="world absolute inset-0 h-full w-full" aria-label="Interactive COLOURS 2027 festival grounds" ref={canvas} />
      <div className="map-vignette" aria-hidden="true" />
      {!ready && !error && <div className="loading flex items-center gap-2" role="status"><LoaderCircle size={19} className="animate-spin" />Lighting the festival...</div>}
      {error && <div className="loading scene-error" role="alert">{error}</div>}
      {mapLinkMessage && (
        <div className="absolute left-1/2 top-20 z-50 flex max-w-[min(90vw,34rem)] -translate-x-1/2 items-center gap-3 rounded-2xl border border-white/50 bg-[#241A16]/90 px-4 py-3 text-sm font-semibold text-white shadow-xl" role="status">
          <span>{mapLinkMessage}</span>
          <button type="button" className="shrink-0 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-bold" onClick={reset}>Reset map</button>
        </div>
      )}
      <div className="map-pins absolute inset-0" ref={layer}>
        <Markers labels={labels} selected={active?.place} hover={hover} origin={active?.origin} onPick={p => show(p)} />
      </div>
      <header>
        <h1>
          <button className="brand" onClick={reset} title="Back to overview">
            <img draggable={false} src={coloursLogo} alt="COLOURS 2027" />
            <span>Festival Map · Aditya University</span>
          </button>
        </h1>
        <Search
          open={searching} origin={routeStart} onOpen={() => { closePanel(); setSearching(true) }}
          onClose={closeSearch} onPick={p => show(p, routeStart)} />
        <Modes flat={flat} day={day} setDay={setDay} setFlat={changeView} available={available} />
      </header>
      {!available && <div className="fallback-notice" role="status">2D map. Enable WebGL 2 to explore in 3D.</div>}
      <ViewControls compass={compass} fullscreenTarget={root} north={() => world.current?.rig.north()} reset={reset} zoom={factor => world.current?.rig.magnify(factor)} />
      {panel.kind !== 'closed' && (
        <aside
          className={`map-info-sheet panel surface ${panel.kind === 'category' ? 'browse' : 'detail'}`}
          data-sheet-kind={panel.kind}
          data-sheet-state={panel.snap}
          aria-label={panel.kind === 'category' ? 'Map category results' : 'Place information'}
        >
          <button
            type="button"
            className="map-sheet-handle"
            aria-label={panel.snap === 'peek' ? 'Expand map panel' : 'Collapse map panel'}
            aria-expanded={panel.snap === 'expanded'}
            onPointerDown={handleSheetPointerDown}
            onPointerUp={handleSheetPointerUp}
            onPointerCancel={() => { sheetPointerStart.current = null }}
            onClick={toggleSheetSnap}
          >
            <span />
          </button>
          {panel.kind === 'category' ? (
            <BrowsePanel category={panel.category} onPick={p => show(p)} close={() => closePanel()} />
          ) : (
            <DetailPanel
              {...panel.selection}
              record={panel.selection.place.site && panel.selection.place.number ? stallRecords.get(panel.selection.place.number) : undefined}
              close={() => closePanel()}
              onPick={p => show(p)}
              onRoute={from => show(panel.selection.place, from)}
              fromHere={() => { setRouteStart(panel.selection.place as MappedPlace); setSearching(true) }}
            />
          )}
        </aside>
      )}
      <Footer category={footerCategory} browse={browse} labels={labels} onLabels={() => setLabels(!labels)} onGuide={() => setGuide(true)} />
      {guide && <Guide close={() => setGuide(false)} />}
    </section>
  )
}