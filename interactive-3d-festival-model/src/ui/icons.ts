import {
  CarFront, CupSoda, FerrisWheel, Gamepad2, LogIn, MapPinOff, Music, Ship, Store,
  Utensils, type LucideIcon,
} from 'lucide-react'
import type { Category, Place } from '../venue'

export const categories: Category[] = ['stalls', 'attractions', 'dining', 'entrances']
export const categoryIcons: Record<Category, LucideIcon> = {
  stalls: Store, attractions: FerrisWheel, dining: Utensils, entrances: LogIn,
}
export const categoryColor: Record<Category, string> = {
  stalls: 'var(--primary)', attractions: 'var(--accent-orange)', dining: 'var(--accent-gold)', entrances: 'var(--primary-dark)',
}

const icons: Record<string, [LucideIcon, string]> = {
  stage: [Music, 'var(--primary)'],
  automobile: [CarFront, 'var(--accent-orange)'],
  wheel: [FerrisWheel, 'var(--accent-gold)'],
  toe: [Gamepad2, 'var(--primary)'],
  columbus: [Ship, 'var(--accent-orange)'],
  dining: [Utensils, 'var(--accent-gold)'],
  sugar: [CupSoda, 'var(--accent-orange)'],
}

export function iconFor(p: Place): [LucideIcon, string] {
  if (!p.site) return [MapPinOff, 'var(--text-secondary)']
  return icons[p.id] ?? [categoryIcons[p.category], categoryColor[p.category]]
}