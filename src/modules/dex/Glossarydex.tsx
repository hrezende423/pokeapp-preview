import { IconArrowLeft } from '@tabler/icons-react'
import { useMemo } from 'react'
import { InfoTip } from '../../components/ds/InfoTip'
import {
  GLOSSARY_CATEGORIES,
  noteRows,
  termInGeneration,
  useGlossary,
  type GlossaryTerm,
} from '../../data/glossary'
import { useNav } from '../nav/navContext'
import { useVersionGroup } from '../version-group/context'
import { DexPageShell } from './DexPageShell'
import { glossaryEntries } from './entrySources'
import './glossary.css'

/**
 * The Glossary (W4-4, mockup public/mockups/glossary.html, owner-approved
 * 2026-12-19): a Poképedia dex, so its text is its content and it keeps its
 * definitions (the owner's exception to "less text"). The list is terms by
 * category, hairline rows; an entry adds one row per generation where the
 * meaning differs, merged across generations that read the same, then links.
 */

function GlossaryList({
  terms,
  onSelect,
}: {
  terms: GlossaryTerm[]
  onSelect: (no: number) => void
}) {
  const byCategory = GLOSSARY_CATEGORIES.map((c) => ({
    category: c,
    terms: terms.filter((t) => t.category === c).sort((a, b) => a.term.localeCompare(b.term)),
  })).filter((g) => g.terms.length > 0)
  return (
    <div className="glossary" data-layout="glossary-list" data-testid="glossary-list">
      {byCategory.map((g) => (
        <div key={g.category} className="glossary-category" data-category={g.category}>
          <h2 className="glossary-category-name">{g.category}</h2>
          <ul className="glossary-rows">
            {g.terms.map((t) => (
              <li key={t.id} className="glossary-row" data-term={t.id}>
                <button
                  type="button"
                  className="glossary-term"
                  data-testid={`glossarydex-row-${t.no}`}
                  onClick={() => onSelect(t.no)}
                >
                  {t.term}
                </button>
                <span className="glossary-def">{t.definition}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}

const genLabel = (from: number, to: number) => (from === to ? `Gen ${from}` : `Gen ${from}–${to}`)

function GlossaryDetail({ term, all, onBack }: { term: GlossaryTerm; all: GlossaryTerm[]; onBack: () => void }) {
  const nav = useNav()
  const { generation, isAll } = useVersionGroup()
  const rows = noteRows(term)
  const related = term.related
    .map((id) => all.find((t) => t.id === id))
    .filter((t): t is GlossaryTerm => !!t && (isAll || termInGeneration(t, generation)))
  return (
    <div
      className="entity-detail entity-column glossary-detail"
      data-testid="glossarydex-detail"
      data-entry-id={term.no}
      data-term={term.id}
      data-layout="glossary-term"
    >
      <div className="pokedex-back-row" data-layout="term-back">
        <button type="button" className="pokedex-back" data-testid="entity-back" onClick={onBack}>
          <IconArrowLeft size={18} stroke={1.5} aria-hidden focusable="false" />
          Glossary
        </button>
      </div>
      <div data-layout="term-head">
        <h2 className="entity-detail-name" data-testid="glossarydex-name">
          {term.term}
          <InfoTip label="Source" testId="glossarydex-source">
            <p>Source: {term.source}</p>
          </InfoTip>
        </h2>
        <p className="glossary-detail-category">{term.category}</p>
      </div>
      <p className="glossary-detail-def" data-layout="term-definition" data-testid="glossarydex-definition">
        {term.definition}
      </p>
      {rows.length > 0 && (
        <ul className="glossary-gens" data-layout="term-generations" data-testid="glossarydex-generations">
          {rows.map((r) => (
            <li
              key={r.from}
              className="glossary-gen"
              data-from={r.from}
              data-current={!isAll && generation >= r.from && generation <= r.to ? 'true' : undefined}
            >
              <span className="glossary-gen-label">{genLabel(r.from, r.to)}</span>
              <span>{r.note}</span>
            </li>
          ))}
        </ul>
      )}
      {related.length > 0 && (
        <p className="glossary-related" data-layout="term-related" data-testid="glossarydex-related">
          {related.map((t, i) => (
            <span key={t.id}>
              {i > 0 && ' · '}
              <button
                type="button"
                className="glossary-link"
                data-testid={`glossarydex-related-${t.id}`}
                onClick={() => nav.navigate('glossary', t.no)}
              >
                {t.term}
              </button>
            </span>
          ))}
        </p>
      )}
    </div>
  )
}

export function Glossarydex() {
  const { generation, isAll } = useVersionGroup()
  const load = useGlossary()
  const all = load.status === 'ready' ? load.terms : null
  const entries = useMemo(
    () => (all ? glossaryEntries({ generation, isAll }) : []),
    [all, generation, isAll],
  )
  if (load.status === 'error') {
    return <p className="subtitle" data-testid="glossarydex-error">Could not load the glossary: {load.message}</p>
  }
  return (
    <DexPageShell
      dexId="glossary"
      entries={entries}
      entryId={(t) => t.no}
      list={({ entries: visible, onSelect }) => <GlossaryList terms={visible} onSelect={onSelect} />}
      detail={({ entry, onBack }) => <GlossaryDetail term={entry} all={all ?? []} onBack={onBack} />}
    />
  )
}
