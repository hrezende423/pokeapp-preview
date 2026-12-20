/**
 * verify:breeding -- breeding mechanics, browser-free.
 *
 * Section 1 (U-2): egg cycles -> steps per game (src/data/hatchSteps.ts), every
 * expected value worked by hand from the pret routines cited in that file:
 *   Gen 2  256 steps per cycle, hatches when a check takes it to 0: cycles x 256 at most
 *   Gen 3  256 per cycle, hatches at the check after 0: (cycles + 1) x 256
 *   Gen 4  255 per cycle, same: (cycles + 1) x 255
 *   Flame Body / Magma Armor (Emerald, Gen 4): 2 cycles per check, 1 when 1 is left.
 *
 * The on-screen values are asserted in verify:species-page and verify:tools.
 */
import { importTs } from './lib/tsModule.mjs'

const failures = []
const hr = (t) => console.log(`\n${'='.repeat(78)}\n${t}\n${'='.repeat(78)}`)
function check(label, ok, detail = '') {
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? `  ${detail}` : ''}`)
  if (!ok) failures.push(label)
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

const H = await importTs('src/data/hatchSteps.ts')

hr('1. HATCH STEPS PER GAME (U-2)')
{
  // [game, cycles, steps, atMost, flameBody]
  const CASES = [
    ['gold-silver', 20, 5120, true, null],
    ['crystal', 20, 5120, true, null],
    ['crystal', 5, 1280, true, null],
    ['ruby-sapphire', 20, 5376, false, null],
    ['firered-leafgreen', 20, 5376, false, null],
    ['emerald', 20, 5376, false, 2816],
    ['emerald', 5, 1536, false, 1024],
    ['diamond-pearl', 20, 5355, false, 2805],
    ['platinum', 40, 10455, false, 5355],
    ['heartgold-soulsilver', 20, 5355, false, 2805],
    ['heartgold-soulsilver', 5, 1530, false, 1020],
    ['heartgold-soulsilver', 1, 510, false, 510],
  ]
  for (const [game, cycles, steps, atMost, flameBody] of CASES) {
    const got = H.hatchStepsForGame(cycles, game)
    check(
      `${game}: ${cycles} cycles -> ${atMost ? 'up to ' : ''}${steps} steps${flameBody ? `, ${flameBody} with Flame Body` : ''}`,
      same(got, { steps, atMost, flameBody }),
      JSON.stringify(got),
    )
  }
  for (const game of ['red-blue', 'yellow', 'colosseum', 'xd', 'black-white', 'scarlet-violet', null]) {
    check(`${game}: no rule, no steps`, H.hatchStepsForGame(20, game) === null)
  }
  check('no cycles, no steps', H.hatchStepsForGame(null, 'platinum') === null)

  const marill = { id: 183, hatch_counter: 10 }
  const azumarill = { id: 184, hatch_counter: 10 }
  const bulbasaur = { id: 1, hatch_counter: 20 }
  check('Marill takes 20 cycles in Gen 2 (pokecrystal base stats)', H.eggCyclesForGeneration(marill, 2) === 20)
  check('Azumarill takes 20 cycles in Gen 2', H.eggCyclesForGeneration(azumarill, 2) === 20)
  check('Marill takes 10 cycles from Gen 3 (pokeemerald species_info)', H.eggCyclesForGeneration(marill, 3) === 10)
  check('other species read PokeAPI unchanged', H.eggCyclesForGeneration(bulbasaur, 2) === 20)
}

hr('2. BREEDING PLANNER TABS (W2-5): compatibility, the Egg, bridges, rules')
{
  const R = await importTs('src/modules/tools/breeding/breedingRules.ts')
  // Minimal species, with the bundle's ids and fields (egg groups: 1 Monster, 2 Water 1, 5 Field, 6 Fairy, 13 Ditto, 14 Dragon, 15 Undiscovered).
  const sp = (id, display_name, gender_rate, egg_group_ids, evolves_from_species_id = null) => ({ id, display_name, gender_rate, egg_group_ids, evolves_from_species_id })
  const list = [
    sp(4, 'Charmander', 1, [1, 14]), sp(5, 'Charmeleon', 1, [1, 14], 4),
    sp(7, 'Squirtle', 1, [1, 2]),
    sp(81, 'Magnemite', -1, [10]), sp(25, 'Pikachu', 4, [5, 6], 172), sp(172, 'Pichu', 4, [15]),
    sp(132, 'Ditto', -1, [13]), sp(128, 'Tauros', 0, [5]), sp(106, 'Hitmonlee', 0, [8]), sp(107, 'Hitmonchan', 0, [8]),
    sp(298, 'Azurill', 6, [15]), sp(183, 'Marill', 4, [2, 6], 298),
  ]
  const byId = new Map(list.map((s) => [s.id, s]))
  const g = (id) => byId.get(id)
  const c1 = R.compatibility(g(4), g(7), byId, 4)
  check('Charmander + Squirtle: compatible, they share Monster', c1.ok && same(c1.shared, [1]))
  check('…and the Egg is the mother’s line: Charmander or Squirtle', c1.ok && same(c1.eggs.map((e) => e.species), [4, 7]))
  check('Charmeleon as the mother lays Charmander (lowest stage)', R.compatibility(g(5), g(7), byId, 4).eggs?.[0].species === 4)
  const c2 = R.compatibility(g(81), g(25), byId, 4)
  check('Magnemite + Pikachu: genderless breeds only with Ditto', !c2.ok && /genderless/.test(c2.why) && c2.instead === 'Magnemite + Ditto')
  const c3 = R.compatibility(g(172), g(132), byId, 4)
  check('Pichu + Ditto: Undiscovered never breeds; Pikachu does', !c3.ok && /Undiscovered/.test(c3.why) && c3.instead === 'Pikachu + Ditto')
  check('Pikachu + Ditto: the Egg is Pichu', R.compatibility(g(25), g(132), byId, 4).eggs?.[0].species === 172)
  check('Ditto + Ditto: never', !R.compatibility(g(132), g(132), byId, 4).ok)
  check('Tauros + Ditto: compatible (a male-only line breeds with Ditto)', R.compatibility(g(128), g(132), byId, 4).ok)
  const c4 = R.compatibility(g(106), g(107), byId, 4)
  check('Hitmonlee + Hitmonchan: both only male, not compatible', !c4.ok && /male/.test(c4.why))
  const az3 = R.eggOf(g(183), byId, 3)
  check('Gen 3: a Marill mother lays Marill, Azurill only with Sea Incense', az3.species === 183 && az3.incense?.species === 298 && az3.incense.item === 'Sea Incense')
  check('Gen 2 has no incense rule: Marill lays… its lowest stage in the list (Azurill absent in Gen 2 lists)', R.eggOf(g(183), new Map([[183, g(183)]]), 2).species === 183)
  const bridges = R.eggGroupBridges(list)
  check('bridges: Monster–Water 1 is one species (Squirtle), Field–Fairy one (Pikachu)', bridges.some((b) => b.a === 1 && b.b === 2 && same(b.species, [7])) && bridges.some((b) => b.a === 5 && b.b === 6 && same(b.species, [25])))
  check('bridges skip Ditto and Undiscovered', !bridges.some((b) => [13, 15].includes(b.a) || [13, 15].includes(b.b)))
  const steps = R.RULE_ROWS.find((r) => r.label === 'Steps per cycle').values
  check('rules: steps per cycle read the pret table (256, 256, 256, 255)', same([steps.gen2, steps.gen3, steps.emerald, steps.gen4], ['256', '256', '256', '255']))
  const fb = R.RULE_ROWS.find((r) => r.label === 'Flame Body halves').values
  check('rules: Flame Body only from Emerald', same([fb.gen2, fb.gen3, fb.emerald, fb.gen4], ['—', '—', 'Yes', 'Yes']))
  check('rules: each game finds its column', R.columnOf('crystal') === 'gen2' && R.columnOf('firered-leafgreen') === 'gen3' && R.columnOf('emerald') === 'emerald' && R.columnOf('heartgold-soulsilver') === 'gen4' && R.columnOf('red-blue') === null)
}

console.log(`\n${failures.length ? `FAIL: ${failures.length}` : 'PASS'}`)
if (failures.length) {
  for (const f of failures) console.log(`  - ${f}`)
  process.exit(1)
}
