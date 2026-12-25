export function fall(height: number, gravity: number, time: number) {
  const fallTime = Math.sqrt((2 * height) / gravity),
    t = Math.min(time, fallTime)
  return {
    fallTime,
    impactSpeed: gravity * fallTime,
    position: Math.max(0, height - (gravity * t * t) / 2),
    velocity: -gravity * t,
    elapsed: t,
  }
}
export function wave(f: number, a: number, w: number, t: number, x: number) {
  return { waveSpeed: f * w, y: a * Math.sin(2 * Math.PI * (x / w - f * t)) }
}
export const fmt = (v: number) => String(Number(v.toFixed(3)))
export function geometry(ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax,
    dy = by - ay,
    slope = dx ? dy / dx : null,
    b = ay - (slope ?? 0) * ax
  return {
    distance: Math.hypot(dx, dy),
    slope,
    midpoint: [(ax + bx) / 2, (ay + by) / 2],
    equation:
      slope === null
        ? dy
          ? 'x = ' + fmt(ax)
          : 'No unique line'
        : 'y = ' + fmt(slope) + 'x ' + (b < 0 ? '−' : '+') + ' ' + fmt(Math.abs(b)),
  }
}
export const labs = {
  'free-fall': 'Free fall',
  wave: 'Wave explorer',
  geometry: 'Coordinate geometry',
}
export type Sim = keyof typeof labs
