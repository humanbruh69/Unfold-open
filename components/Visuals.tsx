import { useId } from 'react'
import type { Visuals } from '@/lib/schemas/visuals'
import { Notation } from './Notation'

type Drawing = NonNullable<Visuals['figure']>
function Drawing({ points, lines, circles = [], angles = [], alt }: Drawing) {
  const arrow = useId()
  // Uniform scaling keeps slopes, angles and distances consistent on narrow screens.
  const xs = points.map((p) => p[0]),
    ys = points.map((p) => p[1])
  for (const [i, r] of circles) {
    xs.push(xs[i] - r, xs[i] + r)
    ys.push(ys[i] - r, ys[i] + r)
  }
  const minX = Math.min(...xs),
    maxX = Math.max(...xs),
    minY = Math.min(...ys),
    maxY = Math.max(...ys)
  const scale = Math.min(294 / (maxX - minX), 198 / (maxY - minY), 1e8)
  const height = Math.max(150, 94 + (maxY - minY) * scale)
  const pos = points.map(([x, y, name]) => ({
    x: 204 + (x - (minX + maxX) / 2) * scale,
    y: height / 2 - (y - (minY + maxY) / 2) * scale,
    name,
  }))
  function label(x: number, y: number, text: string) {
    const width = Math.min(120, 9.5 * text.length)
    return (
      text && (
        <text
          x={Math.min(400 - width / 2, Math.max(8 + width / 2, x))}
          y={Math.max(14, Math.min(height - 14, y))}
          textAnchor="middle"
          dominantBaseline="central"
        >
          {text}
        </text>
      )
    )
  }
  return (
    <svg className="lessonDrawing" viewBox={`0 0 408 ${height}`} role="img" aria-label={alt}>
      <title>{alt}</title>
      <defs>
        <marker id={arrow} markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto">
          <path d="M0 0L6 3L0 6Z" fill="var(--accent)" />
        </marker>
      </defs>
      <g fill="none" stroke="currentColor" strokeWidth="2">
        {circles.map(([i, r], k) => (
          <circle key={k} cx={pos[i].x} cy={pos[i].y} r={r * scale} />
        ))}
        {lines.map(([i, j, , style], k) => (
          <line
            key={k}
            x1={pos[i].x}
            y1={pos[i].y}
            x2={pos[j].x}
            y2={pos[j].y}
            strokeDasharray={style === 'dash' ? '5 5' : undefined}
            stroke={style === 'arrow' ? 'var(--accent)' : undefined}
            markerEnd={style === 'arrow' ? `url(#${arrow})` : undefined}
          />
        ))}
      </g>
      {angles.map(([i, v, j, name], k) => {
        const { x, y } = pos[v]
        const direction = (n: number) => Math.atan2(pos[n].y - y, pos[n].x - x)
        const length = (n: number) => Math.hypot(pos[n].x - x, pos[n].y - y)
        const a = direction(i),
          b = direction(j),
          delta = Math.atan2(Math.sin(b - a), Math.cos(b - a))
        const right = Math.abs(Math.abs(delta) - Math.PI / 2) < 0.001
        const r = Math.min(right ? 15 : 28, length(i) * 0.3, length(j) * 0.3)
        const point = (t: number, d = r) => [x + d * Math.cos(t), y + d * Math.sin(t)].join(' ')
        const mid = a + delta / 2
        const path = right
          ? `L${point(mid, r * Math.SQRT2)} L`
          : `A${r} ${r} 0 0 ${delta > 0 ? 1 : 0} `
        return (
          <g key={k}>
            <path
              d={`M${point(a)} ${path}${point(b)}`}
              fill="none"
              stroke="var(--accent)"
              strokeWidth="2"
            />
            {label(x + (r + 21) * Math.cos(mid), y + (r + 21) * Math.sin(mid), name)}
          </g>
        )
      })}
      {lines.map(([i, j, name], k) => {
        const a = pos[i],
          b = pos[j],
          x = (a.x + b.x) / 2,
          y = (a.y + b.y) / 2
        const t = Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2
        const dx = Math.cos(t),
          dy = Math.sin(t)
        const offset =
          ((x - 204) * dx + (y - height / 2) * dy < 0 ? -1 : 1) *
          (15 + Math.abs(dx) * name.length * 4)
        return <g key={k}>{label(x + offset * dx, y + offset * dy, name)}</g>
      })}
      {pos.map(({ x, y, name }, i) => {
        const dir = Math.atan2(y - height / 2, x - 204)
        return (
          name && (
            <g key={i}>
              <circle cx={x} cy={y} r="4.5" fill="var(--accent)" stroke="currentColor" />
              {label(x + Math.cos(dir) * (15 + name.length * 4), y + Math.sin(dir) * 17, name)}
            </g>
          )
        )
      })}
    </svg>
  )
}

export function VisualsPanel({ figure, table }: Visuals) {
  return (
    <>
      {figure && <Drawing {...figure} />}
      {table && (
        <div className="lessonGrid" role="region" tabIndex={0} aria-label="Data table">
          <table>
            <thead>
              <tr>
                {table.headers.map((h, i) => (
                  <th key={i} scope="col">
                    <Notation text={h} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map(([first, ...rest], i) => (
                <tr key={i}>
                  <th scope="row">
                    <Notation text={first} />
                  </th>
                  {rest.map((cell, j) => (
                    <td key={j}>
                      <Notation text={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
