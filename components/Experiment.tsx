'use client'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Pause, Play, RotateCcw, Move3d } from 'lucide-react'
import { compile, defaultsFor, type Design, type Frame } from '@/lib/simulations/studio'
import type { Scope } from '@/lib/simulations/expression'

const colors = {
  ink: 'var(--ink)',
  accent: 'var(--accent)',
  muted: 'var(--muted)',
  blue: '#478ee6',
  green: '#279977',
  purple: '#ad78dc',
}
const format = (v: number) => (Number.isFinite(v) ? Number(v.toPrecision(5)).toString() : '—')
const valid = (values: number[]) => values.every((v) => Number.isFinite(v) && Math.abs(v) <= 1e6)
function Scene({
  frame,
  design,
  angle,
  rotate,
}: {
  frame: Frame
  design: Design
  angle: number[]
  rotate: (a: number[]) => void
}) {
  const drag = useRef<number[] | null>(null)
  const three = design.dimension === '3D'
  const [yaw, pitch] = angle
  function project(x: number, y: number, z: number) {
    if (!three) return [400 + x * 40, 240 - y * 40, 0]
    const dx = x * Math.cos(yaw) + z * Math.sin(yaw),
      dz = z * Math.cos(yaw) - x * Math.sin(yaw)
    return [
      400 + dx * 40,
      240 - 40 * (y * Math.cos(pitch) - dz * Math.sin(pitch)),
      dz * Math.cos(pitch) + y * Math.sin(pitch),
    ]
  }
  const pieces: { depth: number; node: ReactNode }[] = []
  let issue = !frame.values.every(Number.isFinite)
  frame.shapes.forEach(({ layer: l, points }, j) => {
    const color = colors[l.color ?? 'ink']
    const { kind } = l
    let path = '',
      start = true
    points.forEach((p, i) => {
      if (!valid(p)) {
        issue = true
        start = true
        return
      }
      const [x, y, d] = project(p[0], p[1], p[2]),
        [ex, ey, ed] = project(p[3], p[4], p[5])
      const radius = Math.max(0, Math.min(900, 40 * p[6]))
      const key = j + '-' + i
      const a = Math.atan2(ey - y, ex - x)
      if (three && (kind === 'rect' || kind === 'ring')) {
        const outline =
          kind === 'rect'
            ? [[x, y, d], project(p[3], p[1], p[2]), [ex, ey, ed], project(p[0], p[4], p[5])]
            : Array.from({ length: 48 }, (_, k) => {
                const a = (k * Math.PI) / 24
                return project(
                  p[0] + (Math.cos(a) * radius) / 40,
                  p[1] + (Math.sin(a) * radius) / 40,
                  p[2]
                )
              })
        pieces.push({
          depth: kind === 'rect' ? (d + ed) / 2 : d,
          node: (
            <polygon
              key={key}
              points={outline.map(([a, b]) => a.toFixed(2) + ',' + b.toFixed(2)).join(' ')}
              stroke={color}
              strokeWidth={3}
              fill={kind === 'rect' ? color : 'none'}
              fillOpacity=".27"
            />
          ),
        })
        return
      }
      if (kind === 'curve') {
        path += (start ? 'M' : 'L') + x.toFixed(2) + ' ' + y.toFixed(2)
        start = false
        return
      }
      const endpoint = kind === 'arrow' || kind === 'line' || kind === 'rect'
      pieces.push({
        depth: endpoint ? (d + ed) / 2 : d,
        node: (
          <g key={key} stroke={color} fill={color} strokeWidth={3} strokeLinejoin="round">
            {kind === 'point' && (
              <>
                <circle cx={x} cy={y} r={radius} stroke="var(--paper)" strokeWidth={1.5} />
                {three && (
                  <circle
                    cx={x - radius * 0.27}
                    cy={y - radius * 0.28}
                    r={radius * 0.28}
                    fill="white"
                    opacity=".45"
                    stroke="none"
                  />
                )}
              </>
            )}
            {kind === 'ring' && <circle cx={x} cy={y} r={radius} fill="none" />}
            {kind === 'rect' && (
              <rect
                x={Math.min(x, ex)}
                y={Math.min(y, ey)}
                width={Math.abs(ex - x)}
                height={Math.abs(ey - y)}
                fillOpacity=".27"
              />
            )}
            {kind === 'label' && (
              <text
                x={x}
                y={y}
                stroke="var(--paper)"
                strokeWidth={5}
                paintOrder="stroke"
                fontSize="24"
                textAnchor="middle"
                dominantBaseline="central"
              >
                {l.text}
              </text>
            )}
            {(kind === 'line' || kind === 'arrow') && <line x1={x} y1={y} x2={ex} y2={ey} />}
            {kind === 'arrow' && (
              <path
                d="M0 0 L-14 -6 L-14 6 Z"
                transform={'translate(' + ex + ' ' + ey + ') rotate(' + (a * 180) / Math.PI + ')'}
              />
            )}
          </g>
        ),
      })
    })
    if (path)
      pieces.push({
        depth: 0,
        node: (
          <path
            key={j}
            d={path}
            stroke={color}
            strokeWidth="3.5"
            fill="none"
            strokeLinejoin="round"
          />
        ),
      })
  })
  return (
    <>
      <svg
        className="labDrawing"
        viewBox="0 0 800 480"
        role="img"
        aria-label={design.title + (three ? '. Drag or use arrow keys to rotate.' : '')}
        tabIndex={three ? 0 : undefined}
        onPointerDown={(e) => {
          if (!three) return
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current = [e.clientX, e.clientY, yaw, pitch]
        }}
        onPointerMove={(e) => {
          const a = drag.current
          if (a) rotate([a[2] + (e.clientX - a[0]) * 0.014, a[3] + (e.clientY - a[1]) * 0.014])
        }}
        onLostPointerCapture={() => {
          drag.current = null
        }}
        onKeyDown={(e) => {
          if (!three || !e.key.startsWith('Arrow')) return
          e.preventDefault()
          rotate([
            yaw + (e.key === 'ArrowRight' ? 0.12 : e.key === 'ArrowLeft' ? -0.12 : 0),
            pitch + (e.key === 'ArrowDown' ? 0.12 : e.key === 'ArrowUp' ? -0.12 : 0),
          ])
        }}
      >
        {pieces.sort((a, b) => a.depth - b.depth).map((x) => x.node)}
      </svg>
      {issue && (
        <small role="alert">Some values are undefined here. Adjust a slider or reset.</small>
      )}
    </>
  )
}
export function Experiment({
  design,
  values,
  adjust,
}: {
  design: Design
  values: Scope
  adjust: (s: Scope) => void
}) {
  const run = useMemo(() => compile(design), [design])
  const [t, seek] = useState(0),
    [playing, play] = useState(false),
    [angle, rotate] = useState([0, 0])
  useEffect(() => {
    if (!playing) return
    let last = performance.now(),
      id = 0
    function tick(time: number) {
      const dt = time - last
      if (dt >= 32) {
        last = time
        seek((v) => (v + Math.min(80, dt) / 1000) % design.duration)
      }
      id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [playing, design.duration])
  const frame = run(values, t)
  return (
    <div className="labBench">
      <div className="labViewport">
        <div className="between">
          <span className="mono row">
            {design.dimension === '3D' ? (
              <>
                <Move3d size={17} /> Drag to rotate
              </>
            ) : (
              '2D simulation'
            )}
          </span>
          <button
            onClick={() => {
              adjust(defaultsFor(design))
              seek(0)
              play(false)
              rotate([0, 0])
            }}
          >
            <RotateCcw size={15} />
            Reset
          </button>
        </div>
        <Scene frame={frame} design={design} angle={angle} rotate={rotate} />
        {design.duration > 0 && (
          <div className="scrub">
            <button aria-label={playing ? 'Pause' : 'Play'} onClick={() => play(!playing)}>
              {playing ? <Pause size={18} /> : <Play size={18} />}
            </button>
            <input
              type="range"
              aria-label="Time"
              min={0}
              max={design.duration}
              step="any"
              value={t}
              onChange={(e) => {
                play(false)
                seek(+e.target.value)
              }}
            />
            <span className="mono">{t.toFixed(1)} s</span>
          </div>
        )}
        <div className="liveValues">
          {design.readings.map((r, i) => (
            <div key={i}>
              <small>{r.label}</small>
              <strong>
                {format(frame.values[i])} {r.unit}
              </strong>
            </div>
          ))}
        </div>
      </div>
      <div className="labKnobs">
        {design.controls.map((c) => (
          <label key={c.id}>
            <span className="between">
              {c.label}
              <span>
                {format(values[c.id])} {c.unit}
              </span>
            </span>
            <input
              type="range"
              aria-label={c.label}
              min={c.min}
              max={c.max}
              value={values[c.id]}
              step={c.step}
              onChange={(e) => adjust({ ...values, [c.id]: +e.target.value })}
            />
          </label>
        ))}
        <p>{design.challenge}</p>
      </div>
    </div>
  )
}
