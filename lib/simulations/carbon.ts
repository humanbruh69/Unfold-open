// Cartesian coordinates in units of the nearest-neighbour distance.
// Finite crystal fragments have fewer neighbours at their cut surfaces.
export type Point = [number, number, number]
type Edge = [number, number]
const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
function connections(points: Point[], spacing: number) {
  const edges: Edge[] = []
  points.forEach((a, i) =>
    points.slice(0, i).forEach((b, j) => {
      if (Math.abs(distance(a, b) - spacing) < 1e-5) edges.push([i, j])
    })
  )
  return edges
}
function fullerene() {
  const phi = (1 + Math.sqrt(5)) / 2
  const vertices: Point[] = []
  for (const a of [-1, 1])
    for (const b of [-phi, phi]) vertices.push([0, a, b], [a, b, 0], [b, 0, a])
  // Truncating each edge of the icosahedron at its thirds gives C60.
  const points: Point[] = []
  for (const [i, j] of connections(vertices, 2)) {
    for (const [a, b] of [
      [vertices[i], vertices[j]],
      [vertices[j], vertices[i]],
    ]) {
      points.push(a.map((x, k) => x + b[k] / 2) as Point)
    }
  }
  return points
}
function diamond() {
  const points: Point[] = []
  // Face-centred cubic lattice with a two-atom basis, in quarter cells.
  for (let x = -4; x <= 4; x += 2)
    for (let y = -4; y <= 4; y += 2)
      for (let z = -4; z <= 4; z += 2) {
        if ((x + y + z) % 4) continue
        for (const d of [0, 1]) {
          const p: Point = [x + d, y + d, z + d]
          if (Math.hypot(...p) <= 4.25) points.push(p.map((v) => v / Math.sqrt(3)) as Point)
        }
      }
  return points
}
function graphite() {
  const points: Point[] = []
  for (const layer of [-1, 1])
    for (let i = -3; i <= 3; i++)
      for (let j = -3; j <= 3; j++)
        for (const offset of [0, 1]) {
          // AB stacking. Interlayer separation approximately 3.35 / 1.42.
          const x = (Math.sqrt(3) * (i + j)) / 2,
            z = 1.5 * (i - j) + offset + layer * 0.5
          if (Math.hypot(x, z) < 3.25) points.push([x, layer * 1.18, z])
        }
  return points.filter((a) => points.filter((b) => Math.abs(distance(a, b) - 1) < 1e-5).length > 1)
}
function model(points: Point[], coordination: number) {
  const edges = connections(points, 1)
  const radius = Math.max(...points.map((p) => Math.hypot(...p)))
  const neighbours = points.map(() => [] as number[])
  for (const [a, b] of edges) {
    neighbours[a].push(b)
    neighbours[b].push(a)
  }
  return { points, edges, radius, neighbours, coordination }
}
export const structures = [
  {
    ...model(fullerene(), 3),
    title: 'Fullerene',
    symbol: 'C₆₀',
    shape: 'Cage',
    detail:
      'Twelve pentagons and twenty hexagons close into a hollow cage. Each carbon joins three others.',
    cue: 'Rotate until a pentagon faces you. How many hexagons share its edges?',
  },
  {
    ...model(diamond(), 4),
    title: 'Diamond',
    symbol: 'C',
    shape: 'Crystal',
    detail:
      'Four bonds spread out around each interior carbon in a tetrahedron. The rigid network extends in all three dimensions.',
    cue: 'Select a carbon near the center. Can you see all four neighbors at once?',
  },
  {
    ...model(graphite(), 3),
    title: 'Graphite',
    symbol: 'C',
    shape: 'Layers',
    detail:
      'Each interior carbon has three neighbors in its sheet. Weaker forces between the sheets let them slide past each other.',
    cue: 'Turn the model edge-on. Look for the gap between the two sheets.',
  },
]
export type Structure = (typeof structures)[number]
export function project([x, y, z]: Point, yaw: number, pitch: number, radius: number) {
  const u = x * Math.cos(yaw) + z * Math.sin(yaw),
    v = z * Math.cos(yaw) - x * Math.sin(yaw)
  const depth = (v * Math.cos(pitch) + y * Math.sin(pitch)) / radius
  const scale = 1 / ((1 - depth * 0.18) * radius)
  return { x: u * scale, y: (y * Math.cos(pitch) - v * Math.sin(pitch)) * scale, depth, scale }
}
