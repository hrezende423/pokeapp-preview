import { useEffect, useState } from 'react'
import { dataUrl } from './loader'

/**
 * Ribbons (W4-2): curated from Bulbapedia's "List of Ribbons in the games"
 * (scripts/curated/ribbons/), built to public/data/curated/ribbons.json and
 * precached with the app. Loaded on first use, kept for the session.
 *
 * A ribbon is EARNABLE in a game when that game is in its generation's `games`;
 * everything else that exists in the generation (event ribbons, ribbons carried
 * over from another game) is listed but not counted (owner default 28).
 */

export type RibbonGroup = 'league' | 'contest' | 'tower' | 'memorial' | 'event'
export type Contest = 'cool' | 'beauty' | 'cute' | 'smart' | 'tough'

export interface Ribbon {
  id: string
  group: RibbonGroup
  contest?: Contest
  introduced: number
  source: string
  generations: Record<string, { name: string; how: string; games?: string[] }>
}

let cache: Ribbon[] | null = null
let pending: Promise<Ribbon[]> | null = null

export function loadRibbons(): Promise<Ribbon[]> {
  if (cache) return Promise.resolve(cache)
  pending ??= fetch(dataUrl('curated/ribbons.json'))
    .then((r) => {
      if (!r.ok) throw new Error(`ribbons.json: HTTP ${r.status}`)
      return r.json() as Promise<{ records: Ribbon[] }>
    })
    .then(({ records }) => (cache = records))
    .finally(() => {
      pending = null
    })
  return pending
}

export function useRibbons(active = true): Ribbon[] | null {
  const [data, setData] = useState<Ribbon[] | null>(cache)
  useEffect(() => {
    if (!active || cache) return
    let live = true
    loadRibbons().then(
      (r) => live && setData(r),
      () => {},
    )
    return () => {
      live = false
    }
  }, [active])
  return data ?? cache
}

/** Ribbons exist from Gen 3. */
export const RIBBONS_FROM_GENERATION = 3

export interface RibbonView {
  id: string
  name: string
  how: string
  group: RibbonGroup
  contest?: Contest
}

/** For one game of one generation: what can be earned there, and what is only listed. */
export function ribbonsForGame(all: Ribbon[], generation: number, game: string): { earnable: RibbonView[]; other: RibbonView[] } {
  const earnable: RibbonView[] = []
  const other: RibbonView[] = []
  for (const r of all) {
    const g = r.generations[String(generation)]
    if (!g) continue
    const view = { id: r.id, name: g.name, how: g.how, group: r.group, contest: r.contest }
    if (g.games?.includes(game)) earnable.push(view)
    else other.push(view)
  }
  return { earnable, other }
}

/** Ribbon Master progress: earned ÷ obtainable in the entry's game. */
export function ribbonProgress(all: Ribbon[], generation: number, game: string | null, earned: string[]) {
  if (generation < RIBBONS_FROM_GENERATION || !game) return null
  const { earnable } = ribbonsForGame(all, generation, game)
  const have = new Set(earned)
  return { earned: earnable.filter((r) => have.has(r.id)).length, total: earnable.length }
}
