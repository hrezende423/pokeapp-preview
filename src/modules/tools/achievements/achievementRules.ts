/**
 * W4-3 Achievements: every one worked out from data the app already holds (owner
 * default 35). Pure, so a suite runs it in Node; the page gathers the saved
 * documents into `SavedData` and the generation's lists into `Scope`.
 *
 * Inputs, all scoped to the selected generation (no selector exception):
 *   - the Collection, teams and Builds of that generation (team-builder document);
 *   - the Progression Guide's ticked badges, per game of the generation;
 *   - the Challenge Tracker's Emerald runs (Gen 3 only: Gen 4 logs differ);
 *   - the Nuzlocke document's runs whose game is in the generation.
 */
import type { Achievement, AchievementRule } from '../../../data/achievements'

export interface SavedEntry {
  generation: number
  speciesId: number
  level: number
  shiny: boolean
  pokerus?: string
  effort?: Record<string, number | undefined>
  ribbons?: string[]
  game: string | null
}

export interface SavedData {
  collection: SavedEntry[]
  teams: { generation: number; memberIds: (string | null)[] }[]
  builds: { generation: number }[]
  /** Badge ids ticked, by game (progression document). */
  badges: Record<string, string[]>
  /** Emerald Challenge Tracker. */
  frontier: { runs: { id: string }[]; battles: { runId: string; result: string }[] }
  nuzlocke: { game: string; status: string }[]
}

export interface Scope {
  generation: number
  /** The games of the generation, by version group name. */
  games: string[]
  /** Species ids of the generation's National range. */
  national: number[]
  /** The generation's default game's regional dex. */
  regional: { label: string; ids: number[] } | null
  /** Ribbon ids earnable in each game of the generation (Gen 3+). */
  earnable: Record<string, string[]>
  defaultGame: string | null
  generationOfGame: (game: string) => number | null
}

export interface AchievementView {
  id: string
  name: string
  how: string
  have: number
  need: number
  done: boolean
}

/** A regional dex per game: PokéAPI's pokedex names. */
export const REGIONAL_DEX: Record<string, { key: string; label: string }> = {
  'red-blue': { key: 'kanto', label: 'Kanto dex' },
  yellow: { key: 'kanto', label: 'Kanto dex' },
  'firered-leafgreen': { key: 'kanto', label: 'Kanto dex' },
  'gold-silver': { key: 'original-johto', label: 'Johto dex' },
  crystal: { key: 'original-johto', label: 'Johto dex' },
  'heartgold-soulsilver': { key: 'updated-johto', label: 'Johto dex' },
  'ruby-sapphire': { key: 'hoenn', label: 'Hoenn dex' },
  emerald: { key: 'hoenn', label: 'Hoenn dex' },
  'diamond-pearl': { key: 'original-sinnoh', label: 'Sinnoh dex' },
  platinum: { key: 'extended-sinnoh', label: 'Sinnoh dex' },
}

const EV_TOTAL_CAP = 510
const sum = (o: Record<string, number | undefined> | undefined) => Object.values(o ?? {}).reduce<number>((a, b) => a + (b ?? 0), 0)

/** The saved data the generation sees, and the numbers the page shows. */
export function facts(data: SavedData, scope: Scope) {
  const g = scope.generation
  const entries = data.collection.filter((e) => e.generation === g)
  const species = new Set(entries.map((e) => e.speciesId))
  const count = (ids: number[]) => ids.filter((id) => species.has(id)).length
  const teams = data.teams.filter((t) => t.generation === g)
  const badgesPerGame = scope.games.map((game) => (data.badges[game] ?? []).length)
  const runs = data.nuzlocke.filter((r) => scope.generationOfGame(r.game) === g)
  const wins = (id: string) => data.frontier.battles.filter((b) => b.runId === id && b.result === 'W').length
  const frontierBest = g === 3 ? Math.max(0, ...data.frontier.runs.map((r) => wins(r.id))) : null
  // Ribbon Master: the entry nearest to every ribbon of its own game.
  let ribbonBest: { earned: number; total: number } | null = null
  if (g >= 3) {
    for (const e of entries) {
      const pool = e.game ? scope.earnable[e.game] : undefined
      if (!pool?.length) continue
      const earned = pool.filter((id) => e.ribbons?.includes(id)).length
      if (!ribbonBest || earned / pool.length > ribbonBest.earned / ribbonBest.total) ribbonBest = { earned, total: pool.length }
    }
    ribbonBest ??= { earned: 0, total: scope.defaultGame ? (scope.earnable[scope.defaultGame]?.length ?? 0) : 0 }
  }
  return {
    entries: entries.length,
    species: species.size,
    national: { have: count(scope.national), need: scope.national.length },
    regional: scope.regional ? { label: scope.regional.label, have: count(scope.regional.ids), need: scope.regional.ids.length } : null,
    shiny: g >= 2 ? entries.filter((e) => e.shiny).length : null,
    pokerus: g >= 2 ? entries.filter((e) => e.pokerus === 'infected' || e.pokerus === 'cured').length : null,
    level100: entries.filter((e) => e.level >= 100).length,
    bestEvs: Math.min(EV_TOTAL_CAP, Math.max(0, ...entries.map((e) => sum(e.effort)))),
    teams: teams.length,
    fullestTeam: Math.max(0, ...teams.map((t) => t.memberIds.filter(Boolean).length)),
    builds: data.builds.filter((b) => b.generation === g).length,
    badges: badgesPerGame.reduce((a, b) => a + b, 0),
    mostBadges: Math.max(0, ...badgesPerGame),
    ribbons: g >= 3 ? entries.reduce((a, e) => a + (e.ribbons?.length ?? 0), 0) : null,
    ribbonEntries: entries.filter((e) => (e.ribbons?.length ?? 0) > 0).length,
    ribbonBest,
    frontierBest,
    nuzlocke: { started: runs.length, completed: runs.filter((r) => r.status === 'completed').length },
  }
}

export type Facts = ReturnType<typeof facts>

/** [have, need from the data] per rule; a record's `target` overrides the need. */
function measure(rule: AchievementRule, f: Facts): [number, number] | null {
  switch (rule) {
    case 'collection-count':
      return [f.entries, 0]
    case 'species-count':
      return [f.species, 0]
    case 'national-dex':
      return [f.national.have, f.national.need]
    case 'regional-dex':
      return f.regional ? [f.regional.have, f.regional.need] : null
    case 'level-100':
      return [f.level100, 0]
    case 'shiny':
      return f.shiny == null ? null : [f.shiny, 0]
    case 'pokerus':
      return f.pokerus == null ? null : [f.pokerus, 0]
    case 'full-evs':
      return [f.bestEvs, 0]
    case 'teams':
      return [f.teams, 0]
    case 'full-team':
      return [f.fullestTeam, 0]
    case 'builds':
      return [f.builds, 0]
    case 'badges':
      return [f.mostBadges, 0]
    case 'ribbon-any':
      return f.ribbons == null ? null : [f.ribbonEntries, 0]
    case 'ribbon-master':
      return f.ribbonBest ? [f.ribbonBest.earned, f.ribbonBest.total] : null
    case 'frontier-streak':
      return f.frontierBest == null ? null : [f.frontierBest, 0]
    case 'nuzlocke-started':
      return [f.nuzlocke.started, 0]
    case 'nuzlocke-completed':
      return [f.nuzlocke.completed, 0]
  }
}

/** Shown in this order (Collection, dex, teams, badges, ribbons, Frontier, Nuzlocke), smaller targets first. */
const RULE_ORDER: AchievementRule[] = ['collection-count', 'species-count', 'national-dex', 'regional-dex', 'level-100', 'shiny', 'pokerus', 'full-evs', 'teams', 'full-team', 'builds', 'badges', 'ribbon-any', 'ribbon-master', 'frontier-streak', 'nuzlocke-started', 'nuzlocke-completed']

/** The generation's achievements. A generation a record does not list has no such achievement. */
export function evaluate(records: Achievement[], f: Facts, generation: number): AchievementView[] {
  const out: AchievementView[] = []
  const sorted = [...records].sort((x, y) => RULE_ORDER.indexOf(x.rule) - RULE_ORDER.indexOf(y.rule) || (x.target ?? 0) - (y.target ?? 0))
  for (const r of sorted) {
    const text = r.allGenerations ? r.all : r.generations?.[String(generation)]
    if (!text) continue
    const m = measure(r.rule, f)
    if (!m) continue
    const need = r.target ?? m[1]
    if (need <= 0) continue
    out.push({ id: r.id, name: text.name, how: text.how, have: Math.min(m[0], need), need, done: m[0] >= need })
  }
  return out
}

/** Nothing saved for this generation: the page shows its empty state. */
export const nothingSaved = (f: Facts) => f.entries + f.teams + f.builds + f.badges + f.nuzlocke.started === 0 && !f.frontierBest
