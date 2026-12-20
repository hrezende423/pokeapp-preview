import { useEffect, useMemo, useState } from 'react'
import { InfoTip } from '../../../components/ds/InfoTip'
import { Tabs } from '../../../components/ds/Navigation'
import { SelectField } from '../../../components/ds/SelectField'
import { getEggGroup, getLocation, getMove, getSpecies, loadEncounters, type Species } from '../../../data'
import { speciesEntries } from '../../dex/entrySources'
import { hatchFacts } from '../../pokedex/speciesFacts'
import { findTool } from '../registry'
import { ToolInputs, ToolResult, ToolShell } from '../ToolShell'
import { useLearnRows } from '../useLearnRows'
import { breedingChain, eggMovesOf, hatchlings, type BreedingResult, type Chain } from './breedingMath'
import {
  columnOf,
  compatibility,
  DITTO_ID,
  eggGroupBridges,
  RULE_COLUMNS,
  RULE_ROWS,
  type EggSpecies,
} from './breedingRules'

const TOOL = findTool('16')!

/**
 * #16 Breeding Planner (W2-5, mockup public/mockups/breeding-planner.html,
 * owner-approved 2026-12-19): five tabs inside the tool's game row (no new
 * selector). Egg moves is the original breeding chain, now for up to four moves.
 */
const TABS = ['Compatibility', 'Egg moves', 'Ditto', 'Rules', 'Egg groups'] as const
type Tab = (typeof TABS)[number]

export function BreedingTool() {
  const [tab, setTab] = useState<Tab>('Compatibility')
  return (
    <ToolShell toolKey={TOOL.key} title={TOOL.label} gate={TOOL.gate!} gamePicker>
      {({ generation, game }) =>
        game ? (
          <>
            <div className="brd-tabs" data-layout="breeding-tabs" data-testid="brd-tabs">
              <Tabs tabs={[...TABS]} active={tab} onSelect={(t) => setTab(t as Tab)} />
            </div>
            <div data-layout="breeding-body" data-testid={`brd-panel-${tab.toLowerCase().replace(/\s+/g, '-')}`}>
              {tab === 'Compatibility' && <CompatibilityTab key={`${generation}-${game.name}`} generation={generation} game={game.name} />}
              {tab === 'Egg moves' && <EggMovesTab key={`${generation}-${game.name}`} generation={generation} game={game.name} />}
              {tab === 'Ditto' && <DittoTab key={game.name} game={game.name} />}
              {tab === 'Rules' && <RulesTab game={game.name} />}
              {tab === 'Egg groups' && <EggGroupsTab generation={generation} />}
            </div>
          </>
        ) : null
      }
    </ToolShell>
  )
}

const name = (id: number) => getSpecies(id)?.display_name ?? `#${id}`
const moveName = (id: number) => getMove(id)?.display_name ?? `#${id}`
const groupName = (id: number) => getEggGroup(id)?.display_name ?? `#${id}`

function useGenerationSpecies(generation: number) {
  return useMemo(() => {
    const list = speciesEntries({ generation, isAll: false }).sort((a, b) => a.display_name.localeCompare(b.display_name))
    return { list, byId: new Map(list.map((s) => [s.id, s])) }
  }, [generation])
}

const eggLabel = (e: EggSpecies) =>
  e.incense ? `${name(e.species)} (${name(e.incense.species)} with ${e.incense.item})` : name(e.species)

// -------------------------------------------------------------- Compatibility

function SpeciesPick({ label, list, value, onChange, testId }: { label: string; list: Species[]; value: number; onChange: (id: number) => void; testId: string }) {
  return (
    <SelectField
      label={label}
      options={list.map((s) => ({ value: String(s.id), label: s.display_name }))}
      value={String(value)}
      data-testid={testId}
      onChange={(e) => onChange(Number(e.target.value))}
    />
  )
}

function CompatibilityTab({ generation, game }: { generation: number; game: string }) {
  const { list, byId } = useGenerationSpecies(generation)
  const [a, setA] = useState(4) // Charmander
  const [b, setB] = useState(7) // Squirtle
  const pa = byId.get(a) ?? list[0]
  const pb = byId.get(b) ?? list[1]
  if (!pa || !pb) return null
  const c = compatibility(pa, pb, byId, generation)
  const egg = c.ok ? getSpecies(c.eggs[0].species) : undefined
  const hatch = egg ? hatchFacts(egg, generation, game).steps : null
  return (
    <>
      <ToolInputs>
        <SpeciesPick label="Parent 1" list={list} value={pa.id} onChange={setA} testId="brd-parent-1" />
        <SpeciesPick label="Parent 2" list={list} value={pb.id} onChange={setB} testId="brd-parent-2" />
      </ToolInputs>
      <ToolResult>
        <div data-testid="brd-compat" data-ok={c.ok}>
          <h2 className="calc-section-heading">
            {c.ok ? 'Compatible' : 'Not compatible'}
            <InfoTip label="Why" testId="brd-compat-why">
              <p>{c.why}</p>
            </InfoTip>
          </h2>
          <ul className="fact-rows">
            <li>
              <span className="fact-label">Egg groups</span>
              <span className="fact-value" data-testid="brd-compat-groups">
                {pa.egg_group_ids.map(groupName).join(', ')} · {pb.egg_group_ids.map(groupName).join(', ')}
              </span>
            </li>
            {c.ok ? (
              <>
                <li>
                  <span className="fact-label">Egg</span>
                  <span className="fact-value" data-testid="brd-compat-egg">
                    {c.eggs.map(eggLabel).join(' or ')}
                  </span>
                </li>
                {hatch && (
                  <li>
                    <span className="fact-label">Hatches in</span>
                    <span className="fact-value" data-testid="brd-compat-hatch" data-steps={hatch.steps}>
                      {hatch.atMost ? 'up to ' : ''}
                      <span className="num">{hatch.steps.toLocaleString('en-US')}</span> steps
                      {hatch.flameBody != null && (
                        <>
                          {' · '}
                          <span className="num">{hatch.flameBody.toLocaleString('en-US')}</span> with Flame Body
                        </>
                      )}
                    </span>
                  </li>
                )}
              </>
            ) : (
              c.instead && (
                <li>
                  <span className="fact-label">Instead</span>
                  <span className="fact-value" data-testid="brd-compat-instead">{c.instead}</span>
                </li>
              )
            )}
          </ul>
        </div>
      </ToolResult>
    </>
  )
}

// ------------------------------------------------------------------ Egg moves

const MAX_MOVES = 4

function EggMovesTab({ generation, game }: { generation: number; game: string }) {
  const learn = useLearnRows(game)
  const { list: pool } = useGenerationSpecies(generation)
  const targets = useMemo(
    () => (learn.rows ? hatchlings(learn.rows, pool).sort((a, b) => a.display_name.localeCompare(b.display_name)) : []),
    [learn.rows, pool],
  )
  const [targetId, setTargetId] = useState<number | null>(null)
  const [picked, setPicked] = useState<(number | null)[]>([null, null, null, null])
  const target = targetId ?? targets[0]?.id ?? null
  const eggMoves = useMemo(
    () =>
      learn.rows && target != null
        ? [...eggMovesOf(learn.rows, target)].sort((a, b) => moveName(a).localeCompare(moveName(b)))
        : [],
    [learn.rows, target],
  )
  const moves = picked.map((m, i) => (m != null && eggMoves.includes(m) ? m : i === 0 ? (eggMoves[0] ?? null) : null))
  const chosen = moves.filter((m, i): m is number => m != null && moves.indexOf(m) === i)

  const reason = learn.error
    ? `This game’s learnsets did not load: ${learn.error}`
    : !learn.rows
      ? 'Loading this game’s learnsets…'
      : target == null || chosen.length === 0
        ? 'Pick a Pokémon and one of its egg moves.'
        : null
  const results: [number, BreedingResult][] =
    reason == null && learn.rows && target != null ? chosen.map((m) => [m, breedingChain(learn.rows!, pool, target, m)]) : []
  const first = results[0]?.[1]
  // Fathers who learn two or more of the moves themselves: one breeding passes them together.
  const together = new Map<number, number[]>()
  for (const [m, r] of results) {
    if (!r.ok || r.steps !== 1) continue
    for (const s of r.chains.flatMap((c) => c.sources)) together.set(s.speciesId, [...(together.get(s.speciesId) ?? []), m])
  }
  const multi = [...together].filter(([, ms]) => ms.length > 1).sort((x, y) => y[1].length - x[1].length)

  return (
    <>
      <ToolInputs>
        <SelectField
          label="Pokémon to hatch"
          options={targets.map((s) => ({ value: String(s.id), label: s.display_name }))}
          value={target != null ? String(target) : ''}
          data-testid="brd-species"
          onChange={(e) => setTargetId(Number(e.target.value))}
        />
        {Array.from({ length: MAX_MOVES }, (_, i) => (
          <SelectField
            key={i}
            label={i === 0 ? 'Egg move' : `Egg move ${i + 1}`}
            options={[
              ...(i === 0 ? [] : [{ value: '', label: '—' }]),
              ...eggMoves.map((m) => ({ value: String(m), label: moveName(m) })),
            ]}
            value={moves[i] != null ? String(moves[i]) : ''}
            data-testid={i === 0 ? 'brd-move' : `brd-move-${i + 1}`}
            onChange={(e) => setPicked((p) => p.map((x, k) => (k === i ? (e.target.value ? Number(e.target.value) : null) : x)))}
          />
        ))}
        <InfoTip label="About egg moves">
          <p>
            Gen 2–4: only the father passes an egg move. He must share an egg group with the
            mother, whose species the egg is; Ditto passes nothing. Fathers that are only
            obtainable by trade are included.
          </p>
          <p>Each arrow is a breeding: a male of that line must hatch knowing the move.</p>
        </InfoTip>
      </ToolInputs>
      <ToolResult reason={reason ?? (first && !first.ok ? first.reason : null)}>
        {first?.ok && target != null && (
          <div data-testid="brd-result" data-steps={first.steps}>
            {first.lightBall && (
              <p className="calc-result-note" data-testid="brd-light-ball">
                No father needed: a Pikachu or Raichu parent holding a Light Ball passes {moveName(chosen[0])}.
              </p>
            )}
            <HatchLine speciesId={target} generation={generation} game={game} />
            {multi.length > 0 && (
              <p className="calc-result-note" data-testid="brd-together">
                Together: {multi.slice(0, 3).map(([s, ms]) => `${name(s)} (${ms.map(moveName).join(', ')})`).join('; ')}
              </p>
            )}
            {results.map(([m, r], k) => (
              <div key={m} className="brd-move-result" data-testid={k === 0 ? 'brd-result-1' : `brd-result-${k + 1}`} data-move={m}>
                <h2 className="calc-section-heading">
                  {moveName(m)}
                  {r.ok && <span className="tools-blurb"> · {r.steps === 1 ? '1 breeding' : `${r.steps} breedings`}</span>}
                </h2>
                {r.ok ? (
                  k === 0 ? (
                    <ol className="tools-list" data-testid="brd-steps" data-steps={r.steps}>
                      {r.chains.map((c, i) => (
                        <ChainRow key={i} chain={c} target={target} index={i} />
                      ))}
                    </ol>
                  ) : (
                    <ol className="tools-list">
                      {r.chains.map((c, i) => (
                        <ChainRow key={i} chain={c} target={target} index={i} prefix={`brd-${k + 1}-chain`} />
                      ))}
                    </ol>
                  )
                ) : (
                  <p className="tool-reason">{r.reason}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </ToolResult>
    </>
  )
}

/** The target's hatch steps in this game (src/data/hatchSteps.ts). */
function HatchLine({ speciesId, generation, game }: { speciesId: number; generation: number; game: string }) {
  const species = getSpecies(speciesId)
  const steps = species ? hatchFacts(species, generation, game).steps : null
  if (!species || !steps) return null
  return (
    <p className="calc-result-note" data-testid="brd-hatch" data-steps={steps.steps}>
      Hatches in {steps.atMost ? 'up to ' : ''}
      {steps.steps.toLocaleString('en-US')} steps
      {steps.flameBody != null && ` · ${steps.flameBody.toLocaleString('en-US')} with Flame Body`}
    </p>
  )
}

function ChainRow({ chain, target, index, prefix = 'brd-chain' }: { chain: Chain; target: number; index: number; prefix?: string }) {
  // Nearest the target first, so the reader's order is the reverse: far end first.
  const lines = [...chain.via].reverse()
  return (
    <li
      className="tools-item"
      data-testid={`${prefix}-${index + 1}`}
      data-via={chain.via.join(',')}
      data-sources={chain.sources.map((s) => s.speciesId).join(',')}
    >
      <span>
        {chain.sources.map((s, k) => (
          <span key={s.speciesId}>
            {k > 0 && ', '}
            {name(s.speciesId)} <span className="tools-blurb">({s.how.join(', ')})</span>
          </span>
        ))}
      </span>
      <span className="tools-blurb">{[...lines.map((id) => name(id)), name(target)].join(' → ')}</span>
    </li>
  )
}

// ---------------------------------------------------------------------- Ditto

function DittoTab({ game }: { game: string }) {
  const [places, setPlaces] = useState<string[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    loadEncounters(game).then(
      (p) => {
        if (!live) return
        const ids = [...new Set((p.bySpecies.get(DITTO_ID) ?? []).map((r) => r.location_id))]
        setPlaces(ids.map((id) => getLocation(id)?.display_name ?? `#${id}`).sort())
      },
      (e: unknown) => live && setError(e instanceof Error ? e.message : String(e)),
    )
    return () => {
      live = false
    }
  }, [game])
  return (
    <ToolResult reason={error}>
      <div data-testid="brd-ditto">
        <h2 className="calc-section-heading">
          Ditto
          <InfoTip label="About Ditto">
            <p>
              Breeds with any Pokémon outside the Undiscovered group, genderless ones included, and
              never with another Ditto. The Egg is the other parent’s species, at its lowest stage.
              Ditto passes no egg moves.
            </p>
          </InfoTip>
        </h2>
        <ul className="fact-rows">
          <li>
            <span className="fact-label">Breeds with</span>
            <span className="fact-value">Any but Undiscovered and Ditto</span>
          </li>
          <li>
            <span className="fact-label">Egg moves</span>
            <span className="fact-value">None</span>
          </li>
          <li>
            <span className="fact-label">Locations</span>
            <span className="fact-value" data-testid="brd-ditto-places" data-count={places?.length ?? ''}>
              {places == null ? 'Loading…' : places.length ? places.join(' · ') : 'Not found in the wild'}
            </span>
          </li>
        </ul>
      </div>
    </ToolResult>
  )
}

// ---------------------------------------------------------------------- Rules

function RulesTab({ game }: { game: string }) {
  const current = columnOf(game)
  return (
    <ToolResult>
      <div className="tools-compare-scroll">
        <table className="tools-compare brd-rules" data-testid="brd-rules">
          <thead>
            <tr>
              <th scope="col">
                Rule
                <InfoTip label="About the rules">
                  <p>
                    Bulbapedia, “Pokémon breeding”; the steps and Flame Body rows come from the pret
                    disassemblies. All four columns show, so a difference is visible.
                  </p>
                </InfoTip>
              </th>
              {RULE_COLUMNS.map((c) => (
                <th key={c.id} scope="col" data-column={c.id} data-current={c.id === current ? 'true' : undefined}>
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {RULE_ROWS.map((r) => (
              <tr key={r.label}>
                <th scope="row">{r.label}</th>
                {RULE_COLUMNS.map((c) => (
                  <td key={c.id} data-column={c.id} data-current={c.id === current ? 'true' : undefined}>
                    {r.values[c.id]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ToolResult>
  )
}

// ----------------------------------------------------------------- Egg groups

function EggGroupsTab({ generation }: { generation: number }) {
  const { list } = useGenerationSpecies(generation)
  const bridges = useMemo(() => eggGroupBridges(list), [list])
  return (
    <ToolResult>
      <div className="tools-compare-scroll">
        <table className="tools-compare" data-testid="brd-bridges">
          <thead>
            <tr>
              <th scope="col">Group</th>
              <th scope="col">Group</th>
              <th scope="col" className="num">
                Bridges
                <InfoTip label="About bridges">
                  <p>Species in both groups: the links a breeding chain crosses between them.</p>
                </InfoTip>
              </th>
              <th scope="col">Species</th>
            </tr>
          </thead>
          <tbody>
            {bridges.map((b) => (
              <tr key={`${b.a}-${b.b}`} data-pair={`${b.a}-${b.b}`} data-count={b.species.length}>
                <td>{groupName(b.a)}</td>
                <td>{groupName(b.b)}</td>
                <td className="num">{b.species.length}</td>
                <td className="tools-blurb">
                  {b.species.slice(0, 4).map(name).join(', ')}
                  {b.species.length > 4 ? '…' : ''}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ToolResult>
  )
}
