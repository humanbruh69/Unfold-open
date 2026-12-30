'use client'

import { useId, useState } from 'react'
import { RotateCcw } from 'lucide-react'

const initialRise = 2
const initialRun = 4
const unit = 27
const x0 = 44
const y0 = 104

function signed(number: number) {
  return (number < 0 ? '−' : number > 0 ? '+' : '') + Math.abs(number)
}

function PathDiagram({ rise, run }: { rise: number; run: number }) {
  const id = useId()
  const x = x0 + unit * run
  const y = y0 - unit * rise
  const side = Math.sign(rise)
  return (
    <svg
      className="slope-plot"
      viewBox="0 0 336 208"
      role="img"
      aria-label={`Path from left to right. Height change ${signed(rise)} m over ${run} m horizontally. Each square measures one metre per side.`}
    >
      <defs>
        <pattern
          id={id + '-grid'}
          x={x0}
          y={y0}
          width={unit}
          height={unit}
          patternUnits="userSpaceOnUse"
        >
          <path d={`M0 ${unit}V0H${unit}`} fill="none" stroke="var(--line)" />
          <path
            d={`M0 0L${unit} 0M0 0V${unit}`}
            stroke="var(--muted)"
            strokeWidth="2"
            strokeDasharray="2 23 2"
          />
        </pattern>
        <pattern id={id + '-hatch'} width="5" height="5" patternUnits="userSpaceOnUse">
          <path d="M0 5L5 0" stroke="var(--accent)" strokeWidth="1.1" />
        </pattern>
      </defs>
      <rect x={x0} y="0" width="292" height="208" fill={`url(#${id}-grid)`} />
      <path d={`M${x0} 0V208M${x0} ${y0}H336`} stroke="var(--line)" fill="none" />
      {[-3, -2, -1, 0, 1, 2, 3].map((mark) => (
        <text key={mark} x={x0 - 9} y={y0 - unit * mark + 4} textAnchor="end" fill="var(--muted)">
          {signed(mark)}
        </text>
      ))}
      {rise !== 0 && (
        <>
          <path d={`M${x0} ${y0}H${x}V${y}Z`} fill={`url(#${id}-hatch)`} />
          <path
            d={`M${x0} ${y0}H${x}V${y}`}
            fill="none"
            stroke="currentColor"
            strokeDasharray="4 3"
            strokeWidth="1.6"
          />
          <path d={`M${x - 7} ${y0}v${-7 * side}h7`} fill="none" stroke="currentColor" />
        </>
      )}
      {rise === initialRise && run > initialRun && (
        <g fill="var(--muted)">
          <path
            d={`M${x0} ${y0}L${x0 + initialRun * unit} ${y}`}
            stroke="var(--muted)"
            strokeDasharray="4 3"
            strokeWidth="1.6"
          />
          <circle cx={x0 + initialRun * unit} cy={y} r="3.5" />
          <text x={x0 + initialRun * unit} y={y - 9} textAnchor="end">
            4 m path
          </text>
        </g>
      )}
      <path d={`M${x0} ${y0}L${x} ${y}`} stroke="currentColor" strokeWidth="5" />
      <path d={`M${x0} ${y0}L${x} ${y}`} stroke="var(--accent)" strokeWidth="3" />
      <path
        d={`M${x} ${y}v-20l16 5-16 5`}
        stroke="currentColor"
        fill="var(--accent)"
        strokeWidth="1.4"
      />
      <circle cx={x0} cy={y0} r="5" stroke="currentColor" strokeWidth="2.5" fill="var(--paper)" />
      <circle cx={x} cy={y} r="5" stroke="currentColor" strokeWidth="2" fill="var(--accent)" />
      <g fill="currentColor" className="slope-dimensions">
        <text x={(x0 + x) / 2} y={y0 + (rise < 0 ? -11 : 21)} textAnchor="middle">
          {run} m
        </text>
        <text x={x + (rise < 0 ? 23 : 12)} y={rise === 0 ? y + 6 : (y0 + y) / 2 + 5}>
          {signed(rise)} m
        </text>
      </g>
    </svg>
  )
}

export function SlopeExperiment() {
  const [rise, setRise] = useState(initialRise)
  const [run, setRun] = useState(initialRun)
  const slope = rise / run
  const rounded = Number(slope.toFixed(3))
  const direction = rise > 0 ? 'Uphill' : rise < 0 ? 'Downhill' : 'Level'
  const message =
    rise === 0
      ? 'The path stays level. Its height changes by 0 m for every metre across.'
      : rise === 2 && run === 8
        ? 'You gain 25 cm per metre across. Doubling the distance has halved the slope.'
        : `For every metre across, you ${rise > 0 ? 'gain' : 'lose'} ${slope !== rounded ? 'about ' : ''}${Number((Math.abs(slope) * 100).toFixed(1))} cm of height.`

  return (
    <div className="slope-experiment" role="group" aria-label="Explore slope">
      <div className="slope-header">
        <span className="mono">{direction} · 1 m grid</span>
        <button
          type="button"
          onClick={() => {
            setRise(initialRise)
            setRun(initialRun)
          }}
        >
          <RotateCcw size={14} aria-hidden /> Reset
        </button>
      </div>
      <PathDiagram rise={rise} run={run} />
      <div className="slope-controls">
        <label>
          <span>
            Height change <b aria-hidden>{signed(rise)} m</b>
          </span>
          <input
            type="range"
            min={-3}
            max={3}
            step={1}
            value={rise}
            aria-valuetext={`${signed(rise)} ${Math.abs(rise) === 1 ? 'metre' : 'metres'}`}
            onChange={(e) => setRise(e.target.valueAsNumber)}
          />
        </label>
        <label>
          <span>
            Horizontal distance <b aria-hidden>{run} m</b>
          </span>
          <input
            type="range"
            min={1}
            max={8}
            step={1}
            value={run}
            aria-valuetext={`${run} ${run === 1 ? 'metre' : 'metres'}`}
            onChange={(e) => setRun(e.target.valueAsNumber)}
          />
        </label>
      </div>
      <div className="slope-result" role="status" aria-atomic="true">
        <div>
          <span className="mono">Slope</span>
          <strong>
            {signed(rise)} ÷ {run} {rounded === slope ? '=' : '≈'} {signed(rounded)} m/m
          </strong>
        </div>
        {message}
      </div>
    </div>
  )
}
