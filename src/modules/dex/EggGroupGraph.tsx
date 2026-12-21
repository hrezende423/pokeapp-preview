import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { EggGroup, Species } from '../../data'
import {
  EGG_GROUP_COLOUR,
  SETTLED_HEAT,
  canvasHeight,
  clampNode,
  eggGroupNetwork,
  initialLayout,
  linkPath,
  linkWidth,
  nodeRadius,
  stepLayout,
  type EggLink,
} from './eggNetwork'
import './eggNetwork.css'

/**
 * The Breeding dex's Network view (mockup: public/mockups/egg-groups-v2.html).
 *
 * React draws the STRUCTURE -- which nodes and links exist, and which are lit --
 * and the simulation writes the POSITIONS straight onto the SVG elements each
 * frame. No position is a React prop, so a re-render (a hover) never fights the
 * animation, and sixty frames a second are not sixty renders.
 *
 * Scope is the caller's: `groups` and `species` come from entrySources, so the
 * graph follows the global generation selector and has no selector of its own.
 */

const reducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

interface Drag {
  id: number
  x: number
  y: number
  moved: boolean
}

export function EggGroupGraph({ groups, species }: { groups: EggGroup[]; species: Species[] }) {
  const { nodes: groupNodes, links } = useMemo(() => eggGroupNetwork(groups, species), [groups, species])
  const wrapRef = useRef<HTMLDivElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const [width, setWidth] = useState(0)
  const [hovered, setHovered] = useState<number | null>(null)
  // The selection carries the links it was made under, and a new scope (the
  // generation changed) derives it back to none: the lit links may not exist
  // any more. The dex query's resetKey pattern -- no effect, no extra render.
  const [pick, setPick] = useState<{ links: EggLink[]; id: number | null }>({ links, id: null })
  const selected = pick.links === links ? pick.id : null
  const toggle = (id: number) =>
    setPick((p) => ({ links, id: (p.links === links ? p.id : null) === id ? null : id }))

  useLayoutEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const measure = () => setWidth(Math.round(el.clientWidth))
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const height = canvasHeight(width)

  const sim = useRef({ heat: 0, raf: 0, running: false, drag: null as Drag | null })

  useEffect(() => {
    const svg = svgRef.current
    if (!svg || width === 0) return
    const state = sim.current
    // Built here, not memoised for render: the simulation owns it and moves it.
    const layout = initialLayout(groupNodes.map((g) => g.id), links, width)
    const byId = new Map(layout.map((n) => [n.id, n]))
    const still = reducedMotion()

    const draw = () => {
      for (const l of links) {
        const a = byId.get(l.a)
        const b = byId.get(l.b)
        const path = svg.querySelector<SVGPathElement>(`[data-link="${l.a}-${l.b}"]`)
        if (a && b && path) path.setAttribute('d', linkPath(a, b))
      }
      for (const n of layout) {
        const g = svg.querySelector<SVGGElement>(`[data-node="${n.id}"]`)
        g?.setAttribute('transform', `translate(${n.x},${n.y})`)
      }
    }
    const loop = () => {
      state.running = true
      state.heat = stepLayout(layout, links, width, state.heat, state.drag?.id ?? null)
      draw()
      if (state.heat > SETTLED_HEAT || state.drag) state.raf = requestAnimationFrame(loop)
      else state.running = false
    }

    // Labels are measured once so the clamp keeps each whole name on the canvas.
    for (const n of layout) {
      const label = svg.querySelector<SVGTextElement>(`[data-node="${n.id}"] text`)
      n.half = label ? label.getComputedTextLength() / 2 : 0
      clampNode(n, width)
    }
    // Most of the settling happens before the first paint; reduced motion does
    // all of it and never animates.
    state.heat = 1
    for (let i = 0; i < (still ? 300 : 120); i++) state.heat = stepLayout(layout, links, width, state.heat)
    draw()
    if (!still) {
      state.heat = 0.5
      loop()
    }

    const wake = (heat: number) => {
      state.heat = Math.max(state.heat, heat)
      if (still) {
        state.heat = stepLayout(layout, links, width, state.heat, state.drag?.id ?? null)
        draw()
      } else if (!state.running) loop()
    }

    const down = (e: PointerEvent) => {
      const g = (e.target as Element).closest<SVGGElement>('[data-node]')
      if (!g) return
      state.drag = { id: Number(g.dataset.node), x: e.clientX, y: e.clientY, moved: false }
      g.setPointerCapture(e.pointerId)
    }
    const move = (e: PointerEvent) => {
      const drag = state.drag
      if (!drag) return
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 5) drag.moved = true
      if (!drag.moved) return
      const node = byId.get(drag.id)
      if (!node) return
      const box = svg.getBoundingClientRect()
      node.x = ((e.clientX - box.left) / box.width) * width
      node.y = ((e.clientY - box.top) / box.height) * canvasHeight(width)
      clampNode(node, width)
      wake(0.4)
    }
    const up = () => {
      const drag = state.drag
      state.drag = null
      if (drag && !drag.moved) {
        setPick((p) => ({ links, id: (p.links === links ? p.id : null) === drag.id ? null : drag.id }))
        setHovered(null)
      }
    }
    svg.addEventListener('pointerdown', down)
    svg.addEventListener('pointermove', move)
    svg.addEventListener('pointerup', up)
    svg.addEventListener('pointercancel', up)
    return () => {
      cancelAnimationFrame(state.raf)
      state.running = false
      state.drag = null
      svg.removeEventListener('pointerdown', down)
      svg.removeEventListener('pointermove', move)
      svg.removeEventListener('pointerup', up)
      svg.removeEventListener('pointercancel', up)
    }
  }, [groupNodes, links, width])

  const focus = hovered ?? selected
  const near = new Set<number>(focus == null ? [] : [focus])
  for (const l of links)
    if (focus != null && (l.a === focus || l.b === focus)) {
      near.add(l.a)
      near.add(l.b)
    }
  const colourOf = (g: EggGroup) => `var(${EGG_GROUP_COLOUR[g.name] ?? '--color-border-strong'})`
  const focusGroup = groupNodes.find((g) => g.id === focus)

  return (
    <div ref={wrapRef} className="egg-graph" data-layout="egg-graph" data-testid="egg-graph">
      {width > 0 && (
        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${height}`}
          width={width}
          height={height}
          role="group"
          aria-label="Strongest egg group connections"
          data-testid="egg-graph-svg"
          data-focus={focus ?? ''}
          onClick={() => setPick({ links, id: null })}
        >
          <g>
            {links.map((l) => {
              const on = focus != null && (l.a === focus || l.b === focus)
              return (
                <path
                  key={`${l.a}-${l.b}`}
                  data-link={`${l.a}-${l.b}`}
                  data-testid={`egg-graph-link-${l.a}-${l.b}`}
                  data-shared={l.shared}
                  className={`egg-graph-link${on ? ' on' : ''}${focus != null && !on ? ' off' : ''}`}
                  strokeWidth={linkWidth(l.shared, width)}
                  style={on && focusGroup ? { stroke: colourOf(focusGroup) } : undefined}
                />
              )
            })}
          </g>
          {groupNodes.map((g) => {
            const r = nodeRadius(g.id, links, width)
            const on = g.id === focus
            return (
              <g
                key={g.id}
                data-node={g.id}
                data-testid={`egg-graph-node-${g.id}`}
                className={`egg-graph-node${on ? ' on' : ''}${focus != null && !near.has(g.id) ? ' off' : ''}`}
                tabIndex={0}
                role="button"
                aria-label={g.display_name}
                aria-pressed={selected === g.id}
                onPointerEnter={(e) => {
                  if (e.pointerType === 'mouse' && !sim.current.drag) setHovered(g.id)
                }}
                onPointerLeave={() => {
                  if (!sim.current.drag) setHovered(null)
                }}
                onClick={(e) => e.stopPropagation()}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter' && e.key !== ' ') return
                  e.preventDefault()
                  toggle(g.id)
                }}
              >
                <circle
                  r={r}
                  style={{
                    fill: `color-mix(in srgb, ${colourOf(g)} 35%, var(--color-bg-surface))`,
                    stroke: colourOf(g),
                  }}
                />
                <text textAnchor="middle" y={r + 14}>
                  {g.display_name}
                </text>
              </g>
            )
          })}
        </svg>
      )}
    </div>
  )
}
