import type { EggGroup, Species } from '../../data'

/**
 * The egg group network: the data and the layout, no React.
 *
 * Mockup: public/mockups/egg-groups-v2.html (owner-approved). The component that
 * draws it is EggGroupGraph.tsx; this file is everything that can be tested
 * without a browser.
 *
 * WHAT A LINK IS: two egg groups, weighted by the species that belong to BOTH,
 * counted over the species the selected generation has. The species list comes
 * from the caller, which takes it from entrySources' speciesEntries -- the
 * Pokédex's own scope -- so the graph cannot count a species the era lacks.
 *
 * ONLY EACH GROUP'S TWO STRONGEST PARTNERS are drawn (the union over all groups),
 * by decision: every pair at once was the rejected first mockup's hairball.
 */

/** Ditto breeds with everything and Undiscovered with nothing: neither is a network node. */
const NOT_A_NODE = new Set(['ditto', 'no-eggs'])

/**
 * Node colours, by the owner's decision: an egg group borrows a TYPE's colour.
 * Keyed by the bundle's stable `name`, not the display name. Water 3 has no type
 * of its own left, so it takes the special-category ink.
 */
export const EGG_GROUP_COLOUR: Record<string, string> = {
  monster: '--color-type-fire',
  water1: '--color-type-water',
  water2: '--color-type-ice',
  water3: '--color-category-ink-special-light',
  bug: '--color-type-bug',
  flying: '--color-type-flying',
  ground: '--color-type-ground', // "Field"
  fairy: '--color-type-fairy',
  plant: '--color-type-grass', // "Grass"
  humanshape: '--color-type-fighting', // "Human-Like"
  mineral: '--color-type-steel',
  indeterminate: '--color-type-ghost', // "Amorphous"
  dragon: '--color-type-dragon',
}

export function graphGroups(groups: EggGroup[]): EggGroup[] {
  return groups.filter((g) => !NOT_A_NODE.has(g.name))
}

export interface EggLink {
  a: number
  b: number
  /** Species in both groups. */
  shared: number
}

/** Every pair of graph groups that shares at least one species, `a < b`. */
export function pairCounts(groupIds: number[], species: Species[]): EggLink[] {
  const inGraph = new Set(groupIds)
  const counts = new Map<string, EggLink>()
  for (const s of species) {
    const ids = [...new Set(s.egg_group_ids ?? [])].filter((id) => inGraph.has(id)).sort((x, y) => x - y)
    for (let i = 0; i < ids.length; i++)
      for (let j = i + 1; j < ids.length; j++) {
        const key = `${ids[i]}-${ids[j]}`
        const link = counts.get(key) ?? { a: ids[i], b: ids[j], shared: 0 }
        link.shared++
        counts.set(key, link)
      }
  }
  return [...counts.values()]
}

/**
 * Each group's `perGroup` heaviest links, as one set. Ties go to the lower
 * partner id so the same data always draws the same graph.
 */
export function strongestLinks(groupIds: number[], all: EggLink[], perGroup = 2): EggLink[] {
  const keep = new Set<EggLink>()
  for (const id of groupIds) {
    const partner = (l: EggLink) => (l.a === id ? l.b : l.a)
    all
      .filter((l) => l.a === id || l.b === id)
      .sort((x, y) => y.shared - x.shared || partner(x) - partner(y))
      .slice(0, perGroup)
      .forEach((l) => keep.add(l))
  }
  return all.filter((l) => keep.has(l))
}

/** The scoped graph: nodes and the links drawn between them. */
export function eggGroupNetwork(groups: EggGroup[], species: Species[]) {
  const nodes = graphGroups(groups)
  const ids = nodes.map((g) => g.id)
  return { nodes, links: strongestLinks(ids, pairCounts(ids, species)) }
}

/* ------------------------------------------------------------------ layout */

export interface LayoutNode {
  id: number
  x: number
  y: number
  vx: number
  vy: number
  r: number
  /** Half the label's width, so the clamp keeps the whole name on the canvas. */
  half: number
}

/** Below this width the canvas is the phone shape: taller than wide, nodes smaller. */
export const NARROW = 600

export const canvasHeight = (width: number) => (width < NARROW ? width * 1.6 : width * 0.7)

/** Link width: one unit per shared species on top of a hairline. */
export const linkWidth = (shared: number, width: number) => 1 + shared * (width < NARROW ? 0.2 : 0.3)

/**
 * A node grows with its connections: the species on its drawn links, summed,
 * square-rooted so Water 1 does not swallow the canvas.
 */
export function nodeRadius(id: number, links: EggLink[], width: number): number {
  const degree = links.filter((l) => l.a === id || l.b === id).reduce((t, l) => t + l.shared, 0)
  return (8 + Math.sqrt(degree) * 2) * (width < NARROW ? 0.7 : 1)
}

/** Deterministic start: the nodes evenly round an ellipse, in bundle order. */
export function initialLayout(ids: number[], links: EggLink[], width: number): LayoutNode[] {
  const height = canvasHeight(width)
  return ids.map((id, j) => {
    const angle = (j / ids.length) * Math.PI * 2
    return {
      id,
      x: width / 2 + width * 0.3 * Math.cos(angle),
      y: height / 2 + height * 0.3 * Math.sin(angle),
      vx: 0,
      vy: 0,
      r: nodeRadius(id, links, width),
      half: 0,
    }
  })
}

/** Below this the layout counts as settled and the animation stops. */
export const SETTLED_HEAT = 0.02

/**
 * One tick of the force simulation, in place; returns the next heat. Every node
 * repels every other (harder when they overlap), links pull toward a rest
 * length, and a weak pull holds the cloud in the middle. `pinned` is the node
 * under the pointer, which follows the pointer instead.
 */
export function stepLayout(
  nodes: LayoutNode[],
  links: EggLink[],
  width: number,
  heat: number,
  pinned: number | null = null,
): number {
  const height = canvasHeight(width)
  const narrow = width < NARROW
  const scale = Math.min(1, width / 900)
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const push = (n: LayoutNode, x: number, y: number) => {
    n.vx += x * heat
    n.vy += y * heat
  }
  nodes.forEach((a, i) => {
    for (const b of nodes.slice(i + 1)) {
      let x = b.x - a.x || 1
      let y = b.y - a.y || 1
      const d = Math.hypot(x, y)
      let q = (9000 * scale) / (d * d)
      const min = a.r + b.r + (narrow ? 44 : 34)
      if (d < min) q += (min - d) * 0.08
      x *= q / d
      y *= q / d
      push(a, -x, -y)
      push(b, x, y)
    }
    push(a, (width / 2 - a.x) * (narrow ? 0.02 : 0.01), (height / 2 - a.y) * (narrow ? 0.008 : 0.016))
  })
  for (const l of links) {
    const a = byId.get(l.a)
    const b = byId.get(l.b)
    if (!a || !b) continue
    let x = b.x - a.x
    let y = b.y - a.y
    const d = Math.hypot(x, y) || 1
    const q = (d - 150 * scale) * 0.004
    x *= q / d
    y *= q / d
    push(a, x, y)
    push(b, -x, -y)
  }
  for (const n of nodes) {
    n.vx *= 0.8
    n.vy *= 0.8
    if (n.id !== pinned) {
      n.x += n.vx
      n.y += n.vy
    }
    clampNode(n, width)
  }
  return heat * 0.985
}

/** Keep the disc and its label (centred under it) inside the canvas. */
export function clampNode(n: LayoutNode, width: number) {
  const height = canvasHeight(width)
  const side = Math.max(n.r + 30, n.half + 4)
  n.x = Math.max(side, Math.min(width - side, n.x))
  n.y = Math.max(n.r + 22, Math.min(height - n.r - 22, n.y))
}

/** A gentle curve: the control point sits off the chord's midpoint, to its left. */
export function linkPath(a: { x: number; y: number }, b: { x: number; y: number }): string {
  const mx = (a.x + b.x) / 2 - (b.y - a.y) * 0.12
  const my = (a.y + b.y) / 2 + (b.x - a.x) * 0.12
  return `M${a.x},${a.y}Q${mx},${my} ${b.x},${b.y}`
}
