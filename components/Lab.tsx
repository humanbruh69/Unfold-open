'use client'
import { Notation } from './Notation'
import { Customize } from './Customize'
import { useEffect, useState, useRef } from 'react'
import { z } from 'zod'
import { challenge, params, text, type Meta } from '@/lib/schemas'
import { fall, wave, geometry, fmt, labs, type Sim } from '@/lib/simulations'
import { useJob, Tag } from './Job'
import { connected } from '@/lib/ai/models'
import { useApp } from '@/lib/store'
import { db } from '@/lib/db'
import { useLiveQuery } from 'dexie-react-hooks'
const defaults = {
  mass: 2,
  height: 50,
  gravity: 9.81,
  frequency: 1,
  amplitude: 2,
  wavelength: 4,
  ax: -3,
  ay: -2,
  bx: 3,
  by: 2,
}
const ranges = {
  mass: [1, 50, 1, 'kg'],
  height: [1, 100, 1, 'm'],
  gravity: [0.1, 30, 0.01, 'm/s²'],
  frequency: [0.1, 5, 0.1, 'Hz'],
  amplitude: [0.5, 4, 0.1, 'm'],
  wavelength: [1, 10, 0.1, 'm'],
  ax: [-10, 10, 0.5, ''],
  ay: [-6, 6, 0.5, ''],
  bx: [-10, 10, 0.5, ''],
  by: [-6, 6, 0.5, ''],
} as const
type Param = keyof typeof defaults
const keys: Record<Sim, Param[]> = {
  'free-fall': ['mass', 'height', 'gravity'],
  wave: ['frequency', 'amplitude', 'wavelength'],
  geometry: ['ax', 'ay', 'bx', 'by'],
}
const goals: Record<Sim, string[]> = {
  'free-fall': ['fallTime', 'impactSpeed'],
  wave: ['waveSpeed'],
  geometry: ['distance', 'slope'],
}
function clamp(k: Param, v: number) {
  return Math.min(ranges[k][1], Math.max(ranges[k][0], v))
}
function useClock(running: boolean, speed: number, limit: number) {
  const ref = useRef<SVGSVGElement>(null),
    [time, tick] = useState(0)
  useEffect(() => {
    const svg = ref.current
    if (!running || !svg) return
    let id = 0,
      last = 0
    function update(ms: number) {
      if (last) tick((t) => Math.min(t + (Math.min(ms - last, 100) * speed) / 1000, limit))
      last = ms
      id = requestAnimationFrame(update)
    }
    const obs = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(id)
      last = 0
      if (e.isIntersecting) id = requestAnimationFrame(update)
    })
    obs.observe(svg)
    return () => {
      obs.disconnect()
      cancelAnimationFrame(id)
    }
  }, [running, speed, limit])
  return { time, tick, ref }
}
export default function Lab({ id, initial = {} }: { id: Sim; initial?: z.infer<typeof params> }) {
  const [p, change] = useState(() => {
    const base = { ...defaults }
    for (const k of keys[id]) base[k] = clamp(k, initial[k] ?? base[k])
    return base
  })
  const [speed, setSpeed] = useState(1),
    [running, start] = useState(false),
    [zoom, scale] = useState(1),
    [snap, toggle] = useState(true)
  const [drag, grab] = useState<'a' | 'b'>()
  const free = id === 'free-fall',
    waves = id === 'wave',
    plane = id === 'geometry'
  const { mass, height, gravity, frequency: f, amplitude: a, wavelength: w, ax, ay, bx, by } = p
  const limit = free ? fall(height, gravity, 0).fallTime : Infinity
  const { time, tick, ref } = useClock(running, speed, limit)
  useEffect(() => {
    if (time >= limit) start(false)
  }, [time, limit])
  const data = fall(height, gravity, time),
    geo = geometry(ax, ay, bx, by)
  const zf = 24 * zoom,
    px = (x: number) => 300 + x * zf,
    py = (y: number) => 180 - y * zf
  function move(k: Param, v: number) {
    change((s) => ({ ...s, [k]: clamp(k, v) }))
    if (free) {
      tick(0)
      start(false)
    }
  }
  const state = {
    ...Object.fromEntries(keys[id].map((k) => [k, p[k]])),
    ...(free ? data : waves ? { waveSpeed: f * w, time } : geo),
  }
  const job = useJob(),
    ok = connected(useApp((s) => s.tier))
  const saved = useLiveQuery(() => db.settings.get('lab.' + id), [id]) as
    { answer?: string; goal?: z.infer<typeof challenge>; meta: Meta } | undefined
  const [result, check] = useState('')
  useEffect(() => {
    check('')
  }, [p])
  const prompt = JSON.stringify({ id, state, limits: keys[id].map((k) => [k, ...ranges[k]]) })
  return (
    <div className="stack">
      <div className="labFrame">
        <svg
          aria-label={labs[id]}
          role="img"
          viewBox="0 0 600 360"
          ref={ref}
          onPointerMove={(e) => {
            if (!drag) return
            const matrix = e.currentTarget.getScreenCTM()?.inverse()
            if (!matrix) return
            const point = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix)
            const fix = (v: number) => (snap ? Math.round(v) : Math.round(v * 10) / 10)
            move(drag === 'a' ? 'ax' : 'bx', fix((point.x - 300) / zf))
            move(drag === 'a' ? 'ay' : 'by', fix((180 - point.y) / zf))
          }}
          onPointerUp={() => grab(undefined)}
          onPointerCancel={() => grab(undefined)}
        >
          <defs>
            <pattern
              id={'grid' + id}
              width={plane ? zf : 30}
              height={plane ? zf : 30}
              x={plane ? 300 : 0}
              y={plane ? 180 : 0}
              patternUnits="userSpaceOnUse"
            >
              <path d="M0 0H60M0 0V60" stroke="var(--line)" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="600" height="360" fill={'url(#grid' + id + ')'} />
          {free ? (
            <>
              <path d="M60 315H540M110 45v270" stroke="currentColor" />
              <text x="120" y="40">
                {height} m
              </text>
              <text x="120" y="338">
                0 m
              </text>
              <circle
                cx="300"
                cy={315 - (15 + mass * 0.25) - (240 * data.position) / height}
                r={15 + mass * 0.25}
                fill="var(--accent)"
                stroke="currentColor"
              />
              <text x="350" y={285 - (240 * data.position) / height}>
                {fmt(data.position)} m
              </text>
            </>
          ) : (
            <>
              <path stroke="currentColor" d="M0 180h600M300 0v360" />
              {waves ? (
                <>
                  <polyline
                    points={Array.from(
                      { length: 601 },
                      (_, x) => x + ',' + (180 - 30 * wave(f, a, w, time, x / 40).y)
                    ).join(' ')}
                    fill="none"
                    stroke="var(--accent)"
                    strokeWidth="4"
                  />
                  <path
                    d={`M50 45h${40 * w}m0 -5v10M50 40v10M520 180v${-30 * a}`}
                    stroke="currentColor"
                    strokeWidth={2}
                  />
                  <text x="50" y="31">
                    λ = {w} m
                  </text>
                  <text x="466" y="210">
                    A = {a} m
                  </text>
                </>
              ) : (
                <>
                  <path
                    d={`M${px(ax)} ${py(ay)}L${px(bx)} ${py(by)}`}
                    stroke="var(--accent)"
                    strokeWidth="3"
                  />
                  {(['a', 'b'] as const).map((k) => (
                    <g
                      key={k}
                      transform={`translate(${px(k === 'a' ? ax : bx)} ${py(k === 'a' ? ay : by)})`}
                      onPointerDown={(e) => {
                        e.currentTarget.setPointerCapture(e.pointerId)
                        grab(k)
                      }}
                      style={{ cursor: 'grab', touchAction: 'none' }}
                    >
                      <circle r="13" stroke="currentColor" fill="var(--accent)" />
                      <text x="15" y="-10">
                        {k.toUpperCase()}
                      </text>
                    </g>
                  ))}
                </>
              )}
            </>
          )}
        </svg>
        <div className="stack">
          {keys[id].map((k) => {
            const [min, max, step, unit] = ranges[k]
            return (
              <label className="slider" key={k}>
                <span>
                  {k} · {fmt(p[k])} {unit}
                </span>
                <input
                  type="range"
                  aria-label={k}
                  min={min}
                  max={max}
                  step={step}
                  value={p[k]}
                  onChange={(e) => move(k, +e.target.value)}
                />
              </label>
            )
          })}
          {plane ? (
            <>
              <label>
                Zoom
                <input
                  type="range"
                  min=".5"
                  max="2"
                  step=".1"
                  value={zoom}
                  onChange={(e) => scale(+e.target.value)}
                />
              </label>
              <label>
                <input type="checkbox" checked={snap} onChange={() => toggle(!snap)} />
                Snap to integers
              </label>
            </>
          ) : (
            <label>
              Speed
              <select value={speed} onChange={(e) => setSpeed(+e.target.value)}>
                {[0.1, 0.25, 0.5, 1, 2].map((n) => (
                  <option key={n} value={n}>
                    {n}×
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="row">
            {!plane && (
              <button
                className="primary"
                onClick={() => {
                  if (time >= limit) tick(0)
                  start(!running)
                }}
              >
                {running ? 'Pause' : time && time < limit ? 'Resume' : 'Start'}
              </button>
            )}
            <button
              className="outline"
              onClick={() => {
                start(false)
                change(defaults)
                scale(1)
                toggle(true)
                tick(0)
                setSpeed(1)
              }}
            >
              Reset
            </button>
          </div>
        </div>
      </div>
      <div className="readout">
        {free
          ? `y = h − ½gt² = ${fmt(data.position)} m   /   v = −gt = ${fmt(data.velocity)} m/s   /   t = ${fmt(data.elapsed)} s   /   Impact speed ${fmt(data.impactSpeed)} m/s   /   Fall time ${fmt(data.fallTime)} s`
          : waves
            ? `y = A sin(2π(x/λ − ft))   /   f = ${f} Hz   /   v = λf = ${fmt(f * w)} m/s`
            : `Distance ${fmt(geo.distance)}   /   Slope ${geo.slope === null ? 'undefined' : fmt(geo.slope)}   /   Midpoint (${geo.midpoint.map(fmt).join(', ')})   /   ${geo.equation}`}
      </div>
      <div className="row">
        <button
          className="outline"
          disabled={job.busy}
          onClick={() =>
            job.ask(
              'lab analysis',
              z.object({ answer: text }),
              'Explain the mechanisms of this exact state and propose a prediction: ' + prompt,
              (d, meta) => db.settings.put({ ...d, meta }, 'lab.' + id)
            )
          }
        >
          Ask Gemini about this state
        </button>
        <button
          className="outline"
          disabled={job.busy}
          onClick={() => {
            check('')
            job.ask(
              'lab challenge',
              challenge.refine((c) => goals[id].includes(c.metric)),
              'Give a reachable, different target using these ranges and steps. Include target and tolerance in instruction. Allowed metrics: ' +
                goals[id] +
                prompt,
              (goal, meta) => db.settings.put({ goal, meta }, 'lab.' + id)
            )
          }}
        >
          Generate a lab challenge
        </button>
        <Customize
          idea={
            'Build an interactive ' +
            labs[id].toLowerCase() +
            ' model with controls for ' +
            keys[id].map((k) => k + ' (' + p[k] + ' ' + ranges[k][3] + ')').join(', ') +
            '.'
          }
        />
        {!ok && <small>Start the engine to unlock analysis and challenges.</small>}
      </div>
      {job.status}
      {saved && (
        <div className="stack">
          <Tag meta={saved.meta} />
          {saved.answer && <Notation text={saved.answer} markdown />}
          {saved.goal && (
            <>
              <p>
                <Notation text={saved.goal.instruction} />
              </p>
              <button
                className="outline"
                onClick={() => {
                  const goal = saved.goal!,
                    val = (state as Record<string, unknown>)[goal.metric]
                  check(
                    typeof val === 'number' && Math.abs(val - goal.target) <= goal.tolerance
                      ? 'Target reached'
                      : 'Outside the target range'
                  )
                }}
              >
                Verify {saved.goal.metric} = {saved.goal.target} ± {saved.goal.tolerance}
              </button>
              {result}
            </>
          )}
        </div>
      )}
    </div>
  )
}
