/**
 * W4-3 Achievements (mockup public/mockups/achievements.html, approved
 * 2026-12-19). Every achievement is worked out from saved data; nothing is
 * ticked here (the badges come from the Progression Guide).
 *
 * Done when:
 *   1. about 20 curated achievements, each with a coded rule and a source; the
 *      rules read the Collection, teams, Builds, badges, the Emerald Challenge
 *      Tracker and the Nuzlocke runs of the selected generation only;
 *   2. per-generation accuracy: no Shiny or Pokérus before Gen 2, no ribbons or
 *      EVs before Gen 3, the Frontier only in Gen 3; the dex sizes are the
 *      generation's (#1–151 … #1–493) and the default game's regional dex;
 *   3. the page shows the Pokédex bars, the trainer card and the list from
 *      seeded saved data, follows the generation selector, has an empty state;
 *      390 px: nothing sideways; no console errors.
 *
 * Usage: node scripts/verify-achievements.mjs
 */

import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { startDevServer } from './lib/devServer.mjs'
import { selectGeneration } from './lib/controls.mjs'
import { importTs } from './lib/tsModule.mjs'

const PORT = 4219
const failures = []
let checks = 0
const log = (...a) => console.log(...a)
const hr = (t) => log(`\n${'='.repeat(78)}\n${t}\n${'='.repeat(78)}`)
function check(label, ok, detail = '') {
  checks++
  log(`  ${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? `  ${detail}` : ''}`)
  if (!ok) failures.push(label)
}

const RECORDS = JSON.parse(readFileSync('public/data/curated/achievements.json', 'utf8')).records
const RIBBONS = JSON.parse(readFileSync('public/data/curated/ribbons.json', 'utf8')).records
const EMERALD_RIBBONS = RIBBONS.filter((r) => (r.generations['3']?.games ?? []).includes('emerald')).map((r) => r.id)

/* One saved world: three Gen 3 Pokémon (one Lv 100, shiny, cured of Pokérus, 510 EVs,
   two ribbons), one Gen 1 Pikachu, a Gen 3 team of six, Emerald's eight badges, a
   21-win Emerald Frontier run, a finished Emerald Nuzlocke. */
const entry = (id, generation, speciesId, extra = {}) => ({ id, seq: 1, generation, speciesId, nickname: '', level: 5, natureId: null, effort: {}, buildId: null, game: null, shiny: false, pokerus: 'none', ribbons: [], ...extra })
const BUILDS = Array.from({ length: 6 }, (_, i) => ({ id: `b${i + 1}`, seq: i + 1, generation: 3, speciesId: 258, moveIds: [null, null, null, null] }))
const TEAM_BUILDER = {
  builds: BUILDS,
  teams: [{ id: 't1', seq: 1, generation: 3, memberIds: BUILDS.map((b) => b.id), notes: '' }],
  nextBuildSeq: 7,
  nextTeamSeq: 2,
  collection: [
    entry('c1', 3, 258, { level: 100, shiny: true, pokerus: 'cured', effort: { hp: 252, attack: 252, speed: 6 }, game: 'emerald', ribbons: EMERALD_RIBBONS.slice(0, 2) }),
    entry('c2', 3, 252, { game: 'emerald' }),
    entry('c3', 3, 263, { game: 'emerald' }),
    entry('c4', 1, 25, { game: 'yellow' }),
  ],
  nextEntrySeq: 5,
}
const EMERALD_BADGES = ['stone', 'knuckle', 'dynamo', 'heat', 'balance', 'feather', 'mind', 'rain'].map((b) => `badge-${b}`)
const PROGRESSION = { schemaVersion: 1, badges: { emerald: EMERALD_BADGES } }
const NUZLOCKE = { schemaVersion: 1, activeId: null, runs: [{ id: 'r1', name: 'Run', game: 'emerald', createdAt: '2026-12-01', status: 'completed', rules: {}, unlocks: [], events: [] }] }
const FRONTIER = { runs: [{ id: 'f1' }], battles: Array.from({ length: 21 }, () => ({ runId: 'f1', result: 'W' })).concat([{ runId: 'f1', result: 'L' }]) }

hr('1–2. THE RULES (browser-free, on the curated file)')
{
  const R = await importTs('src/modules/tools/achievements/achievementRules.ts')
  check('about 20 records, each with a rule and a source', RECORDS.length >= 18 && RECORDS.length <= 24 && RECORDS.every((r) => r.rule && r.source), `${RECORDS.length}`)
  const range = { 1: [1, 151], 2: [1, 251], 3: [1, 386], 4: [1, 493] }
  const scopeOf = (g) => ({
    generation: g,
    games: { 1: ['red-blue', 'yellow'], 2: ['gold-silver', 'crystal'], 3: ['ruby-sapphire', 'emerald', 'firered-leafgreen'], 4: ['diamond-pearl', 'platinum', 'heartgold-soulsilver'] }[g],
    national: Array.from({ length: range[g][1] }, (_, i) => i + 1),
    regional: g === 3 ? { label: 'Hoenn dex', ids: [252, 258, 263, ...Array.from({ length: 199 }, (_, i) => 1000 + i)] } : null,
    earnable: g === 3 ? { emerald: EMERALD_RIBBONS } : {},
    defaultGame: { 1: 'yellow', 2: 'crystal', 3: 'emerald', 4: 'heartgold-soulsilver' }[g],
    generationOfGame: (game) => ({ emerald: 3, yellow: 1 })[game] ?? null,
  })
  const saved = { collection: TEAM_BUILDER.collection, teams: TEAM_BUILDER.teams, builds: TEAM_BUILDER.builds, badges: PROGRESSION.badges, frontier: FRONTIER, nuzlocke: NUZLOCKE.runs }
  const f3 = R.facts(saved, scopeOf(3))
  const list3 = R.evaluate(RECORDS, f3, 3)
  const a = (list, id) => list.find((x) => x.id === id)
  check('Gen 3 reads only Gen 3: 3 Pokémon, 3 / 386 National, 3 / 202 Hoenn', f3.entries === 3 && f3.national.have === 3 && f3.national.need === 386 && f3.regional.have === 3 && f3.regional.need === 202)
  check('done: First catch, Level 100, Shiny, Pokérus, Fully trained (510)', ['first-catch', 'level-100', 'shiny', 'pokerus', 'full-evs'].every((id) => a(list3, id)?.done), ['first-catch', 'level-100', 'shiny', 'pokerus', 'full-evs'].map((id) => `${id}:${a(list3, id)?.done}`).join(' '))
  check('teams: First team, Full team 6 / 6 done; Thirty Builds 6 / 30', a(list3, 'first-team')?.done && a(list3, 'full-team')?.done && a(list3, 'builds-30')?.have === 6 && !a(list3, 'builds-30')?.done)
  check('badges: Hoenn Champion 8 / 8 (Progression Guide ticks); no sixteen-badge one in Gen 3', a(list3, 'champion')?.done && a(list3, 'champion')?.name === 'Hoenn Champion' && !a(list3, 'sixteen-badges'))
  check(`ribbons: First ribbon done; Ribbon Master 2 / ${EMERALD_RIBBONS.length} (Emerald's own)`, a(list3, 'first-ribbon')?.done && a(list3, 'ribbon-master')?.have === 2 && a(list3, 'ribbon-master')?.need === EMERALD_RIBBONS.length)
  check('Frontier: the 21-win run makes Frontier 21; 21 / 50 on the streak', a(list3, 'frontier-21')?.done && a(list3, 'frontier-50')?.have === 21 && f3.frontierBest === 21)
  check('Nuzlocke: the finished Emerald run counts in Gen 3', a(list3, 'nuzlocke-started')?.done && a(list3, 'nuzlocke-survivor')?.done)
  const f1 = R.facts(saved, scopeOf(1))
  const list1 = R.evaluate(RECORDS, f1, 1)
  const ids1 = list1.map((x) => x.id)
  check('Gen 1: only the Pikachu; #1–151; no Shiny, Pokérus, EVs, ribbons or Frontier', f1.entries === 1 && f1.national.need === 151 && f1.shiny === null && f1.ribbons === null && f1.frontierBest === null && !['shiny', 'pokerus', 'full-evs', 'first-ribbon', 'ribbon-master', 'frontier-21'].some((id) => ids1.includes(id)), ids1.join(' '))
  check('Gen 1: the Emerald Nuzlocke and badges do not count', a(list1, 'nuzlocke-started')?.have === 0 && a(list1, 'first-badge')?.have === 0)
  const f4 = R.facts(saved, scopeOf(4))
  check('Gen 4: nothing saved there, the page empties; HGSS has the sixteen-badge achievement', R.nothingSaved(f4) && !!R.evaluate(RECORDS, f4, 4).find((x) => x.id === 'sixteen-badges'))
}

hr('3. ON THE PAGE')
const dev = await startDevServer({ port: PORT })
let browser
const errors = []
try {
  browser = await chromium.launch({ channel: 'chrome' })
  const open = async (seed) => {
    const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1440, height: 1000 } })
    ctx.setDefaultNavigationTimeout(240000)
    if (seed)
      await ctx.addInitScript((docs) => {
        if (sessionStorage.getItem('seeded')) return
        sessionStorage.setItem('seeded', '1')
        for (const [k, v] of Object.entries(docs)) localStorage.setItem(k, JSON.stringify(v))
      }, seed)
    const page = await ctx.newPage()
    page.setDefaultTimeout(30000)
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
    page.on('pageerror', (e) => errors.push(String(e)))
    await page.goto(dev.url, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('[data-testid="nav-tab-tools"]', { timeout: 240000 })
    return { ctx, page }
  }
  const openTool = async (page) => {
    await page.click('[data-testid="nav-tab-tools"]')
    await page.waitForSelector('[data-testid="tools-index"]')
    await page.mouse.move(1435, 995)
    await page.click('[data-testid="tool-link-achievements"]')
  }
  const { ctx, page } = await open({
    'pokeapp:team-builder:v1': TEAM_BUILDER,
    'pokeapp:progression:v1': PROGRESSION,
    'pokeapp:nuzlocke:v1': NUZLOCKE,
  })
  await selectGeneration(page, 3)
  await openTool(page)
  await page.waitForSelector('[data-testid="ac-list"]')
  const attr = (id, a) => page.$eval(`[data-testid="${id}"]`, (e, x) => e.dataset[x], a)
  check('the Tools index opens Achievements; Gen 3 National 3 / 386, Hoenn dex 3 / 202', (await attr('ac-dex-national', 'have')) === '3' && (await attr('ac-dex-national', 'need')) === '386' && (await attr('ac-dex-regional', 'need')) === '202')
  check('trainer card: 3 Pokémon, 1 shiny, 1 / 6 teams and Builds, 8 badges, 1 / 1 Nuzlocke', /3/.test(await page.textContent('[data-testid="ac-card-entries"]')) && /1/.test(await page.textContent('[data-testid="ac-card-shiny"]')) && /1 \/ 6/.test(await page.textContent('[data-testid="ac-card-teams"]')) && /8/.test(await page.textContent('[data-testid="ac-card-badges"]')) && /1 \/ 1/.test(await page.textContent('[data-testid="ac-card-nuzlocke"]')))
  check('Hoenn Champion reads 8 / 8 and done (the Progression Guide ticks)', (await attr('ac-champion', 'done')) === 'true' && /Hoenn Champion/.test(await page.textContent('[data-testid="ac-champion"]')))
  check('nothing to tick: no checkbox on the page', (await page.$$('[data-testid="ac"] input')).length === 0)
  await page.hover('[data-testid="ac-info-ribbon-master-trigger"]')
  check('the “how” sits behind an ⓘ', /Every ribbon obtainable/.test(await page.textContent('[data-testid="ac-info-ribbon-master-panel"]')))
  await selectGeneration(page, 1)
  await page.waitForFunction(() => document.querySelector('[data-testid="ac-dex-national"]')?.dataset.need === '151')
  check('the selector reaches it: Gen 1 shows #1–151, no Shiny, Ribbons or Frontier rows', !(await page.$('[data-testid="ac-card-shiny"]')) && !(await page.$('[data-testid="ac-card-ribbons"]')) && !(await page.$('[data-testid="ac-card-frontier"]')) && !(await page.$('[data-testid="ac-shiny"]')))
  await selectGeneration(page, 3)
  await page.waitForSelector('[data-testid="ac-dex-regional"]')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(300)
  const fit = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, vw: document.documentElement.clientWidth }))
  check('no sideways scroll at 390 px', fit.sw <= fit.vw, JSON.stringify(fit))
  await ctx.close()
  const fresh = await open(null)
  await openTool(fresh.page)
  await fresh.page.waitForSelector('text=Nothing saved yet')
  check('empty state: nothing saved, no list', !(await fresh.page.$('[data-testid="ac-list"]')))
  await fresh.ctx.close()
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
