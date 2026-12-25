import { type Study, type Scheduled, edge, type Meta } from './schemas'
import type { z } from 'zod'
export type Vertex = {
  title: string
  state: string
  definition: string
  subject: string
  lessonId?: string
  progress?: number
  meta: Meta
}
export function graph(lessons: Study[], cards: Scheduled[], edges: z.infer<typeof edge>[]) {
  const nodes = new Map<string, Vertex>(),
    links = [...edges]
  const titles = new Map(lessons.map((l) => [l.id, l.title]))
  for (const l of lessons) {
    const reviews = cards.filter((c) => c.lessonId === l.id)
    const state = reviews.some((c) => c.last && c.due <= Date.now())
      ? 'Review due'
      : reviews.length && reviews.every((c) => c.streak > 0)
        ? 'Understood'
        : l.position || Object.keys(l.results).length
          ? 'Learning'
          : 'Discovered'
    const base = { subject: l.subject, meta: l.generationMeta }
    const current = {
      ...base,
      state,
      progress: l.completed ? 100 : Math.round((100 * l.position) / l.blocks.length),
      lessonId: l.id,
    }
    nodes.set(l.title, { ...current, title: l.title, definition: l.description })
    function link(from: string, to: string, why: string) {
      if (from !== to)
        links.push({ id: 'link' + links.length, from, to, why, meta: l.generationMeta })
    }
    if (l.origin) {
      const parent = titles.get(l.origin.id)
      if (parent) link(parent, l.title, l.origin.why)
    }
    for (const c of l.concepts) {
      if (!nodes.get(c.name)?.lessonId)
        nodes.set(c.name, { ...current, title: c.name, definition: c.definition })
      link(l.title, c.name, c.definition)
    }
    for (const name of [...l.prerequisites, ...l.relatedConcepts]) {
      const required = l.prerequisites.includes(name)
      const why = required
        ? 'Prerequisite identified in ' + l.title
        : 'Related concept identified in ' + l.title
      if (!nodes.has(name))
        nodes.set(name, { ...base, title: name, state: 'Unexplored', definition: why })
      if (required) link(name, l.title, why)
      else link(l.title, name, why)
    }
  }
  for (const e of edges)
    if (nodes.has(e.from) && !nodes.has(e.to))
      nodes.set(e.to, {
        title: e.to,
        meta: e.meta,
        definition: e.why,
        subject: nodes.get(e.from)!.subject,
        state: 'Unexplored',
      })
  return { nodes, links: links.filter((e) => nodes.has(e.from) && nodes.has(e.to)) }
}
