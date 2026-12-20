/**
 * W4-1 Training (mockup public/mockups/training.html, approved 2026-12-19).
 *
 * Done when:
 *   1. the maths match hand-worked values per generation: Stat Exp from base
 *      stats (Gen 2 Special = base Sp. Atk), EV yields, Pokérus ×2, Macho Brace
 *      ×2, Power items +4 before doubling, caps (65,535; 252 and 510), vitamins
 *      (2,560 under 25,600; 10 up to 100);
 *   2. the Tools line that was the "Training and Optimization" stub opens Training;
 *   3. defeats and vitamins add up on screen, Undo takes one back, the session
 *      survives a reload (its own saved document), and Save writes the entry's
 *      effort and clears the session;
 *   4. 390 px: nothing sideways; no console errors.
 *
 * Usage: node scripts/verify-training.mjs
 */

import { chromium } from 'playwright'
import { startDevServer } from './lib/devServer.mjs'
import { selectGeneration } from './lib/controls.mjs'
import { goToPage } from './lib/nav.mjs'
import { importTs } from './lib/tsModule.mjs'

const PORT = 4216
const failures = []
let checks = 0
const log = (...a) => console.log(...a)
const hr = (t) => log(`\n${'='.repeat(78)}\n${t}\n${'='.repeat(78)}`)
function check(label, ok, detail = '') {
  checks++
  log(`  ${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? `  ${detail}` : ''}`)
  if (!ok) failures.push(label)
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

hr('1. THE MATHS (browser-free)')
{
  const T = await importTs('src/modules/tools/training/trainingMath.ts')
  const none = { pokerus: false, item: 'none' }
  // Ponyta: EV yield 1 Speed; base 50/85/55/65/65/90 (Gen 2+: SpA 65).
  const ponyta = { base: { hp: 50, attack: 85, defense: 55, 'special-attack': 65, 'special-defense': 65, speed: 90, special: 65 }, yield: { speed: 1 } }
  check('Gen 4: Ponyta gives 1 Speed EV', same(T.defeatGain(4, ponyta, none), { speed: 1 }))
  check('Gen 4: with a Power Anklet and Pokérus, (1 + 4) × 2 = 10', same(T.defeatGain(4, ponyta, { pokerus: true, item: 'power-anklet' }), { speed: 10 }))
  check('Gen 4: a Power Bracer adds 4 Attack to a Speed yield', same(T.defeatGain(4, ponyta, { pokerus: false, item: 'power-bracer' }), { attack: 4, speed: 1 }))
  check('Gen 3: Macho Brace and Pokérus: 1 × 2 × 2 = 4', same(T.defeatGain(3, ponyta, { pokerus: true, item: 'macho-brace' }), { speed: 4 }))
  check('Gen 3 has no Power items; Gen 1–2 no held item at all', !T.heldItemsFor(3).includes('power-anklet') && same(T.heldItemsFor(2), ['none']))
  // Geodude Gen 2 base: 40/80/100/20 speed/SpA 30.
  const geodude = { base: { hp: 40, attack: 80, defense: 100, speed: 20, 'special-attack': 30, 'special-defense': 30, special: 30 }, yield: { defense: 1 } }
  check('Gen 2: Geodude adds its base stats; Special takes base Sp. Atk', same(T.defeatGain(2, geodude, none), { hp: 40, attack: 80, defense: 100, speed: 20, special: 30 }))
  check('Gen 2 with Pokérus: doubled', T.defeatGain(2, geodude, { pokerus: true, item: 'none' }).defense === 200)
  const at = (gen, start, events) => T.replay(gen, start, events, () => geodude, none)
  check('Gen 2: Stat Exp stops at 65,535', at(2, { defense: 65500 }, [{ kind: 'defeat', speciesId: 74, count: 3 }]).defense === 65535)
  check('Gen 4: a stat stops at 252', T.replay(4, { speed: 250 }, [{ kind: 'defeat', speciesId: 77, count: 5 }], () => ponyta, none).speed === 252)
  const full = T.replay(4, { attack: 252, defense: 252, speed: 0 }, [{ kind: 'defeat', speciesId: 77, count: 10 }], () => ponyta, none)
  check('Gen 4: 510 in all, the rest is lost (504 + 6)', full.speed === 6, JSON.stringify(full))
  check('Gen 4: a vitamin adds 10 up to 100', same(T.vitaminGain(4, 'carbos', { speed: 95 }), { speed: 5 }) && T.vitaminGain(4, 'carbos', { speed: 100 }) === null)
  check('Gen 2: a vitamin adds 2,560 while under 25,600', same(T.vitaminGain(2, 'protein', { attack: 25000 }), { attack: 2560 }) && T.vitaminGain(2, 'protein', { attack: 25600 }) === null)
  check('Gen 1–2: Calcium is Special, and there is no Zinc', T.vitaminsFor(2).find((v) => v.id === 'calcium').stat === 'special' && !T.vitaminsFor(2).some((v) => v.id === 'zinc'))
  check('defeats to target: 178 Speed left at 10 a defeat is 18', T.defeatsToTarget(4, { speed: 74 }, { speed: 252 }, { speed: 10 }) === 18)
}

hr('2–4. ON THE PAGE')
const dev = await startDevServer({ port: PORT })
let browser
const errors = []
try {
  browser = await chromium.launch({ channel: 'chrome' })
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1440, height: 1000 } })
  ctx.setDefaultNavigationTimeout(240000)
  const page = await ctx.newPage()
  page.setDefaultTimeout(30000)
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(dev.url, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('[data-testid="nav-tab-tools"]', { timeout: 240000 })
  // A Gen 4 Garchomp with 120 Atk / 74 Spe, as in the mockup.
  await page.evaluate(async () => {
    const D = await import('/pokeapp/src/data/index.ts')
    await D.initDataLayer()
    const S = await import('/pokeapp/src/modules/team-builder/store.ts')
    S.createEntry({ generation: 4, speciesId: 445, nickname: 'Chomper', level: 50, natureId: null, effort: { attack: 120, speed: 74 }, buildId: null })
  })
  await selectGeneration(page, 4)
  await goToPage(page, 'tools', 'training-optimization')
  await page.waitForSelector('[data-testid="tool-page-training"]')
  check('the old "Training and Optimization" line opens the Training tool', (await page.$('[data-stub-id]')) === null)
  const cell = (row, stat) => page.$eval(`[data-testid="trn-spread"] tr[data-row="${row}"] td[data-stat="${stat}"]`, (e) => e.textContent)
  check('Now reads the entry’s stored effort', (await cell('now', 'attack')) === '120' && (await cell('now', 'speed')) === '74')
  await page.click('[data-testid="trn-pokerus"]')
  await page.selectOption('[data-testid="trn-item"]', 'power-anklet')
  await page.selectOption('[data-testid="trn-foe"]', { label: 'Ponyta' })
  check('Ponyta with Pokérus and a Power Anklet: +10 Spe', /\+10 Spe/.test(await page.textContent('[data-testid="trn-foe-gain"]')))
  await page.fill('[data-testid="trn-target-speed"]', '252')
  check('18 more Ponyta reach the target (behind the ⓘ)', (await page.textContent('[data-testid="trn-foe-more-text"]').catch(() => '')) === '18 more reach the target.')
  for (let i = 0; i < 3; i++) await page.click('[data-testid="trn-defeat"]')
  check('three defeats: Speed 74 → 104', (await cell('now', 'speed')) === '104')
  await page.click('[data-testid="trn-undo"]')
  check('Undo takes one back: 94', (await cell('now', 'speed')) === '94')
  await page.selectOption('[data-testid="trn-vitamin"]', 'protein')
  check('a Protein does nothing over 100 Attack: Use is off', (await page.isDisabled('[data-testid="trn-use"]')) && (await page.textContent('[data-testid="trn-vitamin-gain"]')) === 'No effect')
  await page.selectOption('[data-testid="trn-vitamin"]', 'hp-up')
  await page.click('[data-testid="trn-use"]')
  check('an HP Up: HP 0 → 10', (await cell('now', 'hp')) === '10')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForSelector('[data-testid="nav-tab-tools"]')
  await goToPage(page, 'tools', 'training-optimization')
  await page.waitForSelector('[data-testid="trn-spread"]')
  check('the session survives a reload (its own saved document)', (await cell('now', 'speed')) === '94' && (await cell('now', 'hp')) === '10')
  await page.click('[data-testid="trn-save"]')
  const stored = await page.evaluate(async () => {
    const S = await import('/pokeapp/src/modules/team-builder/store.ts')
    return S.teamBuilderDocument.read().collection.find((c) => c.nickname === 'Chomper').effort
  })
  check('Save writes the entry’s effort (HP 10, Atk 120, Spe 94)', stored.hp === 10 && stored.attack === 120 && stored.speed === 94, JSON.stringify(stored))
  check('…and clears the session', (await page.$$('[data-testid="trn-log"] li')).length === 0 && (await cell('now', 'speed')) === '94')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(300)
  const fit = await page.evaluate(() => ({ body: document.querySelector('.tool-body').getBoundingClientRect().right, vw: document.documentElement.clientWidth }))
  check('390 px: the tool fits (the spread table scrolls in its own wrapper)', fit.body <= fit.vw + 1, JSON.stringify(fit))
  check('no console errors', errors.length === 0, errors.slice(0, 3).join(' | '))
} finally {
  await browser?.close()
  await dev.stop()
}

log(`\n${checks - failures.length}/${checks} checks passed`)
if (failures.length) {
  log(`FAILED:\n  - ${failures.join('\n  - ')}`)
  process.exit(1)
}
