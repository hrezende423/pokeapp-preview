/**
 * W4-4 Glossary (mockup public/mockups/glossary.html, approved 2026-12-19).
 *
 * Done when:
 *   1. the Glossary is a Poképedia dex, after the Trainer Dex, listing terms by
 *      category;
 *   2. it follows the generation selector: Stat Exp only in Gen 1–2, EVs, natures and
 *      abilities only from Gen 3;
 *   3. an entry shows its definition, one row per generation where the meaning
 *      differs (merged when the same), the selected generation's row marked, its
 *      source behind an ⓘ, and "see also" links that open their terms;
 *   4. the global search finds a term in its own group and opens it;
 *   5. the species page Info labels (Hatch time, EV yield, Growth rate, Gender ratio,
 *      XP yield) open their term;
 *   6. 390 px: nothing sideways; no console errors.
 *
 * Usage: node scripts/verify-glossary.mjs
 */

import { chromium } from 'playwright'
import { startDevServer } from './lib/devServer.mjs'
import { selectGeneration } from './lib/controls.mjs'
import { goToDex, openTab } from './lib/nav.mjs'

const PORT = 4215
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
  const terms = () => page.$$eval('[data-testid="glossary-list"] [data-term]', (els) => els.map((e) => e.dataset.term))
  const categories = () => page.$$eval('[data-testid="glossary-list"] [data-category]', (els) => els.map((e) => e.dataset.category))
  const openGlossary = async () => {
    await goToDex(page, 'glossary')
    await page.waitForSelector('[data-testid="glossary-list"], [data-testid="glossarydex-detail"]')
    if (await page.$('[data-testid="glossarydex-detail"]')) {
      await page.click('[data-testid="entity-back"]')
      await page.waitForSelector('[data-testid="glossary-list"]')
    }
  }

  hr('1. A POKÉPEDIA DEX, AFTER THE TRAINER DEX')
  await openTab(page, 'pokepedia')
  const dexes = await page.$$eval('[data-testid="dex-switcher"] [data-testid^="nav-"]', (els) => els.map((e) => e.dataset.testid.replace('nav-', '')))
  check('Glossary follows Trainer Dex in the Poképedia menu', dexes.indexOf('glossary') === dexes.indexOf('trainerdex') + 1, dexes.join(','))
  await page.mouse.move(1435, 995)
  await selectGeneration(page, 4)
  await openGlossary()
  const cats4 = await categories()
  check('terms are grouped in the seven categories', cats4.length === 7, cats4.join(' | '))

  hr('2. IT FOLLOWS THE GENERATION')
  const t4 = await terms()
  check('Gen 4: EVs, natures and abilities; no Stat Exp', t4.includes('effort-values') && t4.includes('nature') && t4.includes('ability') && !t4.includes('stat-exp'))
  await selectGeneration(page, 1)
  await page.waitForFunction(() => !document.querySelector('[data-testid="glossary-list"] [data-term="nature"]'))
  const t1 = await terms()
  check('Gen 1: Stat Exp and DVs; no EVs, natures, abilities, held items or egg groups', t1.includes('stat-exp') && t1.includes('dvs-and-ivs') && !['effort-values', 'nature', 'ability', 'held-item', 'egg-group'].some((x) => t1.includes(x)), `${t1.length} terms`)
  await selectGeneration(page, 'all')
  await page.waitForFunction(() => document.querySelector('[data-testid="glossary-list"] [data-term="nature"]'))
  check('All generations: every term (about 40)', (await terms()).length >= 35, `${(await terms()).length}`)

  hr('3. AN ENTRY: DEFINITION, THE GENERATIONS THAT DIFFER, SOURCE, SEE ALSO')
  await selectGeneration(page, 4)
  await page.waitForSelector('[data-testid="glossary-list"] [data-term="egg-cycle"]')
  await page.click('[data-testid="glossary-list"] [data-term="egg-cycle"] .glossary-term')
  await page.waitForSelector('[data-testid="glossarydex-detail"][data-term="egg-cycle"]')
  const rows = await page.$$eval('[data-testid="glossarydex-generations"] li', (els) => els.map((e) => ({ label: e.querySelector('.glossary-gen-label').textContent, current: e.dataset.current === 'true' })))
  check('Egg cycle: rows for Gen 2, 3 and 4 only (5–9 read as the definition)', rows.map((r) => r.label).join(',') === 'Gen 2,Gen 3,Gen 4', rows.map((r) => r.label).join(','))
  check('the selected generation’s row (Gen 4) is marked', rows.find((r) => r.current)?.label === 'Gen 4')
  check('the source is behind an ⓘ, not in plain sight', /pret disassemblies/.test(await page.$eval('[data-testid="glossarydex-source-panel"]', (e) => e.textContent)) && !(await page.isVisible('[data-testid="glossarydex-source-panel"]')))
  await page.click('[data-testid="glossarydex-related-egg-move"]')
  await page.waitForSelector('[data-testid="glossarydex-detail"][data-term="egg-move"]')
  const merged = await page.$$eval('[data-testid="glossarydex-generations"] .glossary-gen-label', (els) => els.map((e) => e.textContent))
  check('see also opens the term; equal notes merge ("Gen 2–5", "Gen 6–9")', merged.join(',') === 'Gen 2–5,Gen 6–9', merged.join(','))

  hr('4. THE GLOBAL SEARCH')
  await page.fill('[data-testid="global-search"]', 'egg cycle')
  await page.waitForSelector('[data-testid="gs-group-glossary"]')
  const hit = await page.$('[data-testid="gs-group-glossary"] .gs-hit')
  check('a Glossary group with the term', !!hit && /Egg cycle/.test(await hit.textContent()))
  await hit.click()
  await page.waitForSelector('[data-testid="glossarydex-detail"][data-term="egg-cycle"]')
  check('choosing it opens the term', true)

  hr('5. THE SPECIES PAGE INFO LABELS OPEN THEIR TERMS')
  for (const [id, want] of [['egg-cycle', 'egg-cycle'], ['ev-yield', 'ev-yield'], ['growth-rate', 'growth-rate'], ['gender', 'gender'], ['experience-yield', 'experience-yield']]) {
    await goToDex(page, 'pokedex')
    await page.waitForSelector('[data-testid="species-open-25"], [data-testid="species-row-25"], [data-testid="species-page"]')
    if (!(await page.$('[data-testid="species-page"][data-species-id="25"]'))) {
      await page.click('[data-testid="species-open-25"], [data-testid="species-row-25"]')
    }
    await page.waitForSelector('[data-testid="species-info"]')
    await page.click(`[data-testid="glossary-link-${id}"]`)
    const ok = await page.waitForSelector(`[data-testid="glossarydex-detail"][data-term="${want}"]`, { timeout: 10000 }).then(() => true, () => false)
    check(`Pikachu’s ${id} label opens the term`, ok)
  }

  hr('6. 390 PX')
  // Open it at desktop width (the phone shell's tab bar does not open on hover), then narrow.
  await openGlossary()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(400)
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
