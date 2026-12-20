import { useEffect, useMemo, useRef, useState } from 'react'
import { loadTrainers } from '../../data/trainers'
import { trainerGamesInScope } from '../dex/entrySources'
import { useNav } from '../nav/navContext'
import { useVersionGroup } from '../version-group/context'
import { setGameInGeneration } from '../version-group/gameInGeneration'
import { MAX_HITS_PER_CATEGORY, searchAllDexes } from './searchCategories'
import { loadGlossary } from '../../data/glossary'

/**
 * One search box, eight dexes.
 *
 * Lives in the app bar so it is reachable from every module, and searches whatever
 * the dexes are currently listing -- it holds no index of its own. Results are
 * grouped, and a group with no match is absent rather than shown empty.
 *
 * Clicking a result switches to that entry's dex and opens its detail in one
 * update, via the nav context that owns both pieces of state. A trainer opens the
 * Trainer Dex on the trainer's game (`pageOnly`, searchCategories.ts).
 *
 * TRAINERS LOAD ON THE FIRST KEYSTROKE, one partition per game of the generation
 * (the Trainer Dex's own files, cached by data/trainers.ts and precached by the
 * service worker), so a session that never searches never fetches them.
 */
export function GlobalSearch() {
  const { generation, isAll } = useVersionGroup()
  const nav = useNav()
  const [term, setTerm] = useState('')
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)

  const hasTerm = term.trim().length > 0
  const [trainersLoaded, setTrainersLoaded] = useState(0)
  useEffect(() => {
    if (!hasTerm) return
    let live = true
    loadGlossary().then(
      () => live && setTrainersLoaded((n) => n + 1),
      () => {},
    )
    for (const game of trainerGamesInScope({ generation, isAll })) {
      loadTrainers(game.name).then(
        () => live && setTrainersLoaded((n) => n + 1),
        () => {},
      )
    }
    return () => {
      live = false
    }
  }, [hasTerm, generation, isAll])

  const { groups, total } = useMemo(
    () => searchAllDexes({ generation, isAll }, term),
    // trainersLoaded: a partition arriving widens the trainer group.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [generation, isAll, term, trainersLoaded],
  )

  // Close on Escape or a click elsewhere: the panel overlays the dex below it, so
  // leaving it open while the user works underneath would obscure their own list.
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    const onPointerDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointerDown)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [open])

  const showPanel = open && hasTerm

  return (
    <div className="global-search" ref={wrapRef} data-testid="global-search-wrap">
      <input
        type="search"
        className="global-search-input"
        data-testid="global-search"
        placeholder="Search all dexes…"
        aria-label="Search species, moves, items, abilities, berries, natures, egg groups and trainers"
        aria-expanded={showPanel}
        aria-controls={showPanel ? 'global-search-results' : undefined}
        value={term}
        onChange={(e) => {
          setTerm(e.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
      />

      {showPanel && (
        <div
          className="global-search-panel"
          id="global-search-results"
          data-testid="global-search-results"
          data-total={total}
          data-group-count={groups.length}
          role="region"
          aria-label="Search results"
        >
          {groups.length === 0 ? (
            <p className="subtitle" data-testid="global-search-empty" role="status">
              No match for “{term.trim()}”
              {isAll ? '' : ` in Gen ${generation}`}
            </p>
          ) : (
            groups.map(({ category, hits, total: groupTotal }) => (
              <div
                className="gs-group"
                key={category.key}
                data-testid={`gs-group-${category.key}`}
                data-count={hits.length}
                data-total={groupTotal}
              >
                <p className="gs-group-head" data-testid={`gs-group-label-${category.key}`}>
                  {category.label}
                  <span className="subtitle">
                    {groupTotal > MAX_HITS_PER_CATEGORY
                      ? ` ${hits.length} of ${groupTotal}`
                      : ` ${groupTotal}`}
                  </span>
                </p>
                <ul className="gs-hits">
                  {hits.map((hit) => (
                    <li key={hit.key ?? hit.id}>
                      <button
                        type="button"
                        className="gs-hit"
                        data-testid={`gs-hit-${category.key}-${hit.key ?? hit.id}`}
                        data-entry-id={hit.id}
                        data-module={category.moduleId}
                        data-game={hit.game?.name}
                        onClick={() => {
                          if (category.pageOnly) {
                            if (hit.game) setGameInGeneration(category.moduleId, generation, hit.game.name)
                            nav.setModule(category.moduleId)
                          } else {
                            nav.navigate(category.moduleId, hit.id)
                          }
                          setOpen(false)
                        }}
                      >
                        {hit.game ? (
                          <span className="gs-hit-game">{hit.game.label}</span>
                        ) : (
                          <span className="dex-no">#{String(hit.id).padStart(3, '0')}</span>
                        )}
                        <span className="gs-hit-name">{hit.label}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}
