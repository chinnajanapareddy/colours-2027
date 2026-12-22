import { useEffect, useRef, useState } from 'react'
import { ChevronRight, CornerDownLeft, Search as Magnifier, SearchX, X } from 'lucide-react'
import { allPlaces, landmarks, stalls, type MappedPlace, type Place } from '../venue'
import { iconFor } from './icons'

interface Props {
  origin?: MappedPlace
  onPick: (p: Place) => void
  onOpen: () => void
  onClose: () => void
  open: boolean
}

const suggestions = ['stage','wheel','dining','automobile','main'].map(id => landmarks.find(p => p.id === id)!)

function matches(text: string) {
  const q = text.toLowerCase().replace(/\s+/g, ' ').trim()
  if (!q) return suggestions
  const num = q.match(/^(?:(?:food )?stall\s*(?:no\.?\s*)?)?#?\s*(\d+)$/)
  if (num) {
    const value = String(Number(num[1]))
    return stalls.filter(p => String(p.number).startsWith(value))
  }
  const words = q.replace(/s\b/g, '').split(' ')
  return allPlaces.filter(p => {
    const terms = `${p.name} ${p.tags ?? ''} ${p.category} ${p.site ? p.location : ''}`.toLowerCase()
    return words.every(word => terms.includes(word))
  })
}

export function Search({ origin, onPick, onOpen, onClose, open }: Props) {
  const [value, setValue] = useState('')
  const [current, setCurrent] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const container = useRef<HTMLDivElement>(null)
  const results = matches(value).filter(p => !origin || p.site && p.id !== origin.id)

  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.target instanceof HTMLInputElement || document.querySelector('dialog[open]')) return
      e.preventDefault()
      input.current?.focus()
    }
    document.addEventListener('keydown', handle)
    return () => document.removeEventListener('keydown', handle)
  }, [])

  useEffect(() => {
    if (open) {
      input.current?.focus()
      const pointer = (e: PointerEvent) => {
        if (!container.current?.contains(e.target as Node)) onClose()
      }
      document.addEventListener('pointerdown', pointer)
      return () => document.removeEventListener('pointerdown', pointer)
    }
    setValue('')
    setCurrent(0)
    input.current?.blur()
  }, [open, onClose])

  function step(index: number) {
    if (!results.length) return
    const next = (index + results.length) % results.length
    setCurrent(next)
    document.getElementById(`result-${next}`)?.scrollIntoView({ block: 'nearest' })
  }

  return (
    <div className="search-area" ref={container} role="search">
      <div className={`search-field glass flex items-center ${open ? 'search-focus' : ''}`}>
        <Magnifier size={21} strokeWidth={2.1} aria-hidden="true" />
        <input
          autoComplete="off" spellCheck={false} aria-label="Search stalls and attractions" role="combobox"
          aria-expanded={open} aria-autocomplete="list" aria-controls="search-results"
          aria-activedescendant={open && results.length ? `result-${current}` : undefined}
          ref={input} type="text" enterKeyHint="search" value={value}
          placeholder={origin ? 'Choose a destination' : 'Search stalls or attractions...'}
          onFocus={() => { if (!open) onOpen() }}
          onClick={() => { if (!open) onOpen() }}
          onChange={e => {
            setValue(e.target.value); setCurrent(0)
            const el = document.getElementById('search-results')
            if (el) el.scrollTop = 0
          }}
          onKeyDown={e => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault(); step(current + (e.key === 'ArrowDown' ? 1 : -1))
            }
            if (e.key === 'Enter' && results[current]) {
              e.preventDefault(); onPick(results[current])
            }
          }}
        />
        {open ? (
          <button className="clear-search round-icon" onClick={onClose} aria-label="Close search"><X size={18} /></button>
        ) : <kbd>/</kbd>}
      </div>
      {open && (
        <div className="search-pop surface">
          <div className="caption">
            {origin ? `Walking from ${origin.name}` : value ? 'Search results' : 'Popular places'}
          </div>
          <div className="search-results nice-scroll" id="search-results" role="listbox" aria-label="Places">
            {results.map((p, i) => {
              const [Icon, accent] = iconFor(p)
              return (
                <button key={p.id} role="option" aria-selected={i === current} type="button" id={`result-${i}`}
                  className="result-row flex w-full items-center text-left" tabIndex={-1}
                  onPointerMove={() => setCurrent(i)} onClick={() => onPick(p)}>
                  <Icon size={21} strokeWidth={2} color={accent} aria-hidden="true" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <strong>{p.name}</strong>
                    <small>{p.id === 'dining' ? 'Food Court / Central lawn' : p.location}</small>
                  </span>
                  {i === current ? <CornerDownLeft size={16} /> : <ChevronRight size={16} />}
                </button>
              )
            })}
            {!results.length && <div className="empty-search"><SearchX size={26} /><strong>No places found</strong><span>Try a stall number or attraction name.</span></div>}
          </div>
        </div>
      )}
    </div>
  )
}