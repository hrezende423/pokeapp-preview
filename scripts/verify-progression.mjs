/**
 * W2-4 Progression Guide (mockup public/mockups/progression-guide.html, approved
 * 2026-12-19). The path is built from the Trainer Dex bundle: pret parties placed
 * in Bulbapedia walkthrough order.
 *
 * Done when:
 *   1. every Gen 1–4 game has one ordered path: 8 badges (16 in GSC and HGSS), the
 *      Elite Four, the Champion; GSC and HGSS end at Red; the Leaders' aces are
 *      the level checks (Brock's Onix Lv 14, Roxanne's Lv 15, Falkner Lv 9 / 13);
 *   2. the tool opens from the Tools index; only badges tick; every milestone up
 *      to the last ticked badge reads as done; ticks survive a reload (their own
 *      saved document); the game row switches the path inside the generation;
 *   3. 390 px: nothing sideways; no console errors.
 *
 * Usage: node scripts/verify-progression.mjs
 */

import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { startDevServer } from './lib/devServer.mjs'
import { selectGeneration } from './lib/controls.mjs'
import { importTs } from './lib/tsModule.mjs'

const PORT = 4218
const failures = []
let checks = 0
const log = (...a) => console.log(...a)
const hr = (t) => log(`\n${'='.repeat(78)}\n${t}\n${'='.repeat(78)}`)
function check(label, ok, detail = '') {
  checks++
  log(`  ${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? `  ${detail}` : ''}`)
  if (!ok) failures.push(label)
}

hr('1. ONE PATH PER GAME (browser-free, on the bundles)')
{
  const P = await importTs('src/modules/tools/progression/progressionPath.ts')
  const path = (g) => P.buildPath(JSON.parse(readFileSync(`public/data/trainers/${g}.json`, 'utf8')))
  const want = { 'red-blue': 8, yellow: 8, 'firered-leafgreen': 8, 'gold-silver': 16, crystal: 16, 'heartgold-soulsilver': 16, 'ruby-sapphire': 8, emerald: 8, 'diamond-pearl': 8, platinum: 8 }
  for (const [g, n] of Object.entries(want)) {
    const p = path(g)
    const badges = p.filter((m) => m.kind === 'badge')
    const e4 = p.filter((m) => m.kind === 'elite-four').length
    const champ = p.findIndex((m) => m.kind === 'champion')
    const last = p[p.length - 1]
    const ordered = p.every((m, i) => i === 0 || p[i - 1].order <= m.order)
    const end = n === 16 ? last.kind === 'final' && last.trainer.name === 'Red' : last.kind === 'champion'
    check(`${g}: ${n} badges, the Elite Four, the Champion, ends at ${n === 16 ? 'Red' : 'the Champion'}, in order`, badges.length === n && new Set(badges.map((b) => b.id)).size === n && e4 === 4 && champ > 0 && end && ordered, `${badges.length} badges, e4 ${e4}, last ${last.kind} ${last.trainer.name}`)
  }
  const ace = (g, id) => path(g).find((m) => m.id === id)?.ace?.level
  check('Red/Blue: Brock’s ace (Onix) is Lv 14', ace('red-blue', 'badge-boulder') === 14)
  check('Emerald: Roxanne’s ace is Lv 15; Juan gives the Rain Badge', ace('emerald', 'badge-stone') === 15 && path('emerald').find((m) => m.id === 'badge-rain')?.trainer.name === 'Juan')
  check('Ruby/Sapphire: Wallace is the Rain Badge Leader, Steven the Champion', path('ruby-sapphire').find((m) => m.id === 'badge-rain')?.trainer.name === 'Wallace' && path('ruby-sapphire').find((m) => m.kind === 'champion')?.trainer.name === 'Steven')
  check('Falkner’s ace: Lv 9 in Crystal, Lv 13 in HeartGold/SoulSilver', ace('crystal', 'badge-zephyr') === 9 && ace('heartgold-soulsilver', 'badge-zephyr') === 13)
  check('Kanto in Gen 2: Janine has the Soul Badge, Blue the Earth Badge', path('crystal').find((m) => m.id === 'badge-soul')?.trainer.name === 'Janine' && path('crystal').find((m) => m.id === 'badge-earth')?.trainer.name === 'Blue')
  check('Gen 1: Giovanni’s Earth Badge is the Viridian Gym battle', /Viridian/.test(path('red-blue').find((m) => m.id === 'badge-earth')?.location ?? ''))
  const tick = P.doneUpTo(path('emerald'), ['badge-stone', 'badge-knuckle'])
  check('done up to the last ticked badge (Knuckle)', path('emerald')[tick].id === 'badge-knuckle')
  check('nothing ticked: nothing done', P.doneUpTo(path('emerald'), []) === -1)
}

hr('2–3. ON THE PAGE')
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
  await selectGeneration(page, 3)
  const openTool = async () => {
    await page.click('[data-testid="nav-tab-tools"]')
    await page.waitForSelector('[data-testid="tools-index"]')
    await page.mouse.move(1435, 995)
    await page.click('[data-testid="tool-link-progression"]')
    await page.waitForSelector('[data-testid="pg-path"]')
  }
  await openTool()
  await page.click('[data-testid="tool-game-row-emerald"]').catch(() => {})
  await page.waitForSelector('[data-testid="pg-ms-badge-stone"]')
  check('the Tools index opens the Progression Guide, Emerald’s path', (await page.$$('[data-testid="pg-path"] li[data-kind="badge"]')).length === 8)
  check('only badges have a tick box', (await page.$$('[data-testid="pg-path"] input')).length === 8)
  check('Roxanne’s row shows her ace: Nosepass Lv 15', /Nosepass\s+Lv 15/.test(await page.textContent('[data-testid="pg-ace-badge-stone"]')))
  await page.click('[data-testid="pg-tick-badge-stone"]')
  await page.click('[data-testid="pg-tick-badge-knuckle"]')
  const doneIds = () => page.$$eval('[data-testid="pg-path"] li[data-done="true"]', (els) => els.map((e) => e.dataset.id))
  let d = await doneIds()
  check('two badges: "2 / 8", every milestone up to Brawly reads as done', (await page.$eval('[data-testid="pg-badges"]', (e) => e.dataset.got)) === '2' && d[d.length - 1] === 'badge-knuckle' && d.length > 2, `${d.length} done`)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForSelector('[data-testid="nav-tab-tools"]')
  await openTool()
  await page.waitForSelector('[data-testid="pg-ms-badge-stone"]')
  d = await doneIds()
  check('the ticks survive a reload (their own saved document)', d[d.length - 1] === 'badge-knuckle')
  await page.click('[data-testid="tool-game-row-ruby-sapphire"]')
  await page.waitForFunction(() => /Wallace/.test(document.querySelector('[data-testid="pg-ms-badge-rain"]')?.textContent ?? ''))
  check('the game row switches the path: Ruby/Sapphire’s Rain Badge is Wallace’s, and its ticks are its own', (await doneIds()).length === 0)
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
