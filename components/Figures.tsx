'use client'
import { useState, useId, useEffect, type PointerEvent } from 'react'
import { ArrowLeft, ArrowRight, Pause, Play, RotateCcw } from 'lucide-react'
import type { Block } from '@/lib/schemas'
import { type Result, emptyResult } from '@/lib/progress'
type Props = {
  b: Extract<Block, { type: 'breakdown' | 'diagram' }>
  prior?: Result
  save?: (r: Result) => void
}
type Point = { x: number; y: number }
const bound = (n: number, max: number) => Math.max(0, Math.min(n, max))
function Stage({
  nodes,
  links,
  active,
  focus,
}: {
  nodes: string[]
  links: { from: number; to: number }[]
  active: number
  focus: (i: number) => void
}) {
  const marker = useId()
  const [positions, setPositions] = useState<Record<number, Point>>({})
  const [drag, grab] = useState<number>()
  const cols = nodes.length <= 4 ? 2 : 3
  const height = Math.ceil(nodes.length / cols) * 130
  const points = nodes.map(
    (_, i) =>
      positions[i] ?? {
        x:
          ((Math.floor(i / cols) % 2 ? cols - 1 - (i % cols) : i % cols) * 600) / cols + 300 / cols,
        y: Math.floor(i / cols) * 130 + 65,
      }
  )
  function move(e: PointerEvent<SVGSVGElement>) {
    if (drag === undefined) return
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(
      e.currentTarget.getScreenCTM()!.inverse()
    )
    setPositions({
      ...positions,
      [drag]: { x: bound(pt.x - 40, 520) + 40, y: bound(pt.y - 40, height - 80) + 40 },
    })
  }
  const destination = links[active]?.to ?? (links.length ? 0 : active)
  return (
    <div className="figureStage">
      <svg
        viewBox={`0 0 600 ${height}`}
        onPointerMove={move}
        onPointerUp={() => grab(undefined)}
        onPointerCancel={() => grab(undefined)}
        aria-label="Interactive concept network"
      >
        <defs>
          <marker
            id={marker}
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto"
          >
            <path d="M0 0L10 5L0 10Z" fill="currentColor" />
          </marker>
        </defs>
        {links.map(({ from, to }, i) => {
          const a = points[from],
            b = points[to],
            dx = b.x - a.x,
            dy = b.y - a.y,
            d = Math.hypot(dx, dy)
          if (d < 60) return null
          return (
            <line
              key={i}
              x1={a.x + (dx * 28) / d}
              y1={a.y + (dy * 28) / d}
              x2={b.x - (dx * 30) / d}
              y2={b.y - (dy * 30) / d}
              stroke={i === active ? 'var(--accent)' : 'currentColor'}
              opacity={i === active ? 1 : 0.38}
              strokeWidth={i === active ? 4 : 2}
              className={i === active ? 'activeEdge' : ''}
              markerEnd={`url(#${marker})`}
            />
          )
        })}
        <circle
          className="movingRing"
          r="35"
          strokeWidth={2}
          stroke="var(--accent)"
          fill="none"
          style={{
            transform: 'translate(' + points[destination].x + 'px,' + points[destination].y + 'px)',
          }}
        />
        {nodes.map((label, i) => {
          const point = points[i],
            on = destination === i,
            from = links[active]?.from === i
          return (
            <g
              key={i}
              transform={`translate(${point.x} ${point.y})`}
              tabIndex={0}
              role="button"
              aria-label={'Explore ' + label}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId)
                grab(i)
                focus(i)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  focus(i)
                } else if (e.key.startsWith('Arrow')) {
                  e.preventDefault()
                  setPositions({
                    ...positions,
                    [i]: {
                      x:
                        40 +
                        bound(
                          point.x -
                            40 +
                            (e.key === 'ArrowRight' ? 10 : e.key === 'ArrowLeft' ? -10 : 0),
                          520
                        ),
                      y:
                        40 +
                        bound(
                          point.y -
                            40 +
                            (e.key === 'ArrowDown' ? 10 : e.key === 'ArrowUp' ? -10 : 0),
                          height - 80
                        ),
                    },
                  })
                }
              }}
            >
              <title>{label}</title>
              <circle
                r="27"
                fill={on ? 'var(--accent)' : from ? 'var(--ink)' : 'var(--paper)'}
                stroke="currentColor"
                strokeWidth="2"
              />
              <text
                y="7"
                textAnchor="middle"
                fill={on ? 'var(--button)' : from ? 'var(--paper)' : 'currentColor'}
              >
                {String(i + 1).padStart(2, '0')}
              </text>
              <text
                x={bound(point.x, 510) < 90 ? 90 - point.x : point.x > 510 ? 510 - point.x : 0}
                y={point.y > height - 55 ? -38 : 50}
                textAnchor="middle"
                fill="currentColor"
              >
                {label.length > 16 ? label.slice(0, 15) + '…' : label}
              </text>
            </g>
          )
        })}
      </svg>
      <div className="between">
        <small>Drag nodes or use arrow keys.</small>
        <button onClick={() => setPositions({})}>
          <RotateCcw size={14} />
          Reset layout
        </button>
      </div>
    </div>
  )
}
export function FigureSequence({ b, prior = emptyResult, save }: Props) {
  const diagram = b.type === 'diagram'
  const nodes = diagram ? b.nodes : b.steps.map((s) => s.title)
  const links = diagram ? b.edges : nodes.slice(1).map((_, i) => ({ from: i, to: i + 1 }))
  const count = diagram ? links.length || nodes.length : nodes.length
  const [frame, setFrame] = useState(Math.min(prior.frame ?? 0, count - 1)),
    [playing, play] = useState(false)
  const [selected, select] = useState<number>()
  const active = diagram ? frame : frame - 1
  const edge = diagram ? b.edges[active] : null
  function jump(n: number) {
    const next = bound(n, count - 1)
    setFrame(next)
    select(undefined)
    save?.({ ...prior, frame: next })
    play(false)
  }
  useEffect(() => {
    if (!playing) return
    if (frame >= count - 1) {
      play(false)
      return
    }
    const timer = setTimeout(() => {
      if (!document.hidden) {
        setFrame(frame + 1)
        save?.({ ...prior, frame: frame + 1 })
      } else play(false)
    }, 4000)
    return () => clearTimeout(timer)
  }, [count, frame, playing, prior, save])
  return (
    <section className="sequence stack">
      <h3>{b.text}</h3>
      <Stage
        nodes={nodes}
        links={links}
        active={active}
        focus={(i) => {
          const n = diagram && links.length ? links.findIndex((e) => e.to === i || e.from === i) : i
          if (n >= 0) jump(n)
          select(i)
        }}
      />
      <div className="between sequenceNav">
        <button
          className="outline"
          aria-label={playing ? 'Pause sequence' : 'Play sequence'}
          onClick={() => {
            if (!playing && frame === count - 1) jump(0)
            play(!playing)
          }}
        >
          {playing ? <Pause size={16} /> : <Play size={16} />}
        </button>
        <button aria-label="Previous frame" disabled={!frame} onClick={() => jump(frame - 1)}>
          <ArrowLeft />
        </button>
        <span className="mono">
          {diagram ? 'Link' : 'Stage'} {frame + 1} / {count}
        </span>
        <button
          aria-label="Next frame"
          disabled={frame === count - 1}
          onClick={() => jump(frame + 1)}
        >
          <ArrowRight />
        </button>
      </div>
      <div key={frame} className="stageDetail" aria-live="polite">
        {selected !== undefined && diagram && (
          <div className="mono">Selected · {nodes[selected]}</div>
        )}
        {diagram ? (
          edge ? (
            <>
              <strong>
                {nodes[edge.from]} → {nodes[edge.to]}
              </strong>
              <p>{edge.label}</p>
            </>
          ) : (
            nodes[frame]
          )
        ) : (
          <>
            <strong>{b.steps[frame].title}</strong>
            <p>{b.steps[frame].detail}</p>
          </>
        )}
      </div>
    </section>
  )
}
