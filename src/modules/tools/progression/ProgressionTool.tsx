import { useEffect, useState } from 'react'
import { InfoTip } from '../../../components/ds/InfoTip'
import { getSpecies } from '../../../data'
import { loadTrainers, type TrainerPartition } from '../../../data/trainers'
import { findTool } from '../registry'
import { ToolResult, ToolShell } from '../ToolShell'
import { buildPath, doneUpTo, kindLabel, type Milestone, type TrainerBundle } from './progressionPath'
import { EMPTY_PROGRESSION, progressionDocument } from './progressionStore'
import './progression.css'

const TOOL = findTool('progression')!

/**
 * W2-4 Progression Guide (mockup public/mockups/progression-guide.html,
 * owner-approved 2026-12-19): one ordered path per game of the generation (the
 * tool's game row), built from the Trainer Dex bundle. Only badges tick; every
 * milestone up to the last ticked badge reads as done.
 */
export function ProgressionTool() {
  return (
    <ToolShell
      toolKey={TOOL.key}
      title={TOOL.label}
      gate={TOOL.gate!}
      gamePicker
      info={
        <p>
          Battles in the walkthrough’s order: rivals, villains, every Gym (its Leader’s ace is the
          level check), the Elite Four and the Champion. Tick a badge: every milestone before it
          reads as done. Parties from the pret disassemblies; order from Bulbapedia’s walkthrough.
        </p>
      }
    >
      {({ game }) => (game ? <ProgressionBody key={game.name} game={game.name} /> : null)}
    </ToolShell>
  )
}

const speciesName = (id: number) => getSpecies(id)?.display_name ?? `#${id}`

function ProgressionBody({ game }: { game: string }) {
  const [bundle, setBundle] = useState<TrainerPartition | null>(null)
  const [error, setError] = useState<string | null>(null)
  const doc = progressionDocument.useDocument() ?? EMPTY_PROGRESSION
  useEffect(() => {
    let live = true
    loadTrainers(game).then(
      (b) => live && setBundle(b),
      (e: unknown) => live && setError(e instanceof Error ? e.message : String(e)),
    )
    return () => {
      live = false
    }
  }, [game])
  if (error) return <ToolResult reason={`No trainer data for this game: ${error}`} />
  if (!bundle) return <ToolResult reason="Loading…" />
  const path: Milestone[] = buildPath(bundle as unknown as TrainerBundle)
  const ticked = doc.badges[game] ?? []
  const done = doneUpTo(path, ticked)
  const badges = path.filter((m) => m.kind === 'badge')
  const got = badges.filter((m) => ticked.includes(m.id)).length
  const toggle = (id: string) =>
    progressionDocument.update((d) => {
      const cur = d.badges[game] ?? []
      return { ...d, badges: { ...d.badges, [game]: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] } }
    })
  return (
    <ToolResult>
      <div className="pg" data-layout="progression" data-testid="pg">
        <div className="pg-summary" data-layout="progression-summary">
          <span data-testid="pg-badges" data-got={got} data-total={badges.length}>
            <span className="num">{got}</span> / <span className="num">{badges.length}</span> badges
          </span>
          <span className="pg-bar" role="progressbar" aria-valuenow={got} aria-valuemax={badges.length} aria-label="Badges">
            <span style={{ width: `${badges.length ? (got / badges.length) * 100 : 0}%` }} />
          </span>
          <InfoTip label="About the path">
            <p>
              It ends at the Champion; Gold, Silver, Crystal, HeartGold and SoulSilver go on to Red.
              Post-game areas are not in it.
            </p>
          </InfoTip>
        </div>
        <ol className="pg-path" data-layout="progression-path" data-testid="pg-path">
          {path.map((m, i) => (
            <li
              key={m.id}
              className="pg-ms"
              data-kind={m.kind}
              data-id={m.id}
              data-done={i <= done ? 'true' : undefined}
              data-testid={`pg-ms-${m.id}`}
            >
              <span className="pg-tick">
                {m.kind === 'badge' && (
                  <input
                    type="checkbox"
                    aria-label={m.title}
                    data-testid={`pg-tick-${m.id}`}
                    checked={ticked.includes(m.id)}
                    onChange={() => toggle(m.id)}
                  />
                )}
              </span>
              <span className="pg-no num">{i + 1}</span>
              <span className="pg-title">{m.title}</span>
              <span className="pg-kind">{kindLabel(m.kind)}</span>
              <span className="pg-refs">
                {m.kind === 'badge' && <span>{`${m.trainer.className} ${m.trainer.name}`}</span>}
                {m.ace && (
                  <span data-testid={m.kind === 'badge' ? `pg-ace-${m.id}` : undefined}>
                    ace {speciesName(m.ace.speciesId)} <span className="num">Lv {m.ace.level}</span>
                  </span>
                )}
                <span className="pg-loc">{m.location}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>
    </ToolResult>
  )
}
