import { defineDocument } from '../../../store/documentStore'

/**
 * W2-4: the badges ticked per game (owner default 24: only badges tick), a
 * versioned, synced document of its own. Registered eagerly by tools/pages.ts.
 */
export interface ProgressionDoc {
  schemaVersion: 1
  badges: Record<string, string[]>
}

export const EMPTY_PROGRESSION: ProgressionDoc = { schemaVersion: 1, badges: {} }

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x != null && !Array.isArray(x)

function normalise(raw: unknown): ProgressionDoc {
  const doc = (isObject(raw) ? raw : {}) as Partial<ProgressionDoc>
  const badges: Record<string, string[]> = {}
  for (const [game, list] of Object.entries(isObject(doc.badges) ? doc.badges : {})) {
    if (Array.isArray(list)) badges[game] = list.filter((x): x is string => typeof x === 'string')
  }
  return { ...doc, schemaVersion: 1, badges }
}

export const progressionDocument = defineDocument<ProgressionDoc>({
  name: 'progression',
  key: 'pokeapp:progression:v1',
  version: 1,
  migrations: {},
  empty: EMPTY_PROGRESSION,
  normalise,
  sync: true,
})
