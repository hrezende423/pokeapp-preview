/**
 * U-1 Settings (mockup public/mockups/settings.html, approved 2026-12-19).
 *
 * Done when:
 *   1. Settings opens from the account menu and has its five named regions;
 *   2. the base generation is a saved default: a new visit opens on it, and the old
 *      stored pick is adopted as the base once;
 *   3. the account menu's switch changes this visit only; Settings then says so and
 *      Reset returns the visit to the base;
 *   4. the theme switch works from Settings; offline and account status read out;
 *   5. 390 px: nothing sideways; no console errors.
 *
 * Usage: node scripts/verify-settings.mjs
 */

import { chromium } from 'playwright'
import { startPreviewServer } from './lib/devServer.mjs'
import { selectGeneration } from './lib/controls.mjs'

const PORT = 4214
const failures = []
let checks = 0
const log = (...a) => console.log(...a)
const hr = (t) => log(`\n${'='.repeat(78)}\n${t}\n${'='.repeat(78)}`)
function check(label, ok, detail = '') {
  checks++
  log(`  ${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? `  ${detail}` : ''}`)
  if (!ok) failures.push(label)
}

const preview = await startPreviewServer({ port: PORT })
let browser
const errors = []
try {
  browser = await chromium.launch({ channel: 'chrome' })
  // Service workers allowed: the preview build registers one, and blocking it logs an error.
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(String(e)))
  const boot = async (p) => {
    await p.goto(preview.url, { waitUntil: 'load' })
    await p.waitForSelector('[data-testid="gen-select"]', { state: 'attached', timeout: 60000 })
  }
  const genValue = (p) => p.$eval('[data-testid="gen-select"]', (el) => el.value)
  const openSettings = async (p) => {
    await p.click('[data-testid="account-toggle"]')
    await p.click('[data-testid="account-settings"]')
    await p.waitForSelector('[data-testid="settings"]')
  }

  hr('1. OPENS FROM THE ACCOUNT MENU')
  await boot(page)
  await openSettings(page)
  const regions = await page.$$eval('[data-testid="settings"] [data-layout]', (els) => els.map((e) => e.dataset.layout))
  const want = ['settings-head', 'settings-generation', 'settings-theme', 'settings-offline', 'settings-account']
  check('the five regions, in order', JSON.stringify(regions) === JSON.stringify(want), regions.join(','))
  check('the account menu closed behind it', (await page.$eval('[data-testid="account"]', (e) => e.dataset.open)) !== 'true')
  check('base generation starts at Gen 4', (await page.$eval('[data-testid="settings-base-generation"]', (e) => e.value)) === '4')
  check('no "This visit" line while the visit is on the base', (await page.$('[data-testid="settings-visit"]')) === null)

  hr('2. THE BASE IS A SAVED DEFAULT')
  await page.selectOption('[data-testid="settings-base-generation"]', '3')
  check('choosing a base saves it', (await page.evaluate(() => localStorage.getItem('pokeapp:base-generation'))) === '3')
  const tab = await ctx.newPage()
  await boot(tab)
  check('a new visit opens on the base (Gen 3)', (await genValue(tab)) === '3', await genValue(tab))
  await tab.close()
  // A device from before Settings: its stored pick becomes the base, once.
  const legacyCtx = await browser.newContext()
  await legacyCtx.addInitScript(() => {
    if (!localStorage.getItem('seeded')) {
      localStorage.setItem('seeded', '1')
      localStorage.setItem('pokeapp:generation', '2')
    }
  })
  const legacy = await legacyCtx.newPage()
  await boot(legacy)
  check('an old stored pick (Gen 2) is adopted as the base', (await genValue(legacy)) === '2' && (await legacy.evaluate(() => localStorage.getItem('pokeapp:base-generation'))) === '2' && (await legacy.evaluate(() => localStorage.getItem('pokeapp:generation'))) === null)
  await legacyCtx.close()

  hr('3. THE ACCOUNT MENU CHANGES THIS VISIT ONLY')
  await selectGeneration(page, 1)
  await page.waitForSelector('[data-testid="settings-visit"]')
  check('Settings says "This visit: Gen 1"', (await page.textContent('[data-testid="settings-visit"]')) === 'This visit: Gen 1')
  check('the base is still Gen 3', (await page.$eval('[data-testid="settings-base-generation"]', (e) => e.value)) === '3' && (await page.evaluate(() => localStorage.getItem('pokeapp:base-generation'))) === '3')
  await page.reload({ waitUntil: 'load' })
  await page.waitForSelector('[data-testid="gen-select"]', { state: 'attached' })
  check('a reload keeps the visit’s pick', (await genValue(page)) === '1')
  await openSettings(page)
  await page.click('[data-testid="settings-visit-reset"]')
  check('Reset returns the visit to the base', (await genValue(page)) === '3' && (await page.$('[data-testid="settings-visit"]')) === null)

  hr('4. THEME, OFFLINE, ACCOUNT')
  const themeBefore = await page.evaluate(() => document.documentElement.dataset.theme)
  const other = await page.$('[data-testid="settings"] .ds-theme-switcher button:not([aria-pressed="true"])')
  await other?.click()
  const themeAfter = await page.evaluate(() => document.documentElement.dataset.theme)
  check('the theme switch works from Settings', !!other && themeAfter !== themeBefore, `${themeBefore} → ${themeAfter}`)
  const sw = await page.evaluate(() => !!navigator.serviceWorker?.controller)
  // The warm-up starts a few seconds after install (W2-2): wait for it to settle.
  if (sw) await page.waitForSelector('[data-testid="settings-offline"]:not([data-phase="idle"]):not([data-phase="downloading"])', { timeout: 180000 }).catch(() => {})
  const offlineText = await page.textContent('[data-testid="settings-offline"]')
  check('offline status follows the service worker', sw ? offlineText.startsWith('Ready offline') : offlineText.startsWith('Not available offline'), `${sw} · ${offlineText}`)
  check('account status reads out', (await page.textContent('[data-testid="settings-account"]')) === 'Not signed in')
  check('the generation note is behind an ⓘ, not in plain sight', /changes it for this visit only/.test(await page.$eval('[data-testid="settings-generation-info-panel"]', (e) => e.textContent)) && !(await page.isVisible('[data-testid="settings-generation-info-panel"]')))

  hr('5. 390 PX')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(300)
  const fit = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, vw: document.documentElement.clientWidth }))
  check('no sideways scroll at 390 px', fit.sw <= fit.vw, JSON.stringify(fit))
  check('no console errors', errors.length === 0, errors.slice(0, 3).join(' | '))
} finally {
  await browser?.close()
  preview.stop()
}

log(`\n${checks - failures.length}/${checks} checks passed`)
if (failures.length) {
  log(`FAILED:\n  - ${failures.join('\n  - ')}`)
  process.exit(1)
}
