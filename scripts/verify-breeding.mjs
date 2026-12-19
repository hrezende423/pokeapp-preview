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

console.log(`\n${failures.length ? `FAIL: ${failures.length}` : 'PASS'}`)
if (failures.length) {
  for (const f of failures) console.log(`  - ${f}`)
  process.exit(1)
}
