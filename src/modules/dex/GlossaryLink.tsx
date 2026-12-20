import type { ReactNode } from 'react'
import { useGlossary } from '../../data/glossary'
import { useNav } from '../nav/navContext'

/**
 * A label that opens its Glossary term (W4-4: the species Info labels). Plain text
 * until the curated file has loaded, or when the term is missing; then a text
 * button in the label's own ink, no underline (the app's cross-link affordance).
 */
export function GlossaryLink({ id, children }: { id: string; children: ReactNode }) {
  const nav = useNav()
  const load = useGlossary()
  const term = load.status === 'ready' ? load.terms.find((t) => t.id === id) : undefined
  if (!term) return <>{children}</>
  return (
    <button
      type="button"
      className="glossary-label-link"
      data-testid={`glossary-link-${id}`}
      title={`${term.term}: in the Glossary`}
      onClick={() => nav.navigate('glossary', term.no)}
    >
      {children}
    </button>
  )
}
