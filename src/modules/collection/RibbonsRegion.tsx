import { useState } from 'react'
import { InfoTip } from '../../components/ds/InfoTip'
import { ribbonsForGame, RIBBONS_FROM_GENERATION, useRibbons, type RibbonView } from '../../data/ribbons'

/**
 * The entry form's sixth region, after Record (W4-2, mockup
 * public/mockups/ribbons.html, owner-approved 2026-12-19). Ribbons are ticked by
 * hand into the entry's `ribbons[]` (default 29). Ribbon Master is earned ÷
 * obtainable in the entry's game; event and other-game ribbons are listed but not
 * counted (default 28). Gen 1–2 has no section; no game set, one line.
 */

const CONTESTS = ['cool', 'beauty', 'cute', 'smart', 'tough'] as const
/* The games' own order: contest ranks low to high, the Battle Tower Lv. 50 before Open, the week's days in order. */
const ORDER = ['', '-super', '-great', '-hyper', '-ultra', '-master']
const ID_ORDER = ['champion', 'sinnoh-champion', 'winning', 'victory', 'ability', 'great-ability', 'double-ability', 'multi-ability', 'pair-ability', 'world-ability', 'effort', 'artist', 'alert', 'shock', 'downcast', 'careless', 'relax', 'snooze', 'smile', 'gorgeous', 'royal', 'gorgeous-royal', 'footprint', 'legend']
const rankOf = (id: string) => ORDER.indexOf(ORDER.find((r) => r && id.endsWith(r)) ?? '')
const byGame = (a: RibbonView, b: RibbonView) =>
  a.group === 'contest' && b.group === 'contest'
    ? rankOf(a.id) - rankOf(b.id)
    : (ID_ORDER.indexOf(a.id) + 1 || 99) - (ID_ORDER.indexOf(b.id) + 1 || 99)

const GROUP_LABEL = { league: 'League', tower: 'Battle', memorial: 'Other', contest: 'Contests', event: 'Events' } as const

export function RibbonsRegion({
  generation,
  game,
  earned,
  onChange,
}: {
  generation: number
  game: string | null
  earned: string[]
  onChange: (next: string[]) => void
}) {
  const all = useRibbons(generation >= RIBBONS_FROM_GENERATION)
  const [showOther, setShowOther] = useState(false)
  if (generation < RIBBONS_FROM_GENERATION) return null
  const have = new Set(earned)
  const toggle = (id: string) => onChange(have.has(id) ? earned.filter((x) => x !== id) : [...earned, id])
  const box = (r: RibbonView, label = r.name) => (
    <label key={r.id} className="col-ribbon" title={r.how}>
      <input type="checkbox" checked={have.has(r.id)} data-testid={`col-ribbon-${r.id}`} onChange={() => toggle(r.id)} />
      {label}
    </label>
  )
  const body = () => {
    if (!game) return <p className="col-ribbons-note" data-testid="col-ribbons-nogame">Set the game (Origin)</p>
    if (!all) return <p className="col-ribbons-note">Loading…</p>
    const { earnable, other } = ribbonsForGame(all, generation, game)
    const got = earnable.filter((r) => have.has(r.id)).length
    const contestGroups = CONTESTS.map((c) => ({ c, rows: earnable.filter((r) => r.group === 'contest' && r.contest === c).sort(byGame) })).filter((g) => g.rows.length)
    const rest = (['league', 'tower', 'memorial'] as const).map((g) => ({ g, rows: earnable.filter((r) => r.group === g).sort(byGame) })).filter((x) => x.rows.length)
    return (
      <>
        <div className="col-ribbons-summary" data-layout="col-ribbons-summary">
          <span data-testid="col-ribbons-progress" data-earned={got} data-total={earnable.length}>
            <span className="num">{got}</span> / <span className="num">{earnable.length}</span>
          </span>
          <span className="col-ribbons-bar" role="progressbar" aria-valuenow={got} aria-valuemax={earnable.length} aria-label="Ribbon Master">
            <span style={{ width: `${earnable.length ? (got / earnable.length) * 100 : 0}%` }} />
          </span>
        </div>
        <div className="col-ribbons-groups" data-layout="col-ribbons-groups">
          {contestGroups.map(({ c, rows }) => (
            <div key={c} className="col-ribbons-group">
              <span className="col-ribbons-caps">{c}</span>
              {rows.map((r) => box(r, r.name.replace(/^\w+ Ribbon ?/, '') || 'Normal'))}
            </div>
          ))}
          {rest.map(({ g, rows }) => (
            <div key={g} className="col-ribbons-group">
              <span className="col-ribbons-caps">{GROUP_LABEL[g]}</span>
              {rows.map((r) => box(r, r.name.replace(/ Ribbon$/, '')))}
            </div>
          ))}
        </div>
        {other.length > 0 && (
          <div className="col-ribbons-other" data-layout="col-ribbons-other">
            <button type="button" className="tools-link" data-testid="col-ribbons-other-toggle" aria-expanded={showOther} onClick={() => setShowOther((v) => !v)}>
              Events · other games ({other.length})
            </button>
            <InfoTip label="About these ribbons">
              <p>Not counted: event ribbons and ribbons earned in another game. Tick one if this Pokémon has it.</p>
            </InfoTip>
            {showOther && <div className="col-ribbons-other-list">{other.map((r) => box(r, r.name.replace(/ Ribbon$/, '')))}</div>}
          </div>
        )}
      </>
    )
  }
  return (
    <section className="col-region col-region-ribbons" data-layout="col-ribbons" data-testid="col-ribbons">
      <span className="col-ribbons-label">
        Ribbons
        <InfoTip label="About Ribbon Master">
          <p>Earned ÷ obtainable in this entry’s game.</p>
        </InfoTip>
      </span>
      {body()}
    </section>
  )
}
