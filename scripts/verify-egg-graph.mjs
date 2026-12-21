/**
 * verify:egg-graph -- the Breeding dex's Network view (src/modules/dex/EggGroupGraph.tsx;
 * mockup public/mockups/egg-groups-v2.html).
 *
 *   - 13 nodes (no Ditto, no Undiscovered); every node has at least one link;
 *   - the links are each group's 2 strongest partners, recomputed here in Node from
 *     the bundle, and changing the global generation changes them;
 *   - a tap lights only that node's links, a second tap or the background clears;
 *     Enter on a focused node does the same;
 *   - at 390px and 1440px, in both themes: every label inside the canvas, no
 *     horizontal page scroll; screenshots in scripts/.verify-shots/;
 *   - reduced motion: the layout is already still after the first frame;
 *   - the List view is still the table.
 *
 * Self-hosted (lib/devServer.mjs), system Chrome.
 */
import { mkdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { startDevServer } from './lib/devServer.mjs'
import { selectGeneration } from './lib/controls.mjs'
import { goToDex } from './lib/nav.mjs'

const PORT = 4231
const SHOTS = new URL('./.verify-shots/', import.meta.url)
mkdirSync(SHOTS, { recursive: true })
const shot = (name) => fileURLToPath(new URL(name, SHOTS))

const failures = []
const hr = (t) => console.log(`\n${'='.repeat(78)}\n${t}\n${'='.repeat(78)}`)
function check(label, ok, detail = '') {
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? `  ${detail}` : ''}`)
  if (!ok) failures.push(label)
}

/* The expected links, from the bundle and the rule, independent of the app's code. */
const json = (p) => JSON.parse(readFileSync(new URL(`../public/data/${p}`, import.meta.url), 'utf8'))
const groups = Object.values(json('egg-groups.json')).filter((g) => g.name !== 'ditto' && g.name !== 'no-eggs')
const species = Object.values(json('species.json'))
const LAST_ID = { 2: 251, 4: 493, 9: 1025 }
function expectedLinks(generation) {
  const ids = new Set(groups.map((g) => g.id))
  const pairs = new Map()
  for (const s of species) {
    if (s.id > LAST_ID[generation]) continue
    const own = [...new Set(s.egg_group_ids)].filter((id) => ids.has(id)).sort((a, b) => a - b)
    for (let i = 0; i < own.length; i++)
      for (let j = i + 1; j < own.length; j++) {
        const k = `${own[i]}-${own[j]}`
        pairs.set(k, (pairs.get(k) ?? 0) + 1)
      }
  }
  const keep = new Set()
  for (const id of ids) {
    const mine = [...pairs].filter(([k]) => k.split('-').map(Number).includes(id))
    const other = (k) => k.split('-').map(Number).find((x) => x !== id)
    mine.sort((a, b) => b[1] - a[1] || other(a[0]) - other(b[0])).slice(0, 2).forEach(([k]) => keep.add(k))
  }
  return [...keep].sort()
}

const dev = await startDevServer({ port: PORT })
const browser = await chromium.launch({ channel: 'chrome' })

const linksOnScreen = (page) =>
  page.$$eval('[data-testid^="egg-graph-link-"]', (els) =>
    els.map((e) => e.dataset.testid.replace('egg-graph-link-', '')).sort(),
  )
const nodeIds = (page) =>
  page.$$eval('[data-testid^="egg-graph-node-"]', (els) => els.map((e) => Number(e.dataset.node)))
const lit = (page) =>
  page.$$eval('[data-testid^="egg-graph-link-"]', (els) =>
    els.map((e) => ({ id: e.dataset.link, on: e.classList.contains('on'), off: e.classList.contains('off') })),
  )

async function openNetwork(page, touch = false) {
  if (touch) {
    // The phone shell's tab bar opens on a tap, not a hover (verify:mobile).
    await page.tap('[data-testid="nav-tab-pokepedia"]')
    await page.waitForSelector('[data-testid="nav-dropdown-pokepedia"]', { state: 'visible', timeout: 15000 })
    await page.tap('[data-testid="nav-breedingdex"]')
  } else await goToDex(page, 'breedingdex')
  await page.waitForSelector('[data-testid="breedingdex-views"]', { timeout: 30000 })
  await page[touch ? 'tap' : 'click']('[data-testid="breedingdex-views"] [role="tab"]:has-text("Network")')
  await page.waitForSelector('[data-testid="egg-graph-svg"]', { timeout: 15000 })
}

async function newPage(viewport, extra = {}) {
  const context = await browser.newContext({ viewport, serviceWorkers: 'block', ...extra })
  context.setDefaultNavigationTimeout(180000)
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(dev.url, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('[data-testid="app-nav"]', { timeout: 180000 })
  return { page, context, errors }
}

/** Every label inside the canvas, measured from what rendered. */
const labelsInside = (page) =>
  page.$eval('[data-testid="egg-graph-svg"]', (svg) => {
    const box = svg.getBoundingClientRect()
    return [...svg.querySelectorAll('text')]
      .map((t) => ({ name: t.textContent, r: t.getBoundingClientRect() }))
      .filter(({ r }) => r.left < box.left - 0.5 || r.right > box.right + 0.5 || r.top < box.top - 0.5 || r.bottom > box.bottom + 0.5)
      .map(({ name }) => name)
  })

const noHorizontalScroll = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)

async function setTheme(page, theme) {
  await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme)
  await page.waitForTimeout(400)
}

try {
  hr('1. DESKTOP 1440 x 900: nodes, links, the rule, the generation')
  const { page, errors } = await newPage({ width: 1440, height: 900 })
  await selectGeneration(page, 9)
  await openNetwork(page)
  await page.waitForTimeout(3500) // let the animation settle before measuring

  const ids = await nodeIds(page)
  check('13 nodes', ids.length === 13, `(${ids.length})`)
  const names = await page.$$eval('[data-testid^="egg-graph-node-"]', (els) => els.map((e) => e.getAttribute('aria-label')))
  check('no Ditto and no Undiscovered node', !names.some((n) => /ditto|undiscovered|no eggs/i.test(n)), names.join(', '))
  const gen9 = await linksOnScreen(page)
  const ends = new Set(gen9.flatMap((k) => k.split('-').map(Number)))
  check('every node has at least one link', ids.every((id) => ends.has(id)), ids.filter((id) => !ends.has(id)).join(','))
  check("Gen 9: the links are each group's 2 strongest partners", JSON.stringify(gen9) === JSON.stringify(expectedLinks(9)), `${gen9.length} links`)
  const widths = await page.$$eval('[data-testid^="egg-graph-link-"]', (els) =>
    els.map((e) => ({ shared: Number(e.dataset.shared), w: Number(e.getAttribute('stroke-width')) })),
  )
  check('a heavier link is drawn wider', widths.every((a) => widths.every((b) => a.shared <= b.shared || a.w > b.w)))
  const radii = await page.$$eval('[data-testid^="egg-graph-node-"] circle', (els) => new Set(els.map((c) => c.getAttribute('r'))).size)
  check('node sizes vary with their connections', radii > 3, `(${radii} distinct radii)`)
  const fill = await page.$eval('[data-testid="egg-graph-node-1"] circle', (c) => ({ fill: c.style.fill, stroke: c.style.stroke, sw: getComputedStyle(c).strokeWidth }))
  check('Monster: 35% fire over the surface, a 2px fire ring', fill.fill.includes('--color-type-fire') && fill.fill.includes('35%') && fill.fill.includes('--color-bg-surface') && fill.stroke.includes('--color-type-fire') && fill.sw === '2px', JSON.stringify(fill))
  check('the colour tokens resolve in the app', await page.evaluate(() => ['--color-type-fire', '--color-category-ink-special-light', '--color-bg-surface'].every((t) => getComputedStyle(document.documentElement).getPropertyValue(t).trim() !== '')))
  check('the paths are curves', await page.$eval('[data-testid^="egg-graph-link-"]', (p) => /Q/.test(p.getAttribute('d') ?? '')))

  await selectGeneration(page, 2)
  await page.waitForTimeout(800)
  const gen2 = await linksOnScreen(page)
  check('Gen 2: the links follow the generation', JSON.stringify(gen2) === JSON.stringify(expectedLinks(2)), `${gen2.length} links`)
  check('changing the generation changed the links', JSON.stringify(gen2) !== JSON.stringify(gen9))
  check('still 13 nodes in Gen 2', (await nodeIds(page)).length === 13)
  await selectGeneration(page, 4)
  await page.waitForTimeout(800)
  check('Gen 4 matches the rule too', JSON.stringify(await linksOnScreen(page)) === JSON.stringify(expectedLinks(4)))
  await selectGeneration(page, 1)
  check('Gen 1 (no breeding) shows the gated message, no graph', (await page.$('[data-testid="egg-graph"]')) == null && (await page.$('[data-testid="breedingdex-empty"]')) != null)
  await selectGeneration(page, 9)
  await page.waitForSelector('[data-testid="egg-graph-svg"]')
  await page.waitForTimeout(3000)

  hr('2. HOVER, CLICK, KEYBOARD')
  await page.hover('[data-testid="egg-graph-node-1"] circle')
  let state = await lit(page)
  check('hover lights Monster\'s links only', state.every((l) => l.on === l.id.split('-').includes('1') && l.off === !l.on) && state.some((l) => l.on))
  const litStroke = await page.$eval('.egg-graph-link.on', (p) => p.style.stroke)
  check("a lit link takes the node's colour", litStroke.includes('--color-type-fire'), litStroke)
  await page.mouse.move(5, 895)
  await page.waitForTimeout(100)
  check('leaving clears it', (await lit(page)).every((l) => !l.on && !l.off))
  await page.focus('[data-testid="egg-graph-node-14"]')
  await page.keyboard.press('Enter')
  state = await lit(page)
  check('Enter on a focused node selects it', state.every((l) => l.on === l.id.split('-').includes('14')) && (await page.getAttribute('[data-testid="egg-graph-node-14"]', 'aria-pressed')) === 'true')
  await page.keyboard.press('Enter')
  check('Enter again clears it', (await lit(page)).every((l) => !l.on))
  await setTheme(page, 'light')
  await page.screenshot({ path: shot('egg-graph-desktop-light.png') })
  await page.click('[data-testid="egg-graph-node-2"] circle')
  await page.mouse.move(5, 895)
  await page.waitForTimeout(400)
  await page.screenshot({ path: shot('egg-graph-desktop-light-selected.png') })
  check('desktop light: every label inside the canvas', (await labelsInside(page)).length === 0, (await labelsInside(page)).join(', '))
  await setTheme(page, 'dark')
  await page.screenshot({ path: shot('egg-graph-desktop-dark-selected.png') })
  // The canvas's own corner: (5, 895) is below the canvas, which is not its background.
  const bg = await page.$eval('[data-testid="egg-graph-svg"]', (s) => {
    const r = s.getBoundingClientRect()
    return { x: r.left + 4, y: r.top + 4 }
  })
  await page.mouse.click(bg.x, bg.y)
  check('desktop: a click on the background clears the selection', (await page.$$('[data-node][aria-pressed="true"]')).length === 0)
  check('desktop: no horizontal page scroll', await noHorizontalScroll(page))
  check('no page errors on desktop', errors.length === 0, errors.join(' | '))

  hr('3. PHONE 390 x 844, touch: tap, tap again, tap the background')
  const phone = await newPage({ width: 390, height: 844 }, { isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  await selectGeneration(phone.page, 9)
  await openNetwork(phone.page, true)
  await phone.page.waitForTimeout(3500)
  const p = phone.page
  check('390: 13 nodes', (await nodeIds(p)).length === 13)
  const svgBox = await p.$eval('[data-testid="egg-graph-svg"]', (s) => {
    const r = s.getBoundingClientRect()
    return { left: r.left, right: r.right, w: r.width, h: r.height }
  })
  check('390: the canvas fits the screen and is taller than wide', svgBox.left >= 0 && svgBox.right <= 390 && svgBox.h > svgBox.w, JSON.stringify(svgBox))
  await p.tap('[data-testid="egg-graph-node-5"] circle')
  await p.waitForTimeout(200)
  state = await lit(p)
  check("a tap lights only that node's links", state.some((l) => l.on) && state.every((l) => l.on === l.id.split('-').includes('5') && l.off === !l.on))
  const dim = await p.$$eval('[data-testid^="egg-graph-node-"]', (els) => els.filter((e) => e.classList.contains('off')).map((e) => Number(e.dataset.node)))
  const partners = new Set(state.filter((l) => l.on).flatMap((l) => l.id.split('-').map(Number)))
  check('only non-neighbours fade', dim.every((id) => !partners.has(id)) && dim.length === 13 - partners.size, `faded ${dim.length}, near ${partners.size}`)
  for (const theme of ['light', 'dark']) {
    await setTheme(p, theme)
    await p.screenshot({ path: shot(`egg-graph-390-${theme}-selected.png`), fullPage: true })
  }
  await p.tap('[data-testid="egg-graph-node-5"] circle')
  await p.waitForTimeout(200)
  check('a second tap clears it', (await lit(p)).every((l) => !l.on && !l.off))
  await p.tap('[data-testid="egg-graph-node-3"] circle')
  await p.waitForTimeout(100)
  const corner = await p.$eval('[data-testid="egg-graph-svg"]', (s) => {
    const r = s.getBoundingClientRect()
    return { x: r.left + 3, y: r.top + 3 }
  })
  await p.touchscreen.tap(corner.x, corner.y)
  await p.waitForTimeout(200)
  check('a tap on the background clears it', (await lit(p)).every((l) => !l.on))
  for (const theme of ['light', 'dark']) {
    await setTheme(p, theme)
    await p.screenshot({ path: shot(`egg-graph-390-${theme}.png`), fullPage: true })
  }
  check('390: every label inside the canvas', (await labelsInside(p)).length === 0, (await labelsInside(p)).join(', '))
  check('390: no horizontal page scroll', await noHorizontalScroll(p))
  check('no page errors on the phone', phone.errors.length === 0, phone.errors.join(' | '))

  hr('4. DRAG, REDUCED MOTION, THE LIST')
  const before = await page.$eval('[data-testid="egg-graph-node-11"]', (g) => g.getAttribute('transform'))
  const c = await page.$eval('[data-testid="egg-graph-node-11"] circle', (el) => {
    const r = el.getBoundingClientRect()
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
  })
  await page.mouse.move(c.x, c.y)
  await page.mouse.down()
  await page.mouse.move(c.x + 60, c.y + 40, { steps: 8 })
  await page.mouse.up()
  await page.waitForTimeout(300)
  check('a node can be dragged', (await page.$eval('[data-testid="egg-graph-node-11"]', (g) => g.getAttribute('transform'))) !== before)
  // The pointer is still over the node after the drop, which is a hover: move off first.
  await page.mouse.move(5, 895)
  await page.waitForTimeout(100)
  const afterDrag = { lit: (await lit(page)).filter((l) => l.on).map((l) => l.id), pressed: await page.getAttribute('[data-testid="egg-graph-node-11"]', 'aria-pressed'), focus: await page.getAttribute('[data-testid="egg-graph-svg"]', 'data-focus') }
  check('a drag is not a selection', afterDrag.lit.length === 0 && afterDrag.pressed === 'false', JSON.stringify(afterDrag))

  const still = await newPage({ width: 1440, height: 900 }, { reducedMotion: 'reduce' })
  await selectGeneration(still.page, 9)
  await openNetwork(still.page)
  const t0 = await still.page.$eval('[data-testid="egg-graph-node-2"]', (g) => g.getAttribute('transform'))
  await still.page.waitForTimeout(600)
  const t1 = await still.page.$eval('[data-testid="egg-graph-node-2"]', (g) => g.getAttribute('transform'))
  check('reduced motion: settled at once, nothing moves after', t0 != null && t0 === t1, `${t0} / ${t1}`)
  check('reduced motion: no transition on the fade', (await still.page.$eval('.egg-graph-link', (e) => getComputedStyle(e).transitionDuration)).split(',').every((d) => parseFloat(d) === 0))

  await page.click('[data-testid="breedingdex-views"] [role="tab"]:has-text("List")')
  await page.waitForSelector('[data-testid="breedingdex-rows"]', { timeout: 15000 })
  check('the List tab is the egg group table, unchanged', (await page.$$('[data-testid="breedingdex-rows"] tbody tr')).length === 15)
  check('the selected tab is the List', (await page.getAttribute('[data-testid="breedingdex-views"] [aria-selected="true"]', 'role')) === 'tab' && (await page.textContent('[data-testid="breedingdex-views"] [aria-selected="true"]')) === 'List')
} catch (err) {
  console.error(err)
  failures.push(`threw: ${err.message}`)
} finally {
  await browser.close()
  await dev.stop()
}

console.log(`\n${failures.length === 0 ? 'ALL PASS' : `${failures.length} FAILED:\n  - ${failures.join('\n  - ')}`}`)
process.exit(failures.length === 0 ? 0 : 1)
