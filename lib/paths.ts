type Link = { from: string; to: string }
// A conceptual connection can be followed in either direction. The map retains the original arrows.
export function neighborhood(start: string, links: Link[], radius = Infinity) {
  const adjacent = new Map<string, Set<string>>()
  function add(a: string, b: string) {
    if (!adjacent.has(a)) adjacent.set(a, new Set())
    adjacent.get(a)!.add(b)
  }
  for (const { from, to } of links) {
    add(from, to)
    add(to, from)
  }
  const parent = new Map<string, string>([[start, start]])
  let frontier = [start]
  for (let step = 0; step < radius && frontier.length; step++) {
    const next: string[] = []
    for (const name of frontier)
      for (const n of adjacent.get(name) ?? []) {
        if (parent.has(n)) continue
        parent.set(n, name)
        next.push(n)
      }
    frontier = next
  }
  return parent
}
export function pathBetween(start: string, finish: string, links: Link[]) {
  if (!start || !finish) return []
  const tree = neighborhood(start, links)
  if (!tree.has(finish)) return []
  const path = [finish]
  while (path[0] !== start) path.unshift(tree.get(path[0])!)
  return path
}
