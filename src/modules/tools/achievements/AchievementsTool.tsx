import { useMemo } from 'react'
import { InfoTip } from '../../../components/ds/InfoTip'
import { useAchievements } from '../../../data/achievements'
import { RIBBONS_FROM_GENERATION, ribbonsForGame, useRibbons } from '../../../data/ribbons'
import { getDocument } from '../../../store/documentStore'
import { trackerDocument } from '../../battle-frontier/tracker/trackerStore'
import { speciesEntries } from '../../dex/entrySources'
import { useTeamBuilderData } from '../../team-builder/store'
import { defaultGameOfGeneration, gamesInGeneration, generationOfGame } from '../../version-group/games'
import { progressionDocument, EMPTY_PROGRESSION } from '../progression/progressionStore'
import { findTool } from '../registry'
import { ToolResult, ToolShell } from '../ToolShell'
import { evaluate, facts, nothingSaved, REGIONAL_DEX, type SavedData, type Scope } from './achievementRules'
import './achievements.css'

const TOOL = findTool('achievements')!

/**
 * W4-3 Achievements (mockup public/mockups/achievements.html, owner-approved
 * 2026-12-19): a dashboard worked out from saved data, scoped to the selected
 * generation. Nothing on it is ticked; the badges come from the Progression Guide.
 */
export function AchievementsTool() {
  return (
    <ToolShell
      toolKey={TOOL.key}
      title={TOOL.label}
      gate={TOOL.gate!}
      info={<p>Worked out from what you have saved; nothing to tick here.</p>}
    >
      {({ generation }) => <AchievementsBody key={generation} generation={generation} />}
    </ToolShell>
  )
}

/** The Nuzlocke document, read through its registered handle (or straight from storage before it is defined). */
function nuzlockeRuns(): { game: string; status: string }[] {
  const doc = getDocument('nuzlocke')
  let raw: unknown
  if (doc) raw = doc.read()
  else {
    try {
      raw = JSON.parse(localStorage.getItem('pokeapp:nuzlocke:v1') ?? 'null')
    } catch {
      raw = null
    }
  }
  const runs = (raw as { runs?: unknown } | null)?.runs
  return Array.isArray(runs)
    ? runs.filter((r): r is { game: string; status: string } => typeof r?.game === 'string').map((r) => ({ game: r.game, status: String(r.status) }))
    : []
}

function AchievementsBody({ generation }: { generation: number }) {
  const records = useAchievements()
  const ribbons = useRibbons(generation >= RIBBONS_FROM_GENERATION)
  const tb = useTeamBuilderData()
  const progression = progressionDocument.useDocument() ?? EMPTY_PROGRESSION
  const tracker = trackerDocument.useDocument()

  const scope = useMemo<Scope>(() => {
    const games = gamesInGeneration(generation).map((v) => v.name)
    const defaultGame = defaultGameOfGeneration(generation)?.name ?? null
    const species = speciesEntries({ generation, isAll: false })
    const dex = defaultGame ? REGIONAL_DEX[defaultGame] : undefined
    const earnable: Record<string, string[]> = {}
    if (ribbons) for (const game of games) earnable[game] = ribbonsForGame(ribbons, generation, game).earnable.map((r) => r.id)
    return {
      generation,
      games,
      national: species.map((s) => s.id),
      regional: dex ? { label: dex.label, ids: species.filter((s) => s.pokedex_numbers?.[dex.key] != null).map((s) => s.id) } : null,
      earnable,
      defaultGame,
      generationOfGame,
    }
  }, [generation, ribbons])

  const saved: SavedData = {
    collection: tb.collection ?? [],
    teams: tb.teams,
    builds: tb.builds,
    badges: progression.badges,
    frontier: { runs: tracker.runs, battles: tracker.battles },
    nuzlocke: nuzlockeRuns(),
  }
  const f = facts(saved, scope)

  if (!records) return <ToolResult reason="Loading…" />
  if (nothingSaved(f)) return <ToolResult reason="Nothing saved yet" />
  const list = evaluate(records, f, generation)
  const pct = (have: number, need: number) => `${need ? Math.min(100, (have / need) * 100) : 0}%`
  const card: [string, string, string][] = [
    ['entries', 'Collection Pokémon', String(f.entries)],
    ...(f.shiny != null ? [['shiny', 'Shiny', String(f.shiny)] as [string, string, string]] : []),
    ['teams', 'Teams / Builds', `${f.teams} / ${f.builds}`],
    ...(f.ribbons != null ? [['ribbons', 'Ribbons', String(f.ribbons)] as [string, string, string]] : []),
    ...(f.frontierBest != null ? [['frontier', 'Best Frontier streak', String(f.frontierBest)] as [string, string, string]] : []),
    ['nuzlocke', 'Nuzlocke runs won', `${f.nuzlocke.completed} / ${f.nuzlocke.started}`],
    ['badges', 'Badges', String(f.badges)],
  ]
  const dex = [
    { id: 'national', label: `National #1–${f.national.need}`, have: f.national.have, need: f.national.need },
    ...(f.regional ? [{ id: 'regional', label: f.regional.label, have: f.regional.have, need: f.regional.need }] : []),
  ]

  return (
    <ToolResult>
      <div className="ac" data-layout="achievements" data-testid="ac">
        <div className="ac-sec" data-layout="ach-dex">
          <span className="ac-caps">Pokédex</span>
          {dex.map((d) => (
            <div key={d.id} className="ac-prog" data-testid={`ac-dex-${d.id}`} data-have={d.have} data-need={d.need}>
              <span>{d.label}</span>
              <span className="num">
                {d.have} / {d.need}
              </span>
              <span className="ac-bar" role="progressbar" aria-valuenow={d.have} aria-valuemax={d.need} aria-label={d.label}>
                <span style={{ width: pct(d.have, d.need) }} />
              </span>
            </div>
          ))}
        </div>
        <div className="ac-sec" data-layout="ach-card">
          <span className="ac-caps">Trainer card</span>
          <ul className="ac-rows">
            {card.map(([id, label, value]) => (
              <li key={id} data-testid={`ac-card-${id}`}>
                <span>{label}</span>
                <span className="num">{value}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="ac-sec" data-layout="ach-list">
          <span className="ac-caps">Achievements</span>
          <ul className="ac-rows" data-testid="ac-list">
            {list.map((a) => (
              <li key={a.id} data-testid={`ac-${a.id}`} data-done={a.done ? 'true' : undefined} data-have={a.have} data-need={a.need}>
                <span className="ac-name">
                  {a.name}
                  <InfoTip label={`About ${a.name}`} testId={`ac-info-${a.id}`}>
                    <p>{a.how}</p>
                  </InfoTip>
                </span>
                <span className="num">
                  {a.have} / {a.need}
                  {a.done && <span className="ac-got"> ✓</span>}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </ToolResult>
  )
}
