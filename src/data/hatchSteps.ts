/**
 * Egg cycles -> steps, per game, as the pret disassemblies run it.
 *
 * Each game keeps one step counter that fires a "cycle check" every N steps. A
 * check walks the party: an Egg whose remaining cycles (stored in its friendship
 * byte) are not 0 loses one -- two with Flame Body or Magma Armor in the party,
 * where the game has that -- and the first Egg already at 0 hatches.
 *
 * | Games | Steps per cycle | Hatches | Counter | Flame Body | Source |
 * |---|---|---|---|---|---|
 * | GS, Crystal | 256 (`wStepCount` wraps; checks at $80) | when a check takes it TO 0: `cycles` checks | global, never reset: the first check comes 1-256 steps in | no | pokecrystal engine/overworld/events.asm `CountStep`, engine/pokemon/breeding.asm `DoEggStep` |
 * | RS, FRLG | 256 (u8 counter, `++c == 255` wraps) | at a check where it is ALREADY 0: `cycles + 1` checks | reset when the Egg is collected | no | pokeruby/pokefirered src/daycare.c |
 * | Emerald | 256 | `cycles + 1` checks | reset when collected | yes (`GetEggCyclesToSubtract`) | pokeemerald src/daycare.c |
 * | DP, Pt, HGSS | 255 (counter reset to 0 at each check) | `cycles + 1` checks | reset when collected | yes | pokeplatinum src/overlay005/daycare.c, pokeheartgold src/get_egg.c, pokediamond overlay 05 asm |
 *
 * Gen 4 also shortens the cycle to 230 steps on a short list of calendar dates
 * (12 in Platinum, 15 in HGSS; `Daycare_GetEggCycleLength`) unless the clock has
 * been changed. The figure here is the ordinary 255.
 *
 * No eggs in Gen 1 (no breeding) or Colosseum/XD (no Day Care). Gen 5+ is outside
 * the mechanics scope: no rule, so no steps, rather than an unsourced number.
 */

export interface HatchRule {
  stepsPerCycle: number
  /** True when the Egg hatches at the check AFTER the one that reached 0. */
  extraCheck: boolean
  /** Whether a Flame Body / Magma Armor party member takes 2 cycles per check. */
  flameBody: boolean
  /** True when the first check is a full cycle away (counter reset on collection). */
  exact: boolean
}

const GEN2: HatchRule = { stepsPerCycle: 256, extraCheck: false, flameBody: false, exact: false }
const GEN3: HatchRule = { stepsPerCycle: 256, extraCheck: true, flameBody: false, exact: true }
const EMERALD: HatchRule = { ...GEN3, flameBody: true }
const GEN4: HatchRule = { stepsPerCycle: 255, extraCheck: true, flameBody: true, exact: true }

const RULES: Record<string, HatchRule> = {
  'gold-silver': GEN2,
  crystal: GEN2,
  'ruby-sapphire': GEN3,
  'firered-leafgreen': GEN3,
  emerald: EMERALD,
  'diamond-pearl': GEN4,
  platinum: GEN4,
  'heartgold-soulsilver': GEN4,
}

/** The game's rule, or null where Eggs do not hatch or the game is out of scope. */
export function hatchRuleForGame(versionGroup: string | null | undefined): HatchRule | null {
  return (versionGroup && RULES[versionGroup]) || null
}

/**
 * Egg cycles as the species had them in a generation. PokeAPI carries only the
 * current value, and in Gen 1-4 it differs once: Marill and Azumarill took 20
 * cycles in Gen 2 (pokecrystal data/pokemon/base_stats), 10 from Gen 3 on, when
 * Azurill became the baby. Gen 3 (pokeemerald species_info.h) and Gen 4
 * (pokeheartgold personal.json) match PokeAPI for every species.
 */
const GEN2_EGG_CYCLES: Record<number, number> = { 183: 20, 184: 20 }

export function eggCyclesForGeneration(
  species: { id: number; hatch_counter: number | null },
  generation: number,
): number | null {
  if (generation === 2 && GEN2_EGG_CYCLES[species.id] != null) return GEN2_EGG_CYCLES[species.id]
  return species.hatch_counter
}

/** Cycle checks until the Egg hatches. */
function checks(cycles: number, rule: HatchRule, flameBody: boolean): number {
  let left = cycles
  let n = 0
  const sub = flameBody && rule.flameBody ? 2 : 1
  while (left > 0) {
    left -= left >= sub ? sub : 1
    n++
  }
  return rule.extraCheck ? n + 1 : Math.max(n, 1)
}

export interface HatchSteps {
  /** Steps from collecting the Egg (exact rules), or at most (Gen 2). */
  steps: number
  /** True for Gen 2, where the first check can come any time in the first cycle. */
  atMost: boolean
  /** Steps with Flame Body / Magma Armor in the party, where the game has it. */
  flameBody: number | null
}

export function hatchStepsForGame(cycles: number | null, versionGroup: string | null | undefined): HatchSteps | null {
  const rule = hatchRuleForGame(versionGroup)
  if (cycles == null || !rule) return null
  return {
    steps: checks(cycles, rule, false) * rule.stepsPerCycle,
    atMost: !rule.exact,
    flameBody: rule.flameBody ? checks(cycles, rule, true) * rule.stepsPerCycle : null,
  }
}
