import { useMemo, useState } from 'react'
import { InfoTip } from '../../../components/ds/InfoTip'
import { SelectField } from '../../../components/ds/SelectField'
import { getSpecies, resolveStatsForGeneration } from '../../../data'
import { speciesEntries } from '../../dex/entrySources'
import { updateEntry, useTeamBuilderData } from '../../team-builder/store'
import type { StatKey, StatNumbers } from '../../team-builder/statMath'
import { findTool } from '../registry'
import { ToolInputs, ToolResult, ToolShell } from '../ToolShell'
import {
  defeatGain,
  defeatsToTarget,
  effortKeys,
  heldItemsFor,
  replay,
  statCap,
  vitaminGain,
  vitaminsFor,
  type Defeated,
  type HeldItem,
  type TrainingEvent,
  type VitaminId,
} from './trainingMath'
import { EMPTY_TRAINING, trainingDocument, type TrainingSession } from './trainingStore'
import './training.css'

const TOOL = findTool('training')!

/**
 * W4-1 Training (mockup public/mockups/training.html, owner-approved 2026-12-19):
 * a Collection Pokémon of the selected generation, a target spread, defeats and
 * vitamins counted under the generation's caps and multipliers; "Save" writes the
 * result into the entry's effort. Graduates the "Training and Optimization" stub.
 */
export function TrainingTool() {
  return (
    <ToolShell
      toolKey={TOOL.key}
      title={TOOL.label}
      gate={TOOL.gate!}
      info={({ generation }) => (
        <p>
          {generation <= 2
            ? 'Stat Exp: each Pokémon defeated adds its base stats (Gen 2’s Special takes its Sp. Atk), doubled by Pokérus, up to 65,535 a stat. A vitamin adds 2,560 while the stat is under 25,600.'
            : 'EVs: each Pokémon defeated adds its EV yield; a Power item adds 4 to its stat, Macho Brace and Pokérus each double. 252 a stat (the games allow 255; the last 3 do nothing at level 100) and 510 in all. A vitamin adds 10 while the stat is under 100.'}{' '}
          Exp. Share is not counted.
        </p>
      )}
    >
      {({ generation }) => <TrainingBody key={generation} generation={generation} />}
    </ToolShell>
  )
}

const LABEL: Record<string, string> = {
  hp: 'HP',
  attack: 'Atk',
  defense: 'Def',
  'special-attack': 'SpA',
  'special-defense': 'SpD',
  speed: 'Spe',
  special: 'Spc',
}
const ITEM_LABEL: Record<HeldItem, string> = {
  none: 'None',
  'macho-brace': 'Macho Brace',
  'power-weight': 'Power Weight',
  'power-bracer': 'Power Bracer',
  'power-belt': 'Power Belt',
  'power-lens': 'Power Lens',
  'power-band': 'Power Band',
  'power-anklet': 'Power Anklet',
}

const gainText = (g: StatNumbers) =>
  Object.entries(g)
    .filter(([, v]) => v)
    .map(([k, v]) => `+${(v as number).toLocaleString('en-US')} ${LABEL[k]}`)
    .join(' · ') || '—'

function defeatedOf(speciesId: number, generation: number): Defeated | null {
  const s = getSpecies(speciesId)
  const v = s?.varieties.find((x) => x.is_default) ?? s?.varieties[0]
  if (!v) return null
  const base: StatNumbers = {}
  const yld: StatNumbers = {}
  for (const e of resolveStatsForGeneration(v, generation)) {
    if (!e.stat) continue
    base[e.stat as StatKey] = e.base_stat
    yld[e.stat as StatKey] = e.effort
  }
  return { base, yield: yld }
}

function TrainingBody({ generation }: { generation: number }) {
  const tb = useTeamBuilderData()
  const doc = trainingDocument.useDocument() ?? EMPTY_TRAINING
  const entries = useMemo(
    () => (tb.collection ?? []).filter((c) => c.generation === generation).sort((a, b) => a.seq - b.seq),
    [tb.collection, generation],
  )
  const species = useMemo(
    () => speciesEntries({ generation, isAll: false }).sort((a, b) => a.display_name.localeCompare(b.display_name)),
    [generation],
  )
  const [entryId, setEntryId] = useState<string | null>(null)
  const entry = entries.find((e) => e.id === entryId) ?? entries[0] ?? null
  const [foe, setFoe] = useState<number>(77) // Ponyta: 1 Speed
  const [vitamin, setVitamin] = useState<VitaminId>('carbos')
  const keys = effortKeys(generation)

  if (!entry) {
    return <ToolResult reason={`No Gen ${generation} Pokémon in your Collection yet.`} />
  }
  const session: TrainingSession = doc.sessions[entry.id] ?? {
    targets: {},
    events: [],
    pokerus: entry.pokerus === 'infected',
    item: 'none',
  }
  const write = (patch: Partial<TrainingSession>) =>
    trainingDocument.update((d) => ({ ...d, sessions: { ...d.sessions, [entry.id]: { ...session, ...patch } } }))
  const mods = { pokerus: session.pokerus, item: heldItemsFor(generation).includes(session.item) ? session.item : 'none' }
  const now = replay(generation, entry.effort, session.events, (id) => defeatedOf(id, generation), mods)
  const foeData = defeatedOf(foe, generation)
  const gain = foeData ? defeatGain(generation, foeData, mods) : {}
  const toTarget = defeatsToTarget(generation, now, session.targets, gain)
  const vGain = vitaminGain(generation, vitamin, now)
  const total = keys.reduce((s, k) => s + (now[k] ?? 0), 0)
  const add = (e: TrainingEvent) => {
    const last = session.events[session.events.length - 1]
    const same =
      last &&
      last.kind === e.kind &&
      (e.kind === 'defeat' ? last.kind === 'defeat' && last.speciesId === e.speciesId : last.kind === 'vitamin' && last.vitamin === e.vitamin)
    write({ events: same ? [...session.events.slice(0, -1), { ...last, count: last.count + 1 }] : [...session.events, e] })
  }
  const entryName = entry.nickname.trim() || getSpecies(entry.speciesId)?.display_name || `#${entry.speciesId}`

  return (
    <>
      <ToolInputs>
        <SelectField
          label="Pokémon"
          data-testid="trn-entry"
          options={entries.map((e) => ({
            value: e.id,
            label: `${e.nickname.trim() || getSpecies(e.speciesId)?.display_name} · ${getSpecies(e.speciesId)?.display_name} Lv ${e.level}`,
          }))}
          value={entry.id}
          onChange={(e) => setEntryId(e.target.value)}
        />
        <label className="trn-pokerus">
          <input type="checkbox" data-testid="trn-pokerus" checked={session.pokerus} onChange={(e) => write({ pokerus: e.target.checked })} />
          Pokérus ×2
        </label>
        {heldItemsFor(generation).length > 1 && (
          <SelectField
            label="Held item"
            data-testid="trn-item"
            options={heldItemsFor(generation).map((i) => ({ value: i, label: ITEM_LABEL[i] }))}
            value={mods.item}
            onChange={(e) => write({ item: e.target.value as HeldItem })}
          />
        )}
        <div className="trn-row" data-layout="training-defeat">
          <SelectField
            label="Defeated"
            data-testid="trn-foe"
            options={species.map((s) => ({ value: String(s.id), label: s.display_name }))}
            value={String(foe)}
            onChange={(e) => setFoe(Number(e.target.value))}
          />
          <span className="num trn-gain" data-testid="trn-foe-gain">
            {gainText(gain)}
            {toTarget != null && (
              <InfoTip label="How many more" testId="trn-foe-more">
                <p data-testid="trn-foe-more-text">{toTarget} more reach the target.</p>
              </InfoTip>
            )}
          </span>
          <button type="button" className="ghost-button" data-testid="trn-defeat" onClick={() => add({ kind: 'defeat', speciesId: foe, count: 1 })}>
            Defeat
          </button>
        </div>
        <div className="trn-row" data-layout="training-vitamin">
          <SelectField
            label="Vitamin"
            data-testid="trn-vitamin"
            options={vitaminsFor(generation).map((v) => ({ value: v.id, label: v.label }))}
            value={vitamin}
            onChange={(e) => setVitamin(e.target.value as VitaminId)}
          />
          <span className="num trn-gain" data-testid="trn-vitamin-gain">{vGain ? gainText(vGain) : 'No effect'}</span>
          <button type="button" className="ghost-button" data-testid="trn-use" disabled={!vGain} onClick={() => add({ kind: 'vitamin', vitamin, count: 1 })}>
            Use
          </button>
        </div>
      </ToolInputs>
      <ToolResult>
        <div className="tools-compare-scroll" data-layout="training-spread">
          <table className="tools-compare" data-testid="trn-spread">
            <thead>
              <tr>
                <th scope="col">
                  <span className="visually-hidden">Row</span>
                </th>
                {keys.map((k) => (
                  <th key={k} scope="col" className="num">
                    {LABEL[k]}
                  </th>
                ))}
                {generation >= 3 && <th scope="col" className="num">Total</th>}
              </tr>
            </thead>
            <tbody>
              <tr data-row="now">
                <th scope="row">Now</th>
                {keys.map((k) => (
                  <td key={k} className="num" data-stat={k}>
                    {(now[k] ?? 0).toLocaleString('en-US')}
                  </td>
                ))}
                {generation >= 3 && <td className="num" data-testid="trn-total">{total}</td>}
              </tr>
              <tr data-row="target">
                <th scope="row">Target</th>
                {keys.map((k) => (
                  <td key={k} className="num">
                    <input
                      className="trn-target"
                      type="number"
                      min={0}
                      max={statCap(generation)}
                      aria-label={`Target ${LABEL[k]}`}
                      data-testid={`trn-target-${k}`}
                      value={session.targets[k] ?? 0}
                      onChange={(e) =>
                        write({ targets: { ...session.targets, [k]: Math.max(0, Math.min(statCap(generation), Number(e.target.value) || 0)) } })
                      }
                    />
                  </td>
                ))}
                {generation >= 3 && <td className="num">{keys.reduce((s, k) => s + (session.targets[k] ?? 0), 0)}</td>}
              </tr>
              <tr data-row="left">
                <th scope="row">Left</th>
                {keys.map((k) => (
                  <td key={k} className="num" data-stat={k}>
                    {Math.max(0, (session.targets[k] ?? 0) - (now[k] ?? 0)).toLocaleString('en-US')}
                  </td>
                ))}
                {generation >= 3 && <td className="num">{keys.reduce((s, k) => s + Math.max(0, (session.targets[k] ?? 0) - (now[k] ?? 0)), 0)}</td>}
              </tr>
            </tbody>
          </table>
        </div>
        <ul className="fact-rows" data-testid="trn-log" data-layout="training-log">
          {session.events.map((e, i) => (
            <li key={i}>
              <span className="fact-label">
                {e.kind === 'defeat' ? getSpecies(e.speciesId)?.display_name : vitaminsFor(generation).find((v) => v.id === e.vitamin)?.label} ×{e.count}
              </span>
            </li>
          ))}
        </ul>
        <div className="trn-actions" data-layout="training-commit">
          <button
            type="button"
            className="ghost-button"
            data-testid="trn-undo"
            disabled={session.events.length === 0}
            onClick={() => {
              const last = session.events[session.events.length - 1]
              write({ events: last.count > 1 ? [...session.events.slice(0, -1), { ...last, count: last.count - 1 }] : session.events.slice(0, -1) })
            }}
          >
            Undo
          </button>
          <button
            type="button"
            className="ghost-button"
            data-testid="trn-save"
            disabled={session.events.length === 0}
            onClick={() => {
              updateEntry(entry.id, { effort: now })
              write({ events: [] })
            }}
          >
            Save to {entryName}
          </button>
          <InfoTip label="About saving">
            <p>Writes the Now row into the Collection entry’s {generation <= 2 ? 'Stat Exp' : 'effort values'} and clears this session’s log.</p>
          </InfoTip>
        </div>
      </ToolResult>
    </>
  )
}
