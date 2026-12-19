/**
 * After install, fetch the partitions the service worker did NOT precache (the Gen 5+
 * learnsets: see PRECACHE_MAX_GENERATION in manifest.ts), so they work offline too
 * before anyone opens them. Each fetch goes through the worker's CacheFirst rule
 * (`pokeapp-version-group-data`), exactly as a first view would, so nothing here
 * duplicates the cache logic.
 *
 * Quiet by design: one file at a time, low priority, skipped when the browser asks to
 * save data or when there is no controlling worker (dev, first load before install),
 * stopped at the first network failure (offline: the next session tries again).
 */
import { dataUrl, listVersionGroups } from './loader'
import { PRECACHE_MAX_GENERATION } from './manifest'

export interface WarmupResult {
  fetched: number
  alreadyCached: number
  skipped: null | 'no-service-worker' | 'save-data' | 'offline'
}

export function warmupUrls(): string[] {
  return listVersionGroups()
    .filter((v) => (v.generation_id ?? 99) > PRECACHE_MAX_GENERATION)
    .map((v) => dataUrl(v.learnsets_path))
}

/**
 * Where the warm-up stands, for Settings (W2-2): a tiny external store the page
 * reads with useSyncExternalStore. `phase` is the last run's outcome, or
 * 'downloading' while one runs; done/total count the Gen 5+ learnset files.
 */
export interface OfflineState {
  phase: 'idle' | 'downloading' | 'done' | 'save-data' | 'offline' | 'no-service-worker'
  done: number
  total: number
}
let state: OfflineState = { phase: 'idle', done: 0, total: 0 }
const listeners = new Set<() => void>()
function setState(next: OfflineState) {
  state = next
  listeners.forEach((l) => l())
}
export const getOfflineState = (): OfflineState => state
export function subscribeOffline(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/**
 * Fetch every Gen 5+ learnset not yet cached. The data-saver skip stays (owner
 * default 15); `force` is Settings' "Download now", which overrides it.
 */
export async function warmRemainingPartitions({ force = false } = {}): Promise<WarmupResult> {
  const result: WarmupResult = { fetched: 0, alreadyCached: 0, skipped: null }
  const urls = warmupUrls()
  if (typeof navigator === 'undefined' || !navigator.serviceWorker?.controller || typeof caches === 'undefined') {
    setState({ phase: 'no-service-worker', done: 0, total: urls.length })
    return { ...result, skipped: 'no-service-worker' }
  }
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
  if (connection?.saveData && !force) {
    let cached = 0
    for (const url of urls) if (await caches.match(url)) cached++
    setState({ phase: cached === urls.length ? 'done' : 'save-data', done: cached, total: urls.length })
    return { ...result, alreadyCached: cached, skipped: 'save-data' }
  }
  setState({ phase: 'downloading', done: 0, total: urls.length })
  for (const url of urls) {
    if (await caches.match(url)) {
      result.alreadyCached++
    } else {
      try {
        const res = await fetch(url, { priority: 'low' } as RequestInit)
        if (res.ok) {
          await res.arrayBuffer()
          result.fetched++
        }
      } catch {
        setState({ phase: 'offline', done: result.fetched + result.alreadyCached, total: urls.length })
        return { ...result, skipped: 'offline' }
      }
    }
    setState({ phase: 'downloading', done: result.fetched + result.alreadyCached, total: urls.length })
  }
  const complete = result.fetched + result.alreadyCached === urls.length
  setState({ phase: complete ? 'done' : 'offline', done: result.fetched + result.alreadyCached, total: urls.length })
  return result
}

/** Settings' "Download now": the same warm-up, past the data-saver skip. */
export function downloadNow(): Promise<WarmupResult> {
  return warmRemainingPartitions({ force: true }).then((detail) => {
    window.dispatchEvent(new CustomEvent('pokeapp:offline-warmup', { detail }))
    return detail
  })
}

export function scheduleWarmup(delayMs = 4000) {
  if (typeof navigator === 'undefined' || !navigator.serviceWorker) return
  const run = () =>
    setTimeout(() => {
      void warmRemainingPartitions().then((detail) =>
        window.dispatchEvent(new CustomEvent('pokeapp:offline-warmup', { detail })),
      )
    }, delayMs)
  if (navigator.serviceWorker.controller) run()
  else navigator.serviceWorker.addEventListener('controllerchange', run, { once: true })
}
