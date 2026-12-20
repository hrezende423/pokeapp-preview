import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { GENERATION_RANGES, LATEST_GENERATION, listVersionGroups } from '../../data'
import { ALL_GENERATIONS, VersionGroupContext, type VersionGroupState } from './context'
import { defaultGameOfGeneration } from './games'

/**
 * Default selection: Generation IV, the newest generation the whole app covers
 * (encounters, items and trainers stop there), and the era the old game selector
 * opened on (HeartGold/SoulSilver).
 */
const DEFAULT_GENERATION = 4

/**
 * Two stored values (U-1, owner default 11b, 2026-12-19):
 * - the BASE generation, a saved default set in Settings (localStorage), which
 *   every visit opens on;
 * - this VISIT's pick, from the account menu (sessionStorage): it survives a
 *   reload of the tab, not a new visit.
 * Before Settings existed the account menu's pick was stored in localStorage under
 * the visit key's name; a device that still has it adopts it as its base once.
 * Stored as the select's own value: a generation number, or ALL_GENERATIONS.
 * Anything unreadable or out of range falls back to the default. Every access is
 * wrapped: storage can throw (Safari private mode, policy) and a preference is
 * not worth a blank app.
 */
const VISIT_KEY = 'pokeapp:generation'
const BASE_KEY = 'pokeapp:base-generation'

type Stored = { ok: true; value: number | null } | { ok: false }

function parse(raw: string | null, generations: number[]): Stored {
  if (raw === ALL_GENERATIONS) return { ok: true, value: null }
  const n = Number(raw)
  return raw != null && generations.includes(n) ? { ok: true, value: n } : { ok: false }
}

function readBase(generations: number[]): number | null {
  try {
    const base = parse(localStorage.getItem(BASE_KEY), generations)
    if (base.ok) return base.value
    if (localStorage.getItem(BASE_KEY) == null) {
      const legacy = parse(localStorage.getItem(VISIT_KEY), generations)
      if (legacy.ok) {
        localStorage.setItem(BASE_KEY, legacy.value == null ? ALL_GENERATIONS : String(legacy.value))
        localStorage.removeItem(VISIT_KEY)
        return legacy.value
      }
    }
  } catch {
    /* fall through to the default */
  }
  return DEFAULT_GENERATION
}

function readVisit(generations: number[], base: number | null): number | null {
  try {
    const visit = parse(sessionStorage.getItem(VISIT_KEY), generations)
    if (visit.ok) return visit.value
  } catch {
    /* fall through to the base */
  }
  return base
}

function write(storage: () => Storage, key: string, next: number | null): void {
  try {
    storage().setItem(key, next == null ? ALL_GENERATIONS : String(next))
  } catch {
    /* the selection still works for this session */
  }
}

export function VersionGroupProvider({ children }: { children: ReactNode }) {
  const available = useMemo(() => listVersionGroups(), [])
  const generations = useMemo(
    () => GENERATION_RANGES.map((r) => r.generation).filter((g) => g <= LATEST_GENERATION),
    [],
  )
  const [base, setBase] = useState<number | null>(() => readBase(generations))
  const [selected, setSelected] = useState<number | null>(() => readVisit(generations, base))

  const setGeneration = useCallback((next: number | null) => {
    setSelected(next)
    write(() => sessionStorage, VISIT_KEY, next)
  }, [])

  const setBaseGeneration = useCallback((next: number | null) => {
    setBase(next)
    write(() => localStorage, BASE_KEY, next)
  }, [])

  const value = useMemo<VersionGroupState>(() => {
    if (selected == null) {
      return {
        selectedGeneration: null,
        isAll: true,
        // Newest era in scope, derived from the generation ranges: it is the one
        // reading under which every species in the dex exists.
        generation: LATEST_GENERATION,
        versionGroup: null,
        setGeneration,
        baseGeneration: base,
        setBaseGeneration,
        generations,
        available,
      }
    }
    return {
      selectedGeneration: selected,
      isAll: false,
      generation: selected,
      versionGroup: defaultGameOfGeneration(selected),
      setGeneration,
      baseGeneration: base,
      setBaseGeneration,
      generations,
      available,
    }
  }, [available, base, generations, selected, setBaseGeneration, setGeneration])

  return <VersionGroupContext.Provider value={value}>{children}</VersionGroupContext.Provider>
}
