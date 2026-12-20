import { defineDocument } from '../../../store/documentStore'
import type { StatNumbers } from '../../team-builder/statMath'
import type { HeldItem, TrainingEvent } from './trainingMath'

/**
 * W4-1: training sessions, one per Collection entry, as their own versioned and
 * synced document (owner default 27). "Save" writes the result into the entry's
 * effort and clears that entry's session. Registered eagerly (tools/pages.ts
 * imports it) so a Saved-documents import finds it.
 */
export interface TrainingSession {
  targets: StatNumbers
  events: TrainingEvent[]
  pokerus: boolean
  item: HeldItem
}

export interface TrainingDoc {
  schemaVersion: 1
  sessions: Record<string, TrainingSession>
}

export const EMPTY_TRAINING: TrainingDoc = { schemaVersion: 1, sessions: {} }

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x != null && !Array.isArray(x)

function normalise(raw: unknown): TrainingDoc {
  const doc = (isObject(raw) ? raw : {}) as Partial<TrainingDoc>
  const sessions: Record<string, TrainingSession> = {}
  for (const [id, s] of Object.entries(isObject(doc?.sessions) ? doc.sessions : {})) {
    if (!isObject(s)) continue
    sessions[id] = {
      targets: isObject(s.targets) ? (s.targets as StatNumbers) : {},
      events: Array.isArray(s.events) ? (s.events as TrainingEvent[]) : [],
      pokerus: s.pokerus === true,
      item: typeof s.item === 'string' ? (s.item as HeldItem) : 'none',
    }
  }
  return { ...doc, schemaVersion: 1, sessions }
}

export const trainingDocument = defineDocument<TrainingDoc>({
  name: 'training',
  key: 'pokeapp:training:v1',
  version: 1,
  migrations: {},
  empty: EMPTY_TRAINING,
  normalise,
  sync: true,
})
