/**
 * W2-4 Progression Guide: one ordered path per game, built from the Trainer Dex's
 * own bundle (pret disassembly parties, placed in Bulbapedia walkthrough order:
 * each trainer's `appearances[].order`, source revisions in the bundle's
 * `sources`). Pure, so a suite runs it in Node on the JSON files.
 *
 * The path holds the battles that mark a playthrough: rivals, villain bosses,
 * every Gym badge (with its Leader's ace as the level check, owner default 23),
 * the Elite Four and the Champion. It ends at the Champion; Gold/Silver/Crystal and
 * HeartGold/SoulSilver go on through Kanto to Red (owner default 22). Post-game
 * areas (Sevii Islands, the Battle Frontier, Stark Mountain) are not in it.
 */

export type MilestoneKind = 'rival' | 'villain' | 'badge' | 'elite-four' | 'champion' | 'final'

export interface Milestone {
  /** Stable within a game: the badge's id for badges, else the trainer id. */
  id: string
  kind: MilestoneKind
  title: string
  trainer: { id: string; name: string; className: string }
  location: string
  order: number
  ace: { speciesId: number; level: number } | null
  /** For badges: the badge's name. */
  badge?: string
}

interface TrainerLike {
  id: string
  class_id: string
  name: string
  party: { species_id: number; level: number }[]
  appearances?: { source: string; order: number; location: string; variant?: string | null }[]
}

export interface TrainerBundle {
  version_group: string
  classes: Record<string, { name: string }>
  trainers: TrainerLike[]
}

/** Badge by Leader, per region (Bulbapedia "Badge"). */
const BADGES: Record<string, Record<string, string>> = {
  kanto1: { Brock: 'Boulder', Misty: 'Cascade', 'Lt. Surge': 'Thunder', Erika: 'Rainbow', Koga: 'Soul', Sabrina: 'Marsh', Blaine: 'Volcano', Giovanni: 'Earth' },
  kanto2: { Brock: 'Boulder', Misty: 'Cascade', 'Lt. Surge': 'Thunder', 'Lt.Surge': 'Thunder', Erika: 'Rainbow', Janine: 'Soul', Sabrina: 'Marsh', Blaine: 'Volcano', Blue: 'Earth' },
  johto: { Falkner: 'Zephyr', Bugsy: 'Hive', Whitney: 'Plain', Morty: 'Fog', Chuck: 'Storm', Jasmine: 'Mineral', Pryce: 'Glacier', Clair: 'Rising' },
  hoenn: { Roxanne: 'Stone', Brawly: 'Knuckle', Wattson: 'Dynamo', Flannery: 'Heat', Norman: 'Balance', Winona: 'Feather', 'Tate&Liza': 'Mind', 'Tate & Liza': 'Mind', Wallace: 'Rain', Juan: 'Rain' },
  sinnoh: { Roark: 'Coal', Gardenia: 'Forest', Maylene: 'Cobble', 'Crasher Wake': 'Fen', Wake: 'Fen', Fantina: 'Relic', Byron: 'Mine', Candice: 'Icicle', Volkner: 'Beacon' },
}

interface GameRules {
  regions: string[]
  eliteFour: string[]
  champion: string[]
  /** The last milestone's trainer name: the path stops after it. */
  final?: string
}

const KANTO_E4 = ['Lorelei', 'Bruno', 'Agatha', 'Lance']
const JOHTO_E4 = ['Will', 'Koga', 'Bruno', 'Karen']
const HOENN_E4 = ['Sidney', 'Phoebe', 'Glacia', 'Drake']
const SINNOH_E4 = ['Aaron', 'Bertha', 'Flint', 'Lucian']

export const GAME_RULES: Record<string, GameRules> = {
  'red-blue': { regions: ['kanto1'], eliteFour: KANTO_E4, champion: [] },
  yellow: { regions: ['kanto1'], eliteFour: KANTO_E4, champion: [] },
  'firered-leafgreen': { regions: ['kanto1'], eliteFour: KANTO_E4, champion: [] },
  'gold-silver': { regions: ['johto', 'kanto2'], eliteFour: JOHTO_E4, champion: ['Lance'], final: 'Red' },
  crystal: { regions: ['johto', 'kanto2'], eliteFour: JOHTO_E4, champion: ['Lance'], final: 'Red' },
  'heartgold-soulsilver': { regions: ['johto', 'kanto2'], eliteFour: JOHTO_E4, champion: ['Lance'], final: 'Red' },
  'ruby-sapphire': { regions: ['hoenn'], eliteFour: HOENN_E4, champion: ['Steven'] },
  emerald: { regions: ['hoenn'], eliteFour: HOENN_E4, champion: ['Wallace'] },
  'diamond-pearl': { regions: ['sinnoh'], eliteFour: SINNOH_E4, champion: ['Cynthia'] },
  platinum: { regions: ['sinnoh'], eliteFour: SINNOH_E4, champion: ['Cynthia'] },
}

/* Rivals by class; Ruby/Sapphire file May, Brendan and Wally under a generic class. */
const RIVAL = /RIVAL|BARRY/
const RIVAL_NAMES = new Set(['May', 'Brendan', 'Wally'])
const isRival = (t: TrainerLike) => RIVAL.test(t.class_id) || (/POKEMON_TRAINER/.test(t.class_id) && RIVAL_NAMES.has(t.name))
const VILLAIN = /GIOVANNI|BOSS|MAGMA_LEADER|AQUA_LEADER|GALACTIC_BOSS|COMMANDER|EXECUTIVE|ADMIN/

const KIND_TITLE: Record<MilestoneKind, string> = {
  rival: 'Rival',
  villain: 'Villain',
  badge: 'Badge',
  'elite-four': 'Elite Four',
  champion: 'Champion',
  final: 'Final battle',
}
export const kindLabel = (k: MilestoneKind) => KIND_TITLE[k]

export function buildPath(bundle: TrainerBundle): Milestone[] {
  const rules = GAME_RULES[bundle.version_group]
  if (!rules) return []
  const badgeOf = (name: string) => {
    for (const r of rules.regions) if (BADGES[r][name]) return BADGES[r][name]
    return null
  }
  // Every walkthrough battle, in the walkthrough's order.
  const battles = bundle.trainers
    .flatMap((t) => (t.appearances ?? []).filter((a) => a.source === 'walkthrough').map((a) => ({ t, a })))
    .sort((x, y) => x.a.order - y.a.order)
  const out: Milestone[] = []
  const seen = new Set<string>()
  let championSeen = false
  // Gen 1 and FRLG: the Champion is the rival fought right after the Elite Four.
  let e4Done = 0
  for (const { t, a } of battles) {
    const className = bundle.classes[t.class_id]?.name ?? t.class_id
    const ace = t.party.length
      ? t.party.reduce((best, p) => (p.level > best.level ? { speciesId: p.species_id, level: p.level } : best), { speciesId: t.party[0].species_id, level: t.party[0].level })
      : null
    const push = (kind: MilestoneKind, key: string, title: string, badge?: string) => {
      if (seen.has(key)) return
      seen.add(key)
      out.push({ id: key, kind, title, trainer: { id: t.id, name: t.name, className }, location: a.location, order: a.order, ace, badge })
    }
    const badge = badgeOf(t.name)
    const isGym = badge && !isRival(t) && !rules.eliteFour.includes(t.name) && !rules.champion.includes(t.name)
    // Giovanni is a Leader only at Viridian; Blue only as a Leader (Gen 2/4).
    const atGym = isGym && (t.name !== 'Giovanni' || /Viridian/.test(a.location)) && (t.name !== 'Blue' || /LEADER|^BLUE$/.test(t.class_id))
    if (atGym) push('badge', `badge-${badge!.toLowerCase()}`, `${badge} Badge`, badge!)
    else if (rules.eliteFour.includes(t.name) && !(t.name === 'Lance' && rules.champion.includes('Lance') && e4Done >= 4)) {
      if (!seen.has(`e4-${t.name}`)) e4Done++
      push('elite-four', `e4-${t.name}`, `Elite Four ${t.name}`)
    } else if (e4Done >= 4 && (rules.champion.includes(t.name) || (rules.champion.length === 0 && (isRival(t) || /CHAMPION/.test(t.class_id))))) {
      push('champion', 'champion', `Champion ${t.name}`)
      championSeen = true
    } else if (championSeen && rules.final && t.name === rules.final) {
      push('final', 'final', `${t.name}`)
      break
    } else if (!championSeen && isRival(t)) {
      // One fight per place: Emerald's Brendan and May are the same battle, by the player's gender.
      const key = `rival-${a.location}`
      const prev = out.find((m) => m.id === key)
      if (prev && !prev.title.includes(t.name)) prev.title += ` / ${t.name}`
      else push('rival', key, `Rival ${t.name}`)
    }
    else if (!championSeen && VILLAIN.test(t.class_id)) push('villain', `villain-${a.order}`, `${className} ${t.name}`)
    if (championSeen && !rules.final) break
  }
  return out
}

/** Ticks are badges only (owner default 24); a milestone is done when a later badge is ticked. */
export function doneUpTo(path: Milestone[], ticked: string[]): number {
  let last = -1
  path.forEach((m, i) => {
    if (m.kind === 'badge' && ticked.includes(m.id)) last = i
  })
  return last
}
