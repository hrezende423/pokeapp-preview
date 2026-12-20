import { useSyncExternalStore } from 'react'
import { InfoTip } from '../../components/ds/InfoTip'
import { SelectField } from '../../components/ds/SelectField'
import { ThemeSwitcher } from '../../components/ds/ThemeSwitcher'
import { ScrollArea } from '../../components/ScrollArea'
import { scrollKey } from '../../components/scrollMemory'
import { MAX_SPECIES_ID } from '../../data'
import { useSyncState, type SyncStatus } from '../../sync/teamSync'
import { ALL_GENERATIONS, useVersionGroup } from '../version-group/context'
import './settings.css'
import { downloadNow, getOfflineState, subscribeOffline } from '../../data/offlineWarmup'

/**
 * Settings (U-1, mockup public/mockups/settings.html, owner-approved 2026-12-19):
 * the device's standing preferences, opened from the account menu. Saved on this
 * device, like the theme; nothing here is a synced document.
 *
 * BASE GENERATION is the saved default every visit opens on; the account menu's
 * switch changes the generation for this visit only (owner default 11b). When the
 * two differ, the row says so and offers a reset to the base.
 */

const STATUS: Record<SyncStatus, string> = {
  'signed-out': 'Not signed in',
  syncing: 'syncing',
  synced: 'synced',
  offline: 'offline',
  error: 'sync failed',
}

const label = (g: number | null) => (g == null ? 'All' : `Gen ${g}`)

/** Whether a service worker controls the page: the app is installed for offline use. */
function subscribeController(onChange: () => void) {
  const sw = typeof navigator !== 'undefined' ? navigator.serviceWorker : undefined
  sw?.addEventListener('controllerchange', onChange)
  return () => sw?.removeEventListener('controllerchange', onChange)
}
const controlled = () =>
  typeof navigator !== 'undefined' && !!navigator.serviceWorker?.controller

export function SettingsPage() {
  const { selectedGeneration, setGeneration, baseGeneration, setBaseGeneration, generations } =
    useVersionGroup()
  const sync = useSyncState()
  const offline = useSyncExternalStore(subscribeController, controlled, () => false)
  const warm = useSyncExternalStore(subscribeOffline, getOfflineState, getOfflineState)
  const visitDiffers = selectedGeneration !== baseGeneration

  return (
    <ScrollArea testId="settings-scroll-area" memoryKey={scrollKey('settings')}>
      <div className="settings" data-layout="settings" data-testid="settings">
        <h1 className="settings-title" data-layout="settings-head">
          Settings
        </h1>

        <div className="settings-row" role="group" data-layout="settings-generation">
          <span className="settings-name">
            Base generation
            <InfoTip label="About the base generation" testId="settings-generation-info">
              <p>
                The app opens on this generation. The switch in the account menu changes it for
                this visit only.
              </p>
            </InfoTip>
          </span>
          <div className="settings-value settings-generation">
            <SelectField
              label="Base generation"
              hideLabel
              data-testid="settings-base-generation"
              value={baseGeneration == null ? ALL_GENERATIONS : String(baseGeneration)}
              onChange={(e) =>
                setBaseGeneration(e.target.value === ALL_GENERATIONS ? null : Number(e.target.value))
              }
              options={[
                { value: ALL_GENERATIONS, label: `All (#1-${MAX_SPECIES_ID})` },
                ...generations.map((g) => ({ value: String(g), label: `Gen ${g}` })),
              ]}
            />
            {visitDiffers && (
              <>
                <span className="settings-muted" data-testid="settings-visit">
                  This visit: {label(selectedGeneration)}
                </span>
                <button
                  type="button"
                  className="ghost-button"
                  data-testid="settings-visit-reset"
                  onClick={() => setGeneration(baseGeneration)}
                >
                  Reset
                </button>
              </>
            )}
          </div>
        </div>

        <div className="settings-row" role="group" data-layout="settings-theme">
          <span className="settings-name">Theme</span>
          <div className="settings-value">
            <ThemeSwitcher />
          </div>
        </div>

        <div className="settings-row" role="group" data-layout="settings-offline">
          <span className="settings-name">
            Offline
            <InfoTip label="About offline use">
              <p>
                Dex data, learnsets, encounters and trainers are stored on install. Sprites are
                kept as you view them.
              </p>
            </InfoTip>
          </span>
          <div
            className="settings-value settings-offline"
            data-testid="settings-offline"
            data-ready={offline}
            data-phase={offline ? warm.phase : 'no-service-worker'}
          >
            {!offline ? (
              <span>
                Not available offline
                <InfoTip label="Why not offline">
                  <p>Open the app once with a connection and it installs itself.</p>
                </InfoTip>
              </span>
            ) : warm.phase === 'downloading' ? (
              <>
                <span>
                  <span className="num" data-testid="settings-offline-done">{warm.done}</span> /{' '}
                  <span className="num">{warm.total}</span> files
                </span>
                <span
                  className="settings-bar"
                  role="progressbar"
                  aria-label="Storing for offline"
                  aria-valuenow={warm.done}
                  aria-valuemax={warm.total}
                >
                  <span style={{ width: `${warm.total ? (warm.done / warm.total) * 100 : 0}%` }} />
                </span>
              </>
            ) : warm.phase === 'save-data' || warm.phase === 'offline' ? (
              <>
                <span>
                  Gen 1–4 ready · Gen 5–9 not stored
                  <InfoTip label="Why not stored">
                    <p>
                      {warm.phase === 'save-data'
                        ? 'Data saver is on, so nothing downloads in the background.'
                        : 'The download stopped: the connection dropped.'}
                    </p>
                  </InfoTip>
                </span>
                <button
                  type="button"
                  className="ghost-button"
                  data-testid="settings-offline-download"
                  onClick={() => void downloadNow()}
                >
                  Download now
                </button>
              </>
            ) : (
              <span>{warm.phase === 'idle' ? 'Checking…' : 'Ready offline'}</span>
            )}
          </div>
        </div>

        <div className="settings-row" role="group" data-layout="settings-account">
          <span className="settings-name">Account</span>
          <p className="settings-value" data-testid="settings-account">
            {sync.status === 'signed-out' ? STATUS[sync.status] : `${sync.user} · ${STATUS[sync.status]}`}
          </p>
        </div>
      </div>
    </ScrollArea>
  )
}
