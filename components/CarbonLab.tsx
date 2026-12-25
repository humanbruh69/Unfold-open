'use client'
import { Customize } from './Customize'
import { useState } from 'react'
import Link from 'next/link'
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Move3d,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react'
import { structures } from '@/lib/simulations/carbon'
import { CarbonView, initialAtom } from './CarbonView'

export default function CarbonLab() {
  const [index, change] = useState(0)
  return (
    <div className="page carbonLab">
      <Link className="row" href="/lab">
        <ArrowLeft size={16} /> All labs
      </Link>
      <div className="between">
        <h1>
          Carbon in 3D<i>.</i>
        </h1>
        <div className="modelTabs" role="group" aria-label="Carbon structure">
          {structures.map((m, i) => (
            <button key={m.title} aria-pressed={index === i} onClick={() => change(i)}>
              {m.title}
            </button>
          ))}
        </div>
      </div>
      <Experiment key={index} index={index} />
      <small>
        These models show how the atoms connect. Bond lengths and sphere sizes are simplified.
      </small>
    </div>
  )
}
function Experiment({ index }: { index: number }) {
  const model = structures[index]
  const [spin, play] = useState(false),
    [zoom, scale] = useState(100),
    [solid, fill] = useState(false),
    [revision, reset] = useState(0)
  const start = initialAtom(index)
  const [atom, pick] = useState(start)
  const count = model.neighbours[atom].length
  const total = model.points.length
  function restore() {
    play(false)
    scale(100)
    fill(false)
    pick(start)
    reset((n) => n + 1)
  }
  return (
    <section className="exhibit">
      <div className="instrument">
        <div className="plateTop mono">
          <span>Fig. 0{index + 1} / 03</span>
          <span>
            {model.symbol} · {model.shape}
          </span>
        </div>
        <CarbonView
          key={revision}
          index={index}
          zoom={zoom}
          selected={atom}
          solid={solid}
          spin={spin}
          scale={scale}
          pause={() => play(false)}
          pick={pick}
        />
        <div className="mono dragHelp">
          <Move3d size={17} />
          Drag to rotate · Tap an atom
        </div>
        <div className="camera">
          <button onClick={() => play(!spin)}>
            {spin ? <Pause size={16} /> : <Play size={16} />}
            {spin ? 'Pause' : 'Rotate'}
          </button>
          <label>
            <span className="sr-only">Zoom</span>
            <input
              type="range"
              value={zoom}
              min={55}
              max={165}
              step={5}
              onChange={(e) => scale(+e.target.value)}
            />
            <span className="mono">{zoom}%</span>
          </label>
          <button onClick={restore}>
            <RotateCcw size={16} />
            Reset
          </button>
        </div>
      </div>
      <div className="legend">
        <span className="mono">Structure 0{index + 1}</span>
        <h2>
          {model.title}
          <i>.</i>
        </h2>
        <p>{model.detail}</p>
        <div className="modelTabs" role="group" aria-label="Display style">
          <button aria-pressed={!solid} onClick={() => fill(false)}>
            Ball and stick
          </button>
          <button aria-pressed={solid} onClick={() => fill(true)}>
            Packed spheres
          </button>
        </div>
        <div className="atomReadout">
          <div className="between">
            <button aria-label="Previous atom" onClick={() => pick((atom + total - 1) % total)}>
              <ChevronLeft size={18} />
            </button>
            <output aria-live="polite" className="mono">
              Atom {atom + 1} / {total}
            </output>
            <button aria-label="Next atom" onClick={() => pick((atom + 1) % total)}>
              <ChevronRight size={18} />
            </button>
          </div>
          <p>
            <span /> {count} bonded {count === 1 ? 'neighbor' : 'neighbors'} shown
          </p>
          {index > 0 && (
            <small>Atoms at the cut edges of this fragment may show fewer bonds.</small>
          )}
        </div>
        <Customize
          idea={
            'Build a 3D model of ' +
            model.title.toLowerCase() +
            ' carbon with controls for bond length and sphere size. Show how the atoms connect.'
          }
        />
        <p className="experimentCue">{model.cue}</p>
        <Link
          className="row"
          href={
            '/learn?topic=' +
            encodeURIComponent(
              'How does the structure of ' +
                model.title.toLowerCase() +
                ' determine its properties?'
            )
          }
        >
          Study {model.title.toLowerCase()} <ArrowRight size={17} />
        </Link>
      </div>
    </section>
  )
}
