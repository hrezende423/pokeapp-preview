import type { StatKey, StatNumbers } from '../../team-builder/statMath'

/**
 * W4-1 Training: what each defeat and vitamin adds to a Pokémon's effort, by
 * generation. Pure, so verify-training runs it in Node.
 *
 * Sources: Bulbapedia "Effort values" (Stat Exp, EV yields, Pokérus, Macho Brace,
 * Power items) and "Vitamin".
 * - Gen 1–2, Stat Exp: a defeat adds the defeated species' base stats (Gen 2's
 *   Special takes its base Sp. Atk); Pokérus doubles it; cap 65,535 a stat.
 *   A vitamin adds 2,560 while the stat is under 25,600.
 * - Gen 3–4, EVs: a defeat adds the species' EV yield; a Power item (Gen 4) adds
 *   4 to its stat before doubling; Macho Brace and Pokérus each double. The app
 *   stores 252 a stat (the last 3 of the games' 255 do nothing at level 100) and
 *   510 in all. A vitamin adds 10 while the stat is under 100.
 * Exp. Share is left out of V1 (owner default 26).
 */

export type HeldItem =
  | 'none'
  | 'macho-brace'
  | 'power-weight'
  | 'power-bracer'
  | 'power-belt'
  | 'power-lens'
  | 'power-band'
  | 'power-anklet'

export const POWER_ITEM_STAT: Record<Exclude<HeldItem, 'none' | 'macho-brace'>, StatKey> = {
  'power-weight': 'hp',
  'power-bracer': 'attack',
  'power-belt': 'defense',
  'power-lens': 'special-attack',
  'power-band': 'special-defense',
  'power-anklet': 'speed',
}

/** Which held items act on effort in a generation. */
export function heldItemsFor(generation: number): HeldItem[] {
  if (generation <= 2) return ['none']
  if (generation === 3) return ['none', 'macho-brace']
  return ['none', 'macho-brace', 'power-weight', 'power-bracer', 'power-belt', 'power-lens', 'power-band', 'power-anklet']
}

export const VITAMINS = [
  { id: 'hp-up', label: 'HP Up', stat: 'hp' },
  { id: 'protein', label: 'Protein', stat: 'attack' },
  { id: 'iron', label: 'Iron', stat: 'defense' },
  { id: 'calcium', label: 'Calcium', stat: 'special-attack' },
  { id: 'zinc', label: 'Zinc', stat: 'special-defense' },
  { id: 'carbos', label: 'Carbos', stat: 'speed' },
] as const

export type VitaminId = (typeof VITAMINS)[number]['id']

/** The effort keys of a generation: Gen 1–2 have one Special. */
export const effortKeys = (generation: number): StatKey[] =>
  generation <= 2
    ? ['hp', 'attack', 'defense', 'speed', 'special']
    : ['hp', 'attack', 'defense', 'special-attack', 'special-defense', 'speed']

export const statCap = (generation: number) => (generation <= 2 ? 65535 : 252)
export const totalCap = (generation: number) => (generation <= 2 ? Infinity : 510)

/** The vitamins of a generation, keyed to its stats (no Zinc before Gen 3; Calcium is Special in Gen 1–2). */
export function vitaminsFor(generation: number) {
  return VITAMINS.filter((v) => generation >= 3 || v.id !== 'zinc').map((v) => ({
    ...v,
    stat: (generation <= 2 && v.id === 'calcium' ? 'special' : v.stat) as StatKey,
  }))
}

export interface Defeated {
  /** Base stats by key (Gen 1–2 use them), from the generation's own values. */
  base: StatNumbers
  /** EV yield by key (Gen 3+). */
  yield: StatNumbers
}

export type TrainingEvent =
  | { kind: 'defeat'; speciesId: number; count: number }
  | { kind: 'vitamin'; vitamin: VitaminId; count: number }

export interface Mods {
  pokerus: boolean
  item: HeldItem
}

/** What ONE defeat adds, before any cap. */
export function defeatGain(generation: number, d: Defeated, mods: Mods): StatNumbers {
  const out: StatNumbers = {}
  for (const k of effortKeys(generation)) {
    let g: number
    if (generation <= 2) {
      g = k === 'special' && generation === 2 ? (d.base['special-attack'] ?? 0) : (d.base[k] ?? 0)
    } else {
      g = d.yield[k] ?? 0
      const power = mods.item in POWER_ITEM_STAT ? POWER_ITEM_STAT[mods.item as keyof typeof POWER_ITEM_STAT] : null
      if (power === k) g += 4
      if (mods.item === 'macho-brace') g *= 2
    }
    if (mods.pokerus) g *= 2
    if (g) out[k] = g
  }
  return out
}

/** Add a gain under the caps: a stat stops at its cap, and Gen 3+ at 510 in all, stat by stat in order. */
function addCapped(generation: number, now: StatNumbers, gain: StatNumbers): StatNumbers {
  const next = { ...now }
  let total = effortKeys(generation).reduce((s, k) => s + (next[k] ?? 0), 0)
  for (const k of effortKeys(generation)) {
    const g = gain[k] ?? 0
    if (!g) continue
    const room = Math.min(statCap(generation) - (next[k] ?? 0), totalCap(generation) - total)
    const add = Math.max(0, Math.min(g, room))
    next[k] = (next[k] ?? 0) + add
    total += add
  }
  return next
}

/** A vitamin's gain on the current spread, or null when it would do nothing. */
export function vitaminGain(generation: number, vitamin: VitaminId, now: StatNumbers): StatNumbers | null {
  const v = vitaminsFor(generation).find((x) => x.id === vitamin)
  if (!v) return null
  const cur = now[v.stat] ?? 0
  if (generation <= 2) return cur < 25600 ? { [v.stat]: 2560 } : null
  if (cur >= 100) return null
  return { [v.stat]: Math.min(10, 100 - cur) }
}

/** Replay a session on the entry's stored effort: the "Now" row. */
export function replay(
  generation: number,
  start: StatNumbers,
  events: TrainingEvent[],
  defeated: (speciesId: number) => Defeated | null,
  mods: Mods,
): StatNumbers {
  let now: StatNumbers = {}
  for (const k of effortKeys(generation)) now[k] = start[k] ?? 0
  for (const e of events) {
    for (let i = 0; i < e.count; i++) {
      if (e.kind === 'defeat') {
        const d = defeated(e.speciesId)
        if (d) now = addCapped(generation, now, defeatGain(generation, d, mods))
      } else {
        const g = vitaminGain(generation, e.vitamin, now)
        if (g) now = addCapped(generation, now, g)
      }
    }
  }
  return now
}

/** How many more of one defeat reach every target stat the defeat feeds, or null if it feeds none still short. */
export function defeatsToTarget(generation: number, now: StatNumbers, target: StatNumbers, gain: StatNumbers): number | null {
  let need = 0
  for (const k of effortKeys(generation)) {
    const g = gain[k] ?? 0
    const left = Math.max(0, (target[k] ?? 0) - (now[k] ?? 0))
    if (g > 0 && left > 0) need = Math.max(need, Math.ceil(left / g))
  }
  return need > 0 ? need : null
}
