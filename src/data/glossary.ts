import { useEffect, useState } from 'react'
import { dataUrl } from './loader'

/**
 * The Glossary (W4-4): curated terms from scripts/curated/glossary/, built to
 * public/data/curated/glossary.json (precached with the app since W2-2). Loaded on
 * first use and kept for the session, like the trainer partitions.
 *
 * A term's `no` is its place in the id-sorted list (1-based): the number the dex
 * shell and the nav hold. Stable within a deploy; the entity ref is the string id.
 */

export const GLOSSARY_CATEGORIES = [
  'Battle mechanics',
  'Stats & training',
  'Breeding',
  'Status conditions',
  'Move categories',
  'Items',
  'Game terms',
] as const

export type GlossaryCategory = (typeof GLOSSARY_CATEGORIES)[number]

export interface GlossaryTerm {
  no: number
  id: string
  term: string
  category: GlossaryCategory
  definition: string
  source: string
  related: string[]
  allGenerations: boolean
  /** Generation number → its note, or null where the definition holds as written. */
  generations: Record<number, string | null>
}

interface RawTerm {
  id: string
  term: string
  category: GlossaryCategory
  definition: string
  source: string
  related?: string[]
  allGenerations?: true
  generations?: Record<string, { note?: string }>
}

let cache: GlossaryTerm[] | null = null
let pending: Promise<GlossaryTerm[]> | null = null

export function peekGlossary(): GlossaryTerm[] | null {
  return cache
}

export function loadGlossary(): Promise<GlossaryTerm[]> {
  if (cache) return Promise.resolve(cache)
  pending ??= fetch(dataUrl('curated/glossary.json'))
    .then((r) => {
      if (!r.ok) throw new Error(`glossary.json: HTTP ${r.status}`)
      return r.json() as Promise<{ records: RawTerm[] }>
    })
    .then(({ records }) => {
      cache = [...records]
        .sort((a, b) => (a.id < b.id ? -1 : 1))
        .map((r, i) => ({
          no: i + 1,
          id: r.id,
          term: r.term,
          category: r.category,
          definition: r.definition,
          source: r.source,
          related: r.related ?? [],
          allGenerations: r.allGenerations === true,
          generations: Object.fromEntries(
            Object.entries(r.generations ?? {}).map(([g, v]) => [Number(g), v.note ?? null]),
          ),
        }))
      return cache
    })
    .finally(() => {
      pending = null
    })
  return pending
}

export type GlossaryLoad =
  | { status: 'loading' }
  | { status: 'ready'; terms: GlossaryTerm[] }
  | { status: 'error'; message: string }

/** The glossary, loading it when `active` first becomes true. */
export function useGlossary(active = true): GlossaryLoad {
  const [state, setState] = useState<GlossaryLoad>(() =>
    cache ? { status: 'ready', terms: cache } : { status: 'loading' },
  )
  useEffect(() => {
    if (!active || cache) return
    let live = true
    loadGlossary().then(
      (terms) => live && setState({ status: 'ready', terms }),
      (e: unknown) => live && setState({ status: 'error', message: e instanceof Error ? e.message : String(e) }),
    )
    return () => {
      live = false
    }
  }, [active])
  return cache && state.status !== 'ready' ? { status: 'ready', terms: cache } : state
}

/** Whether a term exists in a generation (the selector's scope). */
export function termInGeneration(t: GlossaryTerm, generation: number): boolean {
  return t.allGenerations || t.generations[generation] !== undefined
}

/**
 * The per-generation notes as rows, consecutive generations with the same note
 * merged ("Gen 3–5"). Generations whose definition holds as written show no row.
 */
export function noteRows(t: GlossaryTerm): { from: number; to: number; note: string }[] {
  const rows: { from: number; to: number; note: string }[] = []
  for (const g of Object.keys(t.generations).map(Number).sort((a, b) => a - b)) {
    const note = t.generations[g]
    if (note == null) continue
    const last = rows[rows.length - 1]
    if (last && last.note === note && last.to === g - 1) last.to = g
    else rows.push({ from: g, to: g, note })
  }
  return rows
}
