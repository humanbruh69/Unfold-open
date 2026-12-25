'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowUpRight, Box } from 'lucide-react'
import { project, structures, type Structure } from '@/lib/simulations/carbon'
import { useApp } from '@/lib/store'

const initial = (index: number) => ({ yaw: -0.44, pitch: index === 2 ? 0.54 : 0.31 })
export function initialAtom(index: number) {
  const model = structures[index]
  const { yaw, pitch } = initial(index)
  return model.points
    .map((p, i) => ({ i, depth: project(p, yaw, pitch, model.radius).depth }))
    .filter(({ i }) => model.neighbours[i].length === model.coordination)
    .sort((a, b) => b.depth - a.depth)[0].i
}
const bound = (n: number) => Math.min(165, Math.max(55, n))
function paint(
  canvas: HTMLCanvasElement,
  model: Structure,
  view: ReturnType<typeof initial>,
  zoom: number,
  selected: number,
  solid: boolean
) {
  const c = canvas.getContext('2d')
  if (!c) return []
  const w = canvas.clientWidth,
    h = canvas.clientHeight,
    ratio = Math.min(2, devicePixelRatio)
  if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
    canvas.width = Math.round(w * ratio)
    canvas.height = Math.round(h * ratio)
  }
  c.setTransform(ratio, 0, 0, ratio, 0, 0)
  c.clearRect(0, 0, w, h)
  const size =
    (Math.min(w * 0.41, h * (canvas.hasAttribute('tabindex') ? 0.422 : 0.38)) * zoom) / 100
  const points = model.points.map((p, i) => {
    const { x, y, depth, scale } = project(p, view.yaw, view.pitch, model.radius)
    return {
      x: w / 2 + x * size,
      y: h / 2 + y * size,
      depth,
      r: scale * size * (solid ? 0.495 : 0.222),
      i,
    }
  })
  const layers: { depth: number; render: () => void }[] = []
  if (!solid)
    for (const [i, j] of model.edges) {
      const a = points[i],
        b = points[j],
        hot = i === selected || j === selected
      // Split bonds to interleave them with atoms in the depth ordering.
      const dx = b.x - a.x,
        dy = b.y - a.y,
        len = Math.hypot(dx, dy)
      if (len < 0.1) continue
      const thickness = (a.r + b.r) * 0.165
      const gradient = c.createLinearGradient(
        a.x - (thickness * dy) / len,
        a.y + (thickness * dx) / len,
        a.x + (thickness * dy) / len,
        a.y - (thickness * dx) / len
      )
      gradient.addColorStop(0, hot ? '#ad2d08' : '#50565e')
      gradient.addColorStop(0.4, hot ? '#ffb485' : '#faf8f0')
      gradient.addColorStop(1, hot ? '#ff501c' : '#747780')
      for (let k = 0; k < 4; k++) {
        const depth = a.depth + ((b.depth - a.depth) * (k + 0.5)) / 4
        layers.push({
          depth: depth - 0.055,
          render: () => {
            c.globalAlpha = hot ? 1 : 0.71 + 0.27 * depth
            c.strokeStyle = gradient
            c.lineWidth = thickness * 2
            c.lineCap = 'butt'
            c.beginPath()
            c.moveTo(a.x + (dx * k) / 4, a.y + (dy * k) / 4)
            c.lineTo(
              a.x + (dx * (k + 1)) / 4 + (dx / len) * 0.65,
              a.y + (dy * (k + 1)) / 4 + (dy / len) * 0.65
            )
            c.stroke()
          },
        })
      }
    }
  for (const { x, y, r, depth, i } of points)
    layers.push({
      depth,
      render: () => {
        const hot = i === selected,
          near = model.neighbours[selected]?.includes(i)
        const g = c.createRadialGradient(x - r * 0.38, y - r * 0.46, 0, x, y, r)
        const stops = hot
          ? ['#fff4d6', '#ffb58c', '#ff531d', '#9f2600', '#ff7237']
          : ['#fff', '#f4f3ec', '#abaeaf', '#414551', '#858994']
        ;[0, 0.16, 0.48, 0.91, 1].forEach((stop, i) => g.addColorStop(stop, stops[i]))
        c.globalAlpha = 1
        c.fillStyle = g
        c.beginPath()
        c.arc(x, y, r, 0, 2 * Math.PI)
        c.fill()
        if (!hot && !near) {
          c.fillStyle = 'rgba(13,16,20,' + (0.26 - 0.25 * depth) + ')'
          c.fill()
        }
        c.strokeStyle = near || hot ? '#ff682d' : '#13151a'
        c.lineWidth = near || hot ? 2 : 1
        c.stroke()
      },
    })
  layers.sort((a, b) => a.depth - b.depth).forEach((l) => l.render())
  return points.sort((a, b) => b.depth - a.depth)
}

type Props = {
  index: number
  zoom: number
  selected: number
  solid: boolean
  spin: boolean
  pick?: (i: number) => void
  pause?: () => void
  scale?: (n: number) => void
}
export function CarbonView({ index, zoom, selected, solid, spin, pick, pause, scale }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null),
    angle = useRef(initial(index)),
    refresh = useRef(() => {}),
    hits = useRef<ReturnType<typeof paint>>([]),
    drag = useRef<{ x: number; y: number; id: number; distance: number } | null>(null)
  const model = structures[index]
  useEffect(() => {
    const el = canvas.current!
    let frame = 0,
      last = 0,
      visible = false
    const draw = () => {
      hits.current = paint(el, model, angle.current, zoom, selected, solid)
    }
    refresh.current = draw
    function animate(time: number) {
      if (last) angle.current.yaw += Math.min(50, time - last) * 0.0004
      last = time
      draw()
      frame = requestAnimationFrame(animate)
    }
    function sync() {
      cancelAnimationFrame(frame)
      last = 0
      if (visible && !document.hidden && spin) frame = requestAnimationFrame(animate)
    }
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      sync()
    })
    const ro = new ResizeObserver(draw)
    ro.observe(el)
    io.observe(el)
    document.addEventListener('visibilitychange', sync)
    draw()
    return () => {
      cancelAnimationFrame(frame)
      ro.disconnect()
      io.disconnect()
      document.removeEventListener('visibilitychange', sync)
    }
  }, [model, zoom, selected, solid, spin])
  function turn(x: number, y: number) {
    angle.current.yaw += x
    angle.current.pitch += y
    refresh.current()
  }
  return (
    <canvas
      className="carbonCanvas"
      ref={canvas}
      tabIndex={pick ? 0 : undefined}
      aria-hidden={!pick}
      role={pick ? 'group' : undefined}
      aria-label={
        pick
          ? model.title +
            ' 3D model. Drag or use arrow keys to rotate. Plus and minus zoom. Select atoms with the controls below.'
          : undefined
      }
      onKeyDown={(e) => {
        const step = e.shiftKey ? 0.35 : 0.13
        const moves: Record<string, number[]> = {
          ArrowLeft: [-step, 0],
          ArrowRight: [step, 0],
          ArrowUp: [0, step],
          ArrowDown: [0, -step],
        }
        const move = moves[e.key]
        if (move) {
          e.preventDefault()
          pause?.()
          turn(move[0], move[1])
        }
        if (['+', '=', '-'].includes(e.key)) {
          e.preventDefault()
          scale?.(bound(zoom + (e.key === '-' ? -5 : 5)))
        }
      }}
      onPointerDown={(e) => {
        if (!pick || !e.isPrimary) return
        pause?.()
        e.currentTarget.setPointerCapture(e.pointerId)
        drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId, distance: 0 }
      }}
      onPointerMove={(e) => {
        const d = drag.current
        if (!d || d.id !== e.pointerId) return
        const dx = e.clientX - d.x,
          dy = e.clientY - d.y
        d.distance += Math.hypot(dx, dy)
        d.x = e.clientX
        d.y = e.clientY
        turn(dx * 0.012, -dy * 0.012)
      }}
      onLostPointerCapture={() => {
        drag.current = null
      }}
      onPointerUp={(e) => {
        const d = drag.current
        if (!d || d.id !== e.pointerId) return
        if (d.distance < 6) {
          const rect = e.currentTarget.getBoundingClientRect()
          const hit = hits.current.find(
            (p) =>
              Math.hypot(p.x - e.clientX + rect.left, p.y - e.clientY + rect.top) <=
              Math.max(12, p.r)
          )
          if (hit) pick?.(hit.i)
        }
        drag.current = null
      }}
    />
  )
}

export function CarbonFeature() {
  const reduced = useApp((s) => s.p.motion)
  const [active, play] = useState(false)
  return (
    <Link
      className="carbonFeature"
      href="/lab/3d"
      onMouseEnter={() => play(!reduced && !matchMedia('(prefers-reduced-motion: reduce)').matches)}
      onMouseLeave={() => play(false)}
    >
      <div>
        <span className="mono">
          <Box size={16} />
          3D lab
        </span>
        <h3>
          Carbon in 3D<i>.</i>
        </h3>
        <p>Rotate a cage, a crystal and a stack of sheets.</p>
      </div>
      <div className="miniCarbon">
        <CarbonView
          index={0}
          selected={initialAtom(0)}
          zoom={105}
          solid={false}
          spin={active && !reduced}
        />
      </div>
      <ArrowUpRight size={28} />
    </Link>
  )
}
