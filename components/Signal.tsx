'use client'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Pause, Play, Minimize2, Maximize2 } from 'lucide-react'
import { useApp } from '@/lib/store'
import { model } from '@/lib/ai/models'

const views = ['Tunnel', 'Synapse', 'Spectrum']
const colors = ['#ff622e', '#fc529b', '#bc85ff']
const words =
  'UNFOLD / AXIOM / ORBIT / MEMORY / SIGNAL / RECALL / VECTOR / CONCEPT / QUESTION / THEORY / FOCUS / SYNAPSE'.split(
    ' / '
  )
const tau = Math.PI * 2
const { sin, cos } = Math

// Perspective projection of rings along a curved tube. Each tile faces the centre.
function paint(c: CanvasRenderingContext2D, w: number, h: number, t: number, mode: number) {
  const ink = colors[mode],
    x = w / 2,
    y = h / 2
  c.fillStyle = '#090a0e'
  c.fillRect(0, 0, w, h)
  function glow(a: number, b: number, r: number, color: string) {
    const g = c.createRadialGradient(a, b, 0, a, b, r)
    g.addColorStop(0, color)
    g.addColorStop(1, color.slice(0, 7) + '00')
    c.fillStyle = g
    c.fillRect(a - r, b - r, r * 2, r * 2)
  }
  function line(color: string, width = 1) {
    c.lineWidth = width
    c.strokeStyle = color
    c.stroke()
  }
  c.globalCompositeOperation = 'lighter'
  glow(x, y, h * 0.75, ink + '32')
  if (mode === 0) {
    const r = Math.min(w, h)
    for (let k = 31; k >= 0; k--) {
      const z = k + 1 - ((t * 0.95) % 1)
      const radius = (r * 2.6) / (z + 1)
      const cx = x + sin(z * 0.1 + t * 0.36) * r * 0.046,
        cy = y + cos(z * 0.1 + t * 0.31) * r * 0.042
      const id = k + Math.floor(t * 0.95)
      c.globalAlpha = Math.min(1, (32 - z) / 6)
      for (let j = 0; j < 16; j++) {
        const a = (tau * j) / 16 + t * 0.084 + z * 0.019
        const seed = (id * 79 + j * 43) % 97
        const hot = seed % 7 === 0
        c.save()
        c.translate(cx + radius * sin(a), cy - radius * cos(a))
        c.rotate(a)
        c.scale(radius / 100, radius / 100)
        const d = 94 / (z + 2)
        c.beginPath()
        c.moveTo(-19.6, 0)
        c.lineTo(19.6, 0)
        c.lineTo(19.6 - d * 0.196, d)
        c.lineTo(-19.6 + d * 0.196, d)
        c.closePath()
        c.fillStyle = hot ? '#ff520236' : '#a8dbff09'
        c.fill()
        line(hot ? '#ff7630cc' : '#c5dbff55', 0.27)
        c.fillStyle = hot ? '#ff965e' : '#dbe5ffad'
        if (d > 4.8) {
          c.font = 'bold 2.35px monospace'
          c.fillText('0' + seed + ' / ' + words[seed % words.length], -17, 3.6)
        }
        for (let n = 6; n < d - 1; n += 1.6) {
          c.fillStyle = n === 6 && seed % 3 === 0 ? ink : '#d9e5ff63'
          c.fillRect(-16 + n * 0.15, n, 4 + ((n * seed) % 21), 0.46)
          c.fillRect(11, n, 3, 0.45)
        }
        c.restore()
      }
    }
    c.globalAlpha = 1
    const a = x + sin(2.6 + t * 0.36) * r * 0.046,
      b = y + cos(2.6 + t * 0.31) * r * 0.042
    glow(a, b, r * 0.36, '#ff622a99')
    glow(a, b, r * 0.13, '#ff9854')
    glow(a, b, r * 0.073, '#fff2c8')
  } else if (mode === 1) {
    for (let j = 0; j < 7; j++) {
      const a = 40 + ((j + 0.5) * (h - 80)) / 7,
        b = y + sin(j + t * 0.45) * h * 0.17
      for (let i = 0; i < 28; i++) {
        const u = (i - 14) * 1.1
        c.beginPath()
        c.moveTo(0, a + u)
        c.bezierCurveTo(x * 0.6, a + u, x * 0.56, b + u, x, b + u * 0.18)
        c.bezierCurveTo(x * 1.5, b - u, x * 1.5, h - a + u, w, h - a + u)
        line(i % 6 ? '#ff85ab23' : '#bafaff52', 0.65)
      }
      glow(x, b, 29, ink + '99')
      c.fillStyle = '#fff'
      c.fillRect(x - 2, b - 2, 4, 4)
      c.font = '10px monospace'
      c.fillText(words[j], 10, a - 5)
      c.fillText(words[11 - j], w - 68, h - a - 5)
    }
  } else {
    for (let j = 0; j < 86; j++) {
      c.beginPath()
      for (let i = 0; i <= 200; i++) {
        const u = i / 200,
          v = j / 85
        const amp =
          sin(u * Math.PI) ** 2 *
          (0.5 + 0.27 * cos(u * 19 + t + v * 5) + 0.23 * sin(u * 50 - t * 2 + v * 3))
        const noise = Math.abs(sin(i * 31 + j * 0.13 + t) * cos(i * 19 - t * 0.65))
        c.lineTo(
          w * (0.11 + u * 0.84 - v * 0.09),
          h * (0.5 + v * 0.46 - amp * (0.32 + 0.2 * noise))
        )
      }
      line(j < 12 ? '#ff9b685f' : j < 56 ? '#fa72e747' : '#ab94ff6b', 0.85)
    }
  }
  c.globalCompositeOperation = 'source-over'
  for (let i = 0; i < w; i += 8) {
    c.fillStyle = i % 40 ? '#ffffff55' : '#fff'
    c.fillRect(i, h - 1, 1, i % 40 ? -4 : -10)
  }
}
// Decorative signal traces. Numerical readouts are kept separate from the animation.
function traces(c: CanvasRenderingContext2D, w: number, h: number, t: number, ink: string) {
  const cell = w / 3
  c.save()
  c.translate(0, h)
  c.fillStyle = '#090a0e'
  c.fillRect(0, 0, w, 80)
  c.strokeStyle = '#37373e'
  c.lineWidth = 1
  c.strokeRect(0, 0, w, 80)
  c.strokeRect(cell, 0, cell, 80)
  c.font = '10px monospace'
  for (const [i, title] of ['01 / FOLD', '02 / PHASE', '03 / PULSE'].entries()) {
    c.fillStyle = '#ddd'
    c.fillText(title, i * cell + 9, 16)
  }
  const span = cell - 20
  for (let i = 0; i < 8; i++) {
    c.beginPath()
    let y = 26 + i * 6
    c.moveTo(10, y)
    for (let j = 0; j < 3; j++) {
      const x = 10 + (j * span) / 3
      const next = 47 + (Math.floor(i / 2 ** (j + 1)) - (4 / 2 ** j - 1) / 2) * 12
      c.bezierCurveTo(x + span / 5, y, x + span / 6, next, x + span / 3, next)
      y = next
    }
    c.strokeStyle = ink
    c.stroke()
  }
  c.fillStyle = '#fff'
  c.beginPath()
  c.arc(cell - 10, 47, 3, 0, tau)
  c.fill()
  for (let j = 0; j < 3; j++) {
    c.beginPath()
    for (let i = 0; i <= 90; i++) {
      const f = i / 90
      c.lineTo(cell + 10 + f * span, 47 + 17 * sin(f * 10 + t * (j + 1) + j) * sin(f * Math.PI))
    }
    c.strokeStyle = [ink, '#fffb', '#fff6'][j]
    c.stroke()
  }
  for (let i = 0; i < 19; i++) {
    c.fillStyle = i % 5 === 0 ? '#fff' : ink
    c.fillRect(
      cell * 2 + 10 + (i * span) / 19,
      70,
      span / 28,
      -7 - 34 * (0.5 + 0.5 * sin(i * 0.91 + t * 2)) * Math.abs(cos(i * 5 + t))
    )
  }
  c.restore()
}

function Scene({ mode, paused }: { mode: number; paused: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const el = canvas.current!,
      c = el.getContext('2d')!
    let frame = 0,
      last = -100
    function draw(now: number) {
      if (!paused) frame = requestAnimationFrame(draw)
      if (now - last < 40) return
      last = now
      const w = el.clientWidth,
        h = el.clientHeight,
        d = Math.min(2, devicePixelRatio)
      if (!w || !h) return
      if (el.width !== Math.round(w * d) || el.height !== Math.round(h * d)) {
        el.width = Math.round(w * d)
        el.height = Math.round(h * d)
      }
      c.setTransform(d, 0, 0, d, 0, 0)
      const traceHeight = h >= 330 ? 80 : 0
      paint(c, w, h - traceHeight, now / 1000, mode)
      if (traceHeight) traces(c, w, h - traceHeight, now / 1000, colors[mode])
    }
    const observer = new ResizeObserver(() => {
      if (paused) {
        last = -100
        draw(performance.now())
      }
    })
    observer.observe(el)
    const visible = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame)
      if (entry.isIntersecting) draw(performance.now())
    })
    visible.observe(el)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      visible.disconnect()
    }
  }, [mode, paused])
  return <canvas ref={canvas} aria-hidden="true" />
}
export function Signal({
  stage,
  task = 'Observatory',
  children,
  stop,
}: {
  stage?: string
  task?: string
  children?: ReactNode
  stop?: () => void
}) {
  const { p } = useApp()
  const [mode, setMode] = useState(0),
    [paused, pause] = useState(p.motion),
    [full, expand] = useState(
      !!stage && !p.motion && !['hint', 'evaluation', 'tutor'].includes(task)
    ),
    [elapsed, tick] = useState(0)
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const start = performance.now()
    const timer = setInterval(() => tick((performance.now() - start) / 1000), 250)
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    if (media.matches || p.motion) pause(true)
    return () => clearInterval(timer)
  }, [p.motion])
  useEffect(() => {
    const el = dialog.current
    if (full) el?.showModal()
    return () => el?.close()
  }, [full])
  const status = stage?.split(' ')[0] ?? 'PREVIEW'
  const chars = stage?.match(/(\d+) CHARS/)?.[1] ?? '0'
  const body = (
    <div className="signal" style={{ '--beam': colors[mode] } as React.CSSProperties}>
      <div className="scopeHead">
        <b>▰ UNFOLD / {task}</b>
        <button
          type="button"
          aria-label={paused ? 'Play animation' : 'Pause animation'}
          onClick={() => pause(!paused)}
        >
          {paused ? <Play size={16} /> : <Pause size={16} />}
        </button>
        <button
          type="button"
          aria-label={full ? 'Minimize visualizer' : 'Expand visualizer'}
          onClick={() => expand(!full)}
        >
          {full ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
        </button>
      </div>
      <div className="scopeStats">
        {[
          ['Engine', model(p.symbol).name],
          ['Mode', p.thinking],
          ['Elapsed', elapsed.toFixed(1) + 's'],
          ['Chars', stage ? chars : '—'],
        ].map(([k, v]) => (
          <div key={k}>
            {k}
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      <div className="scopeScreen">
        <Scene mode={mode} paused={paused} />
        <span>● {status}</span>
        <span>
          FIG. 0{mode + 1} / {views[mode]}
        </span>
      </div>
      <div className="scopeTabs">
        {views.map((v, i) => (
          <button type="button" key={v} aria-pressed={i === mode} onClick={() => setMode(i)}>
            {v}
          </button>
        ))}
      </div>
      <div className="scopeEnd">
        <span role="status">{children ?? 'Visual preview · No engine request'}</span>
        {stop && (
          <button type="button" onClick={stop}>
            Stop
          </button>
        )}
      </div>
    </div>
  )
  if (full)
    return (
      <dialog
        className="scopeDialog job"
        ref={dialog}
        aria-label="Engine visualizer"
        onCancel={() => expand(false)}
      >
        {body}
      </dialog>
    )
  if (!stage) return body
  return (
    <div className="job mono">
      <span role="status">{children}</span>
      <button type="button" onClick={() => expand(true)}>
        Visualize
      </button>
      <button type="button" onClick={stop}>
        Stop
      </button>
    </div>
  )
}
