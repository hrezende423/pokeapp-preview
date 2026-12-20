/**
 * W4-2 Ribbons in the Collection (mockup public/mockups/ribbons.html, approved
 * 2026-12-19; data: Bulbapedia "List of Ribbons in the games", curated).
 *
 * Done when:
 *   1. an entry's form has a Ribbons region after Record, earnable ribbons grouped,
 *      Ribbon Master = earned ÷ obtainable in the entry's game (Emerald 25,
 *      FireRed/LeafGreen 1, Platinum 39, HeartGold/SoulSilver 15);
 *   2. ticks save into the entry's `ribbons[]`, and the list shows "earned / total";
 *   3. event and other-game ribbons are listed but not counted;
 *   4. no game set: one line; a Gen 2 entry: no Ribbons region or column;
 *   5. 390 px: nothing sideways; no console errors.
 *
 * Usage: node scripts/verify-ribbons.mjs
 */

import { chromium } from 'playwright'
import { startDevServer } from './lib/devServer.mjs'
import { selectGeneration } from './lib/controls.mjs'
import { goToPage } from './lib/nav.mjs'

const PORT = 4217
const failures = []
let checks = 0
const log = (...a) => console.log(...a)
const hr = (t) => log(`\n${'='.repeat(78)}\n${t}\n${'='.repeat(78)}`)
function check(label, ok, detail = '') {
  checks++
  log(`  ${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? `  ${detail}` : ''}`)
  if (!ok) failures.push(label)
}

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
  const ids = await page.evaluate(async () => {
    const D = await import('/pokeapp/src/data/index.ts')
    await D.initDataLayer()
    const S = await import('/pokeapp/src/modules/team-builder/store.ts')
    const mk = (generation, speciesId, nickname, game) => S.createEntry({ generation, speciesId, nickname, level: 50, natureId: null, effort: {}, buildId: null, game }).id
    return {
      emerald: mk(3, 260, 'Tide', 'emerald'),
      frlg: mk(3, 6, 'Blaze', 'firered-leafgreen'),
      nogame: mk(3, 310, 'Swift', null),
      platinum: mk(4, 445, 'Chomper', 'platinum'),
      hgss: mk(4, 248, 'Tank', 'heartgold-soulsilver'),
      gen2: mk(2, 214, 'Herc', 'crystal'),
    }
  })
  const open = async (gen, id) => {
    await selectGeneration(page, gen)
    await goToPage(page, 'team-building', 'collection')
    await page.waitForSelector(`[data-testid="col-edit-${id}"]`)
    await page.click(`[data-testid="col-edit-${id}"]`)
    await page.waitForTimeout(400)
  }
  const progress = () => page.$eval('[data-testid="col-ribbons-progress"]', (e) => ({ earned: Number(e.dataset.earned), total: Number(e.dataset.total) }))

  hr('1. THE REGION, AND RIBBON MASTER PER GAME')
  await open(3, ids.emerald)
  await page.waitForSelector('[data-testid="col-ribbons-progress"]')
  const order = await page.$$eval('[data-testid="col-list"] ~ *, [data-layout="col-form"] > [data-layout]', (els) => els.map((e) => e.dataset.layout))
  check('Ribbons is the region after Record', order.indexOf('col-ribbons') === order.indexOf('col-record') + 1, order.join(','))
  check('Emerald: 25 obtainable', (await progress()).total === 25)
  for (const id of ['cool', 'cool-super', 'cool-hyper', 'cool-master', 'beauty', 'champion', 'effort', 'winning', 'artist']) await page.click(`[data-testid="col-ribbon-${id}"]`)
  check('nine ticked: 9 / 25', JSON.stringify(await progress()) === JSON.stringify({ earned: 9, total: 25 }))
  await page.click('[data-testid="col-ribbons-other-toggle"]')
  await page.click('[data-testid="col-ribbon-marine"]')
  check('an event ribbon (Marine) is listed but not counted: still 9 / 25', (await progress()).earned === 9)

  hr('2. SAVED INTO THE ENTRY, SHOWN IN THE LIST')
  await page.click('[data-testid="col-save"]')
  const stored = await page.evaluate(async (id) => {
    const S = await import('/pokeapp/src/modules/team-builder/store.ts')
    return S.teamBuilderDocument.read().collection.find((c) => c.id === id).ribbons
  }, ids.emerald)
  check('the entry’s ribbons[] holds the ten ticks', stored.length === 10 && stored.includes('marine') && stored.includes('cool-master'), stored.join(','))
  check('the list shows 9 / 25', (await page.textContent(`[data-testid="col-ribbons-${ids.emerald}"]`)) === '9 / 25')
  check('FireRed/LeafGreen: the list shows 0 / 1 (Champion only)', (await page.textContent(`[data-testid="col-ribbons-${ids.frlg}"]`)) === '0 / 1')
  check('no game: the list shows —', (await page.textContent(`[data-testid="col-ribbons-${ids.nogame}"]`)) === '—')

  hr('3. NO GAME, GEN 4 GAMES, GEN 2')
  await page.click(`[data-testid="col-edit-${ids.nogame}"]`)
  await page.waitForSelector('[data-testid="col-ribbons-nogame"]')
  check('no game set: "Set the game (Origin)"', (await page.textContent('[data-testid="col-ribbons-nogame"]')) === 'Set the game (Origin)')
  await open(4, ids.platinum)
  await page.waitForSelector('[data-testid="col-ribbons-progress"]')
  check('Platinum: 39 obtainable (Sinnoh contests, Battle Tower, daily, Syndicate, Footprint, Effort, Sinnoh Champion)', (await progress()).total === 39 && !!(await page.$('[data-testid="col-ribbon-sinnoh-cool-master"]')))
  await open(4, ids.hgss)
  await page.waitForSelector('[data-testid="col-ribbons-progress"]')
  check('HeartGold/SoulSilver: 15, Legend included, no contest ribbon', (await progress()).total === 15 && !!(await page.$('[data-testid="col-ribbon-legend"]')) && !(await page.$('[data-testid="col-ribbon-sinnoh-cool"]')))
  await open(2, ids.gen2)
  check('Gen 2: no Ribbons region', (await page.$('[data-testid="col-ribbons"]')) === null)
  check('Gen 2: no Ribbons column', !(await page.$$eval('[data-testid="col-list"] th', (ths) => ths.map((t) => t.textContent.trim()))).includes('Ribbons'))

  hr('4. 390 PX')
  await open(3, ids.emerald)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(300)
  const fit = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, vw: document.documentElement.clientWidth }))
  check('no sideways scroll at 390 px', fit.sw <= fit.vw, JSON.stringify(fit))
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
