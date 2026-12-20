import { useEffect, useState } from 'react'
import { dataUrl } from './loader'

/**
 * Achievements (W4-3): curated in scripts/curated/achievements/, built to
 * public/data/curated/achievements.json and precached with the app. Each record
 * names the coded rule that works it out from saved data
 * (src/modules/tools/achievements/achievementRules.ts); nothing is ticked by hand.
 */

export type AchievementRule =
  | 'collection-count'
  | 'species-count'
  | 'national-dex'
  | 'regional-dex'
  | 'level-100'
  | 'shiny'
  | 'pokerus'
  | 'full-evs'
  | 'teams'
  | 'full-team'
  | 'builds'
  | 'badges'
  | 'ribbon-any'
  | 'ribbon-master'
  | 'frontier-streak'
  | 'nuzlocke-started'
  | 'nuzlocke-completed'

export interface AchievementFacts {
  name: string
  how: string
}

export interface Achievement {
  id: string
  rule: AchievementRule
  /** Left out: worked out from the data (a dex size, a game's ribbon count). */
  target?: number
  source: string
  allGenerations?: true
  all?: AchievementFacts
  generations?: Record<string, AchievementFacts>
}

let cache: Achievement[] | null = null
let pending: Promise<Achievement[]> | null = null

export function loadAchievements(): Promise<Achievement[]> {
  if (cache) return Promise.resolve(cache)
  pending ??= fetch(dataUrl('curated/achievements.json'))
    .then((r) => {
      if (!r.ok) throw new Error(`achievements.json: HTTP ${r.status}`)
      return r.json() as Promise<{ records: Achievement[] }>
    })
    .then(({ records }) => (cache = records))
    .finally(() => {
      pending = null
    })
  return pending
}

export function useAchievements(): Achievement[] | null {
  const [data, setData] = useState<Achievement[] | null>(cache)
  useEffect(() => {
    if (cache) return
    let live = true
    loadAchievements().then(
      (r) => live && setData(r),
      () => {},
    )
    return () => {
      live = false
    }
  }, [])
  return data ?? cache
}
