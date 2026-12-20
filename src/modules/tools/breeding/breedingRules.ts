import type { Species } from '../../../data'
import { hatchRuleForGame } from '../../../data/hatchSteps'

/**
 * W2-5 Breeding Planner tabs: compatibility, the Egg's species, egg-group
 * bridges and the per-game rules. Pure: species come in from the caller (the
 * generation's list, entrySources.speciesEntries), so a suite can run it in Node.
 *
 * Sources: Bulbapedia "Pokémon breeding", "Egg Group", "Incense"; the steps and
 * Flame Body rows read src/data/hatchSteps.ts (pret, U-2).
 */

export const UNDISCOVERED = 15
export const DITTO_GROUP = 13
export const DITTO_ID = 132
const MALE_ONLY = 0
const FEMALE_ONLY = 8
const GENDERLESS = -1

const canBeMale = (s: Species) => s.gender_rate !== FEMALE_ONLY && s.gender_rate !== GENDERLESS
const canBeFemale = (s: Species) => s.gender_rate !== MALE_ONLY && s.gender_rate !== GENDERLESS
const isDitto = (s: Species) => s.egg_group_ids.includes(DITTO_GROUP)
const isUndiscovered = (s: Species) => s.egg_group_ids.includes(UNDISCOVERED)

/**
 * Babies that hatch only when a parent holds an incense; otherwise the Egg is the
 * next stage (Bulbapedia "Incense"). Gen 3 has the first two; Gen 4 adds seven.
 */
const INCENSE_BABIES: Record<number, { item: string; from: number }> = {
  298: { item: 'Sea Incense', from: 3 },
  360: { item: 'Lax Incense', from: 3 },
  406: { item: 'Rose Incense', from: 4 },
  433: { item: 'Pure Incense', from: 4 },
  438: { item: 'Rock Incense', from: 4 },
  439: { item: 'Odd Incense', from: 4 },
  440: { item: 'Luck Incense', from: 4 },
  446: { item: 'Full Incense', from: 4 },
  458: { item: 'Wave Incense', from: 4 },
}

export interface EggSpecies {
  /** What hatches with no incense held. */
  species: number
  /** The baby that hatches instead when a parent holds the incense. */
  incense?: { species: number; item: string }
}

/** The lowest stage of a species that exists in the generation, and its incense baby. */
export function eggOf(s: Species, byId: Map<number, Species>, generation: number): EggSpecies {
  let base = s
  for (let prev = base.evolves_from_species_id; prev != null; prev = base.evolves_from_species_id) {
    const p = byId.get(prev)
    if (!p) break
    base = p
  }
  const baby = INCENSE_BABIES[base.id]
  if (baby && generation >= baby.from) {
    const next = [...byId.values()].find((x) => x.evolves_from_species_id === base.id)
    if (next) return { species: next.id, incense: { species: base.id, item: baby.item } }
  }
  return { species: base.id }
}

export type Compatibility =
  | { ok: true; why: string; shared: number[]; eggs: EggSpecies[] }
  | { ok: false; why: string; instead?: string }

export function compatibility(
  a: Species,
  b: Species,
  byId: Map<number, Species>,
  generation: number,
): Compatibility {
  if (isUndiscovered(a) || isUndiscovered(b)) {
    const u = isUndiscovered(a) ? a : b
    const next = [...byId.values()].find((x) => x.evolves_from_species_id === u.id)
    return {
      ok: false,
      why: `${u.display_name} is in the Undiscovered group, which never breeds, not even with Ditto.`,
      instead: next && !isUndiscovered(next) ? `${next.display_name} + Ditto` : undefined,
    }
  }
  if (isDitto(a) && isDitto(b)) return { ok: false, why: 'Two Ditto never breed.' }
  if (isDitto(a) || isDitto(b)) {
    const other = isDitto(a) ? b : a
    return {
      ok: true,
      why: `Ditto breeds with any Pokémon outside the Undiscovered group; the Egg is ${other.display_name}’s line.`,
      shared: [DITTO_GROUP],
      eggs: [eggOf(other, byId, generation)],
    }
  }
  const genderless = [a, b].find((s) => s.gender_rate === GENDERLESS)
  if (genderless) {
    return {
      ok: false,
      why: `${genderless.display_name} is genderless: it breeds only with Ditto.`,
      instead: `${genderless.display_name} + Ditto`,
    }
  }
  const pair = (canBeMale(a) && canBeFemale(b)) || (canBeFemale(a) && canBeMale(b))
  if (!pair) {
    const only = a.gender_rate === MALE_ONLY ? 'male' : 'female'
    return { ok: false, why: `Both are only ever ${only}: no pair of opposite genders exists.` }
  }
  const shared = a.egg_group_ids.filter((g) => b.egg_group_ids.includes(g))
  if (shared.length === 0) return { ok: false, why: 'They share no egg group.' }
  // The Egg is the mother's species: whichever of the two can be the female.
  const mothers = [a, b].filter(canBeFemale).filter((s, i, all) => all.findIndex((x) => x.id === s.id) === i)
  return {
    ok: true,
    why: 'They share an egg group, and a male and a female can be paired.',
    shared,
    eggs: mothers.map((m) => eggOf(m, byId, generation)),
  }
}

/** Species in exactly two groups, counted per pair of groups: the links a chain crosses. */
export function eggGroupBridges(species: Species[]): { a: number; b: number; species: number[] }[] {
  const pairs = new Map<string, { a: number; b: number; species: number[] }>()
  for (const s of species) {
    const g = s.egg_group_ids.filter((x) => x !== UNDISCOVERED && x !== DITTO_GROUP)
    if (g.length !== 2) continue
    const [a, b] = [...g].sort((x, y) => x - y)
    const key = `${a}-${b}`
    if (!pairs.has(key)) pairs.set(key, { a, b, species: [] })
    pairs.get(key)!.species.push(s.id)
  }
  return [...pairs.values()].sort((x, y) => y.species.length - x.species.length || x.a - y.a || x.b - y.b)
}

/** The four rule columns of Gen 2-4: which one a game reads. */
export const RULE_COLUMNS = [
  { id: 'gen2', label: 'GSC', games: ['gold-silver', 'crystal'] },
  { id: 'gen3', label: 'RS · FRLG', games: ['ruby-sapphire', 'firered-leafgreen'] },
  { id: 'emerald', label: 'Emerald', games: ['emerald'] },
  { id: 'gen4', label: 'DPPt · HGSS', games: ['diamond-pearl', 'platinum', 'heartgold-soulsilver'] },
] as const

export type RuleColumn = (typeof RULE_COLUMNS)[number]['id']

export const columnOf = (game: string): RuleColumn | null =>
  RULE_COLUMNS.find((c) => (c.games as readonly string[]).includes(game))?.id ?? null

const steps = (game: string) => {
  const r = hatchRuleForGame(game)
  return r ? String(r.stepsPerCycle) : '—'
}
const flameBody = (game: string) => (hatchRuleForGame(game)?.flameBody ? 'Yes' : '—')

/** One row per rule, one value per column (Bulbapedia "Pokémon breeding"; steps from pret). */
export const RULE_ROWS: { label: string; values: Record<RuleColumn, string> }[] = [
  { label: 'Steps per cycle', values: { gen2: steps('crystal'), gen3: steps('ruby-sapphire'), emerald: steps('emerald'), gen4: steps('platinum') } },
  { label: 'Egg moves from', values: { gen2: 'Father', gen3: 'Father', emerald: 'Father', gen4: 'Father' } },
  { label: 'Flame Body halves', values: { gen2: flameBody('crystal'), gen3: flameBody('ruby-sapphire'), emerald: flameBody('emerald'), gen4: flameBody('platinum') } },
  { label: 'Volt Tackle (Light Ball)', values: { gen2: '—', gen3: '—', emerald: 'Yes', gen4: 'Yes' } },
  { label: 'Everstone nature', values: { gen2: '—', gen3: '—', emerald: '50%', gen4: '50%' } },
  { label: 'Incense babies', values: { gen2: '—', gen3: '2', emerald: '2', gen4: '9' } },
  { label: 'Shiny parent odds', values: { gen2: '1 in 64', gen3: '—', emerald: '—', gen4: '—' } },
  { label: 'Masuda method', values: { gen2: '—', gen3: '—', emerald: '—', gen4: '×5' } },
]
