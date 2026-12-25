'use client'
import { Customize } from './Customize'
import Link from 'next/link'
import { useId, useState, useRef } from 'react'
import { RotateCcw, Pin, ArrowRight } from 'lucide-react'
import { type Curve, families, formula, value } from '@/lib/simulations/curves'
import { emptyResult, type Result } from '@/lib/progress'
import type { Block } from '@/lib/schemas'
import { useJob, Tag } from './Job'
import { breakdown } from '@/lib/simulations/curves'
import type { Meta } from '@/lib/schemas'
import { db } from '@/lib/db'
import { useLiveQuery } from 'dexie-react-hooks'
const initial: Curve = { family: 'Sine', a: 2, b: 0, c: 0 }
const keys = ['a', 'b', 'c'] as const
const labels = { a: 'Scale', b: 'Horizontal shift', c: 'Vertical shift' }
const fmt = (n: number) =>
  Number(n.toFixed(5)).toLocaleString('en-US', { maximumFractionDigits: 5 })
type Example = Extract<Block, { type: 'curve' }>
function Coefficients({ config, change }: { config: Curve; change: (next: Curve) => void }) {
  const drag = useRef<{ start: number; old: number } | null>(null)
  function token(k: (typeof keys)[number]) {
    const limit = k === 'b' ? 4 : 5
    const minimum = -limit
    const setNumber = (n: number) =>
      change({ ...config, [k]: Math.max(minimum, Math.min(limit, Math.round(n * 10) / 10)) })
    const n = config[k]
    return (
      <span
        role="slider"
        tabIndex={0}
        aria-label={'Scrub ' + k}
        title={'Drag or use arrow keys · ' + labels[k]}
        aria-valuemin={minimum}
        aria-valuemax={limit}
        aria-valuenow={n}
        onKeyDown={(e) => {
          const amount = e.shiftKey ? 1 : 0.1
          if (['ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
            e.preventDefault()
            setNumber(
              e.key === 'Home'
                ? minimum
                : e.key === 'End'
                  ? limit
                  : n + (['ArrowLeft', 'ArrowDown'].includes(e.key) ? -amount : amount)
            )
          }
        }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current = { start: e.clientX, old: n }
        }}
        onPointerMove={(e) => {
          if (drag.current && e.currentTarget.hasPointerCapture(e.pointerId))
            setNumber(drag.current.old + (e.clientX - drag.current.start) / 45)
        }}
        onPointerUp={() => {
          drag.current = null
        }}
        onPointerCancel={() => {
          drag.current = null
        }}
      >
        {n < 0 ? '(' + n + ')' : n}
      </span>
    )
  }
  const [start, end] =
    config.family === 'Absolute value'
      ? ['|', '|']
      : config.family === 'Sine'
        ? ['sin(', ')']
        : config.family === 'Exponential'
          ? ['2^(', ')']
          : ['(', config.family === 'Quadratic' ? ')²' : ')']
  return (
    <strong className="coefficients">
      y = {token('a')} · {start}x − {token('b')}
      {end} + {token('c')}
    </strong>
  )
}
function Plot({
  config,
  base,
  x,
  move,
}: {
  config: Curve
  base?: Curve
  x: number
  move?: (x: number) => void
}) {
  const id = useId()
  const ref = useRef<SVGSVGElement>(null)
  const y = value(config, x)
  const max = Math.max(4, Math.abs(y), base ? Math.abs(value(base, x)) : 0)
  const unit = 2 ** Math.ceil(Math.log2(max / 4))
  const px = (n: number) => 300 + 46 * n,
    py = (n: number) => 160 - (32 * n) / unit
  const path = (p: Curve) =>
    Array.from({ length: 401 }, (_, i) => {
      const t = i * 0.03 - 6
      return (i ? 'L' : 'M') + px(t).toFixed(2) + ' ' + py(value(p, t)).toFixed(2)
    }).join('')
  function drag(clientX: number) {
    const rect = ref.current?.getBoundingClientRect()
    if (rect && move)
      move(
        Math.max(
          -5,
          Math.min(5, Math.round((((clientX - rect.left) * 600) / rect.width - 300) / 4.6) / 10)
        )
      )
  }
  return (
    <svg
      ref={ref}
      className="plot"
      role="img"
      aria-label={`${formula(config)}, x = ${x}, y = ${fmt(y)}`}
      viewBox="0 0 600 320"
      onPointerDown={(e) => {
        if (move) {
          e.currentTarget.setPointerCapture(e.pointerId)
          drag(e.clientX)
        }
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) drag(e.clientX)
      }}
    >
      <defs>
        <pattern id={id} x={px(-6)} y={0} width="46" height="32" patternUnits="userSpaceOnUse">
          <path d="M0 32V0H46" stroke="var(--line)" fill="none" />
        </pattern>
      </defs>
      <rect width="600" height="320" fill={`url(#${id})`} />
      <path
        stroke="currentColor"
        fill="none"
        d="M12 160H588m-8-5 8 5-8 5M300 310V10m-5 8 5-8 5 8"
      />
      {[-4, -2, 2, 4].map((n) => (
        <g key={n}>
          <text x={px(n)} y="180" textAnchor="middle">
            {n}
          </text>
          <text x="292" y={py(n * unit) + 5} textAnchor="end">
            {n * unit}
          </text>
        </g>
      ))}
      <text x="575" y="145">
        x
      </text>
      <text x="312" y="24">
        y
      </text>
      {base && (
        <path
          d={path(base)}
          fill="none"
          stroke="currentColor"
          strokeDasharray="7 5"
          strokeWidth="2"
        />
      )}
      <path d={path(config)} fill="none" stroke="var(--accent)" strokeWidth="4" />
      <path d={`M${px(x)} 0V320`} stroke="currentColor" strokeDasharray="3 4" />
      <circle cx={px(x)} cy={py(y)} r={8} fill="var(--ink)" stroke="var(--paper)" strokeWidth="3" />
    </svg>
  )
}
export function CurvePanel({
  example,
  prior = emptyResult,
  save,
}: {
  example?: Example
  prior?: Result
  save?: (r: Result) => void
}) {
  const [guess, predict] = useState(prior.response),
    [x, move] = useState(example?.x ?? 1.5)
  const [config, change] = useState(example?.trial ?? initial),
    [base, pin] = useState<Curve | undefined>(example?.baseline)
  const locked = !!example && !guess
  const actual = locked ? example.baseline : config
  const diff = example ? value(example.trial, example.x) - value(example.baseline, example.x) : 0
  const outcome = Math.abs(diff) < 1e-10 ? 'Same' : diff > 0 ? 'Higher' : 'Lower'
  function reset() {
    change(example?.trial ?? initial)
    pin(example?.baseline)
    move(example?.x ?? 1.5)
  }
  return (
    <div className="curveTool">
      {example && (
        <div className="curveLead">
          <div className="mono">Predict first · x = {example.x}</div>
          <h3>{example.text}</h3>
          <code>
            {formula(example.baseline)} → {formula(example.trial)}
          </code>
        </div>
      )}
      <div className="curveHead between">
        <div className="mono">
          {actual.family} / {locked ? 'Baseline' : 'Live'}
        </div>
        {locked ? (
          <strong>{formula(actual)}</strong>
        ) : (
          <Coefficients config={config} change={change} />
        )}
      </div>
      <Plot
        config={actual}
        base={locked ? undefined : base}
        x={x}
        move={locked ? undefined : move}
      />
      <div className="curveData row mono">
        <b>x = {x}</b>
        <b>y ≈ {fmt(value(actual, x))}</b>
        {base && !locked && <span>Dashed · baseline y ≈ {fmt(value(base, x))}</span>}
      </div>
      {locked ? (
        <div className="curveLead">
          <strong>Where will y land?</strong>
          <div className="row">
            {['Higher', 'Same', 'Lower'].map((g) => (
              <button
                key={g}
                className="outline"
                onClick={() => {
                  predict(g)
                  save?.({ ...prior, response: g })
                }}
              >
                {g}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <>
          {example && (
            <div aria-live="polite" className="curveLead">
              <strong>
                Prediction · {guess} &nbsp; / &nbsp; Result · {outcome}
              </strong>
              <p>
                At x = {example.x}, y goes from {fmt(value(example.baseline, example.x))} to{' '}
                {fmt(value(example.trial, example.x))}.
              </p>
              {example.explanation}
            </div>
          )}
          <div className="controls">
            {!example && (
              <label>
                Function
                <select
                  value={config.family}
                  onChange={(e) => change({ ...config, family: e.target.value as Curve['family'] })}
                >
                  {families.map((f) => (
                    <option key={f}>{f}</option>
                  ))}
                </select>
              </label>
            )}
            {([...keys, 'x'] as const).map((k) => (
              <label className="parameter" key={k}>
                <b>{k}</b>
                <span>{k === 'x' ? 'Probe' : labels[k]}</span>
                <input
                  aria-label={k === 'x' ? 'Probe' : labels[k]}
                  type="range"
                  min={k === 'b' ? -4 : -5}
                  max={k === 'b' ? 4 : 5}
                  step=".1"
                  value={k === 'x' ? x : config[k]}
                  onChange={(e) =>
                    k === 'x' ? move(+e.target.value) : change({ ...config, [k]: +e.target.value })
                  }
                />
                <output>{k === 'x' ? x : config[k]}</output>
              </label>
            ))}
            <div className="row">
              <button className="outline" onClick={() => pin(base ? undefined : { ...config })}>
                <Pin size={15} />
                {base ? 'Remove baseline' : 'Pin baseline'}
              </button>
              {!example && (
                <Customize
                  idea={
                    'Build an interactive graph of ' +
                    formula(config) +
                    ' with adjustable coefficients and a probe at x = ' +
                    x +
                    '.'
                  }
                />
              )}
              <button onClick={reset}>
                <RotateCcw size={15} />
                Reset
              </button>
            </div>
          </div>
          <WhatIf config={config} base={base} x={x} context={example?.text} />
        </>
      )}
    </div>
  )
}
function WhatIf({
  config,
  base,
  x,
  context,
}: {
  config: Curve
  base?: Curve
  x: number
  context?: string
}) {
  const [question, edit] = useState(''),
    job = useJob()
  const saved = useLiveQuery(() => db.settings.get('curve:' + (context ?? 'lab')), [context]) as
    | { steps: { title: string; detail: string }[]; meta: Meta; request: string; formula: string }
    | undefined
  return (
    <details className="curveAsk">
      <summary>What if? · Ask Gemini</summary>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          if (!question.trim()) return
          job.ask(
            'curve scenario',
            breakdown,
            'Walk through the effect of this hypothetical change. Compare with the actual state and make assumptions explicit. ' +
              JSON.stringify({ question, context, config, base, x, y: value(config, x) }),
            async (answer, meta) => {
              await db.settings.put(
                {
                  steps: answer.steps,
                  meta,
                  request: question,
                  formula: formula(config) + ' · x = ' + x,
                },
                'curve:' + (context ?? 'lab')
              )
              edit('')
            }
          )
        }}
      >
        <input
          value={question}
          aria-label="Graph scenario"
          placeholder="Change an assumption…"
          required
          maxLength={1200}
          onChange={(e) => edit(e.target.value)}
        />
        <button className="primary" disabled={job.busy}>
          Explore this change <ArrowRight size={17} />
        </button>
      </form>
      {job.status}
      {saved && (
        <div className="stack">
          <Tag meta={saved.meta} />
          <strong>{saved.request}</strong>
          <code>{saved.formula}</code>
          {saved.steps.map((s, i) => (
            <p key={i}>
              <b>{s.title} </b>
              {s.detail}
            </p>
          ))}
        </div>
      )}
    </details>
  )
}
export default function Curves() {
  return (
    <div className="page">
      <Link href="/lab">← All labs</Link>
      <h1>
        Curve lab<i>.</i>
      </h1>
      <p>
        Drag the underlined numbers or move the probe. Pin a curve to compare it with the next one.
      </p>
      <CurvePanel />
    </div>
  )
}
