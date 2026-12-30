import { lessonChecks } from '../understanding'
import { localModel } from '../deck'
import type { Session } from '../cross'
import type { Source } from '../sources'
export type DocumentRecord = Source & { id: string }
import { formula } from '../simulations/curves'
import Dexie, { type Table } from 'dexie'
import { z } from 'zod'
import {
  type Meta,
  type Study,
  type SavedLab,
  type Scheduled,
  type Card,
  review,
  edge,
  batch,
  queued,
  activity,
  archive,
} from '../schemas'
export type Usage = {
  timestamp: number
  taskType: string
  thinkingLevel: string
  modelId: string
  latencyMs: number
  promptTokenCount?: number
  candidatesTokenCount?: number
  thoughtsTokenCount?: number
  totalTokenCount?: number
  cost?: number
  status: string
}
export const db = new Dexie('unfold') as Dexie & {
  documents: Table<DocumentRecord, string>
  exams: Table<Session, string>
  labs: Table<SavedLab, string>
  lessons: Table<Study, string>
  cards: Table<Scheduled, string>
  edges: Table<z.infer<typeof edge>, string>
  batches: Table<z.infer<typeof batch>, string>
  queue: Table<z.infer<typeof queued>, string>
  events: Table<z.infer<typeof activity>, string>
  usage: Table<Usage, number>
  settings: Table<object, string>
}
db.version(1).stores({
  lessons: 'id,viewed',
  cards: 'id,lessonId,due',
  edges: 'id',
  batches: 'id',
  queue: 'title',
  events: 'id,lessonId,time',
  usage: '++id,timestamp',
  settings: '',
})
db.version(2).stores({ labs: 'id,updated' })
db.version(3).stores({ documents: 'id,name,[name+id]', exams: 'id,updated' })
export const uid = () => crypto.randomUUID()
export function schedule(card: Card, lessonId: string, meta: Meta, stepKey?: string): Scheduled {
  return {
    id: uid(),
    lessonId,
    card,
    meta,
    stepKey,
    due: Date.now(),
    correct: 0,
    incorrect: 0,
    streak: 0,
    hints: 0,
    independent: 0,
  }
}
export function grade(
  c: Scheduled,
  correct: boolean,
  hints: number,
  confidence: number,
  days: number[],
  now = Date.now()
) {
  const independent = hints === 0
  const interval =
    correct && independent ? days[Math.min(days.length - 1, c.streak)] * 86400000 : 600000
  return {
    ...c,
    correct: c.correct + Number(correct),
    incorrect: c.incorrect + Number(!correct),
    independent: c.independent + Number(independent),
    streak: correct && independent ? c.streak + 1 : 0,
    hints: c.hints + hints,
    confidence,
    last: now,
    due: now + interval,
  }
}
// Let the lesson set the first due date without counting it as a Recall pass.
export function firstReview(
  result: Study['results'][string],
  intervals: number[],
  now = Date.now()
) {
  if (result.correct === undefined) return
  return (
    now + (result.correct && !result.hints && !result.misses ? intervals[0] * 86400000 : 600000)
  )
}

export async function scheduleAttempt(
  lessonId: string,
  key: string,
  result: Study['results'][string],
  intervals: number[]
) {
  const due = firstReview(result, intervals)
  if (due === undefined) return
  const card = await db.cards
    .where('lessonId')
    .equals(lessonId)
    .filter((card) => card.stepKey === key && !card.last && !card.scheduledFromLesson)
    .first()
  if (card) await db.cards.update(card.id, { due, scheduledFromLesson: true })
}
export async function completeLesson(id: string, intervals: number[]) {
  await db.transaction('rw', db.lessons, db.events, db.cards, async () => {
    const lesson = await db.lessons.get(id)
    if (!lesson || lesson.completed) return
    await db.lessons.update(id, { completed: true })
    if (lesson.generationMeta.modelId !== localModel) {
      for (const { key, result } of lessonChecks(lesson)) {
        if (result) await scheduleAttempt(id, key, result, intervals)
      }
    }
    if (lesson.extended) return
    await db.events.put({
      id: 'complete:' + id,
      lessonId: id,
      action: 'complete',
      time: Date.now(),
      seconds: 0,
    })
  })
}
export async function saveStudy(s: Study) {
  await db.transaction('rw', db.lessons, db.cards, db.queue, async () => {
    await db.lessons.put(s)
    if (![localModel, 'unfold-starter'].includes(s.generationMeta.modelId))
      await db.queue.delete(s.topic)
    for (const [index, b] of s.blocks.entries()) {
      const result = review.safeParse(b)
      if (result.success)
        await db.cards.put(schedule(result.data, s.id, s.generationMeta, String(index)))
    }
  })
}
export const tables = ['lessons', 'cards', 'queue', 'events', 'edges', 'batches', 'labs'] as const
export async function backup() {
  const pairs = await Promise.all(tables.map(async (k) => [k, await db[k].toArray()]))
  return archive.parse({ version: 1, ...Object.fromEntries(pairs) })
}
export async function restore(input: unknown) {
  const data = archive.parse(input)
  await db.transaction(
    'rw',
    tables.map((k) => db[k]),
    async () => {
      for (const k of tables) await db.table(k).bulkPut(data[k])
    }
  )
}
function tableRow(cells: string[]) {
  return '| ' + cells.map((c) => c.replaceAll('|', '\\|').replace(/\s+/g, ' ')).join(' | ') + ' |'
}
export function markdown(l: Study) {
  return [
    '# ' + l.title,
    l.description,
    ...(l.sourceNames ?? []).map((name, i) => 'S' + (i + 1) + ' · ' + name),
    l.generationMeta.modelId + ' · ' + l.generationMeta.resolvedThinkingLevel,
    ...[
      ...l.blocks,
      ...(l.adaptations ?? []).map((e) => e.block),
      ...l.extras.map((e) => e.block),
    ].map((b) =>
      [
        '## ' + b.type,
        b.text,
        'latex' in b ? b.latex : '',
        'options' in b ? b.options.join('\n') : '',
        'answer' in b ? b.answer : '',
        'figure' in b && b.figure ? 'Figure — ' + b.figure.alt : '',
        'table' in b && b.table
          ? [
              tableRow(b.table.headers),
              tableRow(b.table.headers.map(() => '---')),
              ...b.table.rows.map(tableRow),
            ].join('\n')
          : '',
        'rows' in b ? JSON.stringify(b.rows) : '',
        'nodes' in b
          ? [
              b.nodes.join(' · '),
              ...b.edges.map((e) => b.nodes[e.from] + ' → ' + b.nodes[e.to] + ' · ' + e.label),
            ].join('\n')
          : '',
        b.type === 'curve'
          ? [formula(b.baseline) + ' → ' + formula(b.trial) + ' at x = ' + b.x, b.explanation].join(
              '\n'
            )
          : '',
        b.type === 'breakdown'
          ? b.steps.map((step, i) => i + 1 + '. **' + step.title + '** ' + step.detail).join('\n')
          : '',
      ]
        .filter(Boolean)
        .join('\n\n')
    ),
    '## Notes',
    l.notes,
    ...l.highlights,
    '## Verify independently',
    ...l.references,
  ].join('\n\n')
}
export function sanitize(s: string, key = '') {
  return (key ? s.replaceAll(key, '[redacted]') : s)
    .replace(
      /AIza[\w-]{28,}|AQ\.[\w.-]{25,}|ya29\.[\w.-]+|Bearer\s+[\w.-]+|eyJ[\w-]+\.[\w-]+\.[\w-]+/gi,
      '[redacted]'
    )
    .replace(
      /((?:api.?key|authorization|(?:access|auth|session|refresh).?token|secret)["']?\s*[:=]\s*["']?)[^"'\s,}]+/gi,
      '$1[redacted]'
    )
}
