import { curveExperiment, breakdown } from '../simulations/curves'
import { labDesign } from '../simulations/studio'
import { z } from 'zod'
import { depths } from '../depth'
import { visuals } from './visuals'
export const text = z.string().trim().min(1).max(30000)
const list = z.array(text)
export const simIds = ['free-fall', 'wave', 'geometry'] as const
export const params = z
  .object({
    mass: z.number(),
    height: z.number(),
    gravity: z.number(),
    frequency: z.number(),
    amplitude: z.number(),
    wavelength: z.number(),
    ax: z.number(),
    ay: z.number(),
    bx: z.number(),
    by: z.number(),
  })
  .partial()
const base = { text }
const prose = <T extends string>(type: T) => z.object({ type: z.literal(type), ...base })
const exercise = <T extends string>(type: T) =>
  z.object({ type: z.literal(type), ...base, answer: text, hints: list.optional() })
const subjective = <T extends string>(type: T) => exercise(type).extend({ rubric: list.min(1) })
export const review = z.discriminatedUnion('type', [
  exercise('flashcard'),
  subjective('short_answer'),
  subjective('teach_back'),
  subjective('prediction'),
  exercise('multiple_choice')
    .extend({
      options: list.min(2).max(8),
      correctIndex: z
        .number()
        .int()
        .min(0)
        .describe('Zero-based correct option index. answer explains why.'),
    })
    .refine((q) => q.correctIndex < q.options.length),
])
export type Card = z.infer<typeof review>
const rows = z.array(z.object({ label: text, detail: text })).min(2)
export const explanation = prose('explanation')
export const question = exercise('question')
export const block = z.discriminatedUnion('type', [
  prose('heading'),
  explanation.extend(visuals),
  prose('analogy'),
  question.extend(visuals),
  ...review.options,
  curveExperiment,
  breakdown,
  prose('equation').extend({ latex: text }),
  prose('diagram')
    .extend({
      nodes: list.min(2).max(10),
      edges: z
        .array(
          z.object({
            from: z.number().int().nonnegative(),
            to: z.number().int().nonnegative(),
            label: text,
          })
        )
        .max(20),
    })
    .refine((b) => b.edges.every((e) => Math.max(e.from, e.to) < b.nodes.length)),
  prose('comparison').extend({ rows }),
  prose('timeline').extend({ rows }),
  prose('simulation').extend({ simulationId: z.enum(simIds), initial: params.optional() }),
  prose('misconception'),
  prose('experiment'),
  prose('counterexample'),
  prose('connection'),
  prose('reflection'),
  prose('summary'),
  prose('source').extend({ status: z.literal('unverified_ai_reference') }),
  prose('uncertainty'),
])
export type Block = z.infer<typeof block>
export const meta = z.object({
  modelId: text,
  resolvedThinkingLevel: text,
  requestedThinkingMode: text,
  learningMode: text,
  createdAt: z.number(),
  promptTokens: z.number().optional(),
  outputTokens: z.number().optional(),
  thoughtsTokenCount: z.number().optional(),
  total: z.number().optional(),
  latencyMs: z.number(),
  thoughts: z.string().optional(),
})
export type Meta = z.infer<typeof meta>
export const lessonWith = <T extends z.ZodType<Block>>(item: T) =>
  z
    .object({
      title: text,
      description: text,
      subject: text,
      difficulty: text,

      objectives: list.min(1),
      prerequisites: list,
      concepts: z.array(z.object({ name: text, definition: text })).min(1),
      sections: z
        .array(
          z.object({
            title: text,
            start: z.number().int().nonnegative().describe('Zero-based block index'),
          })
        )
        .min(1),
      blocks: z.array(item).min(1).max(100),
      relatedConcepts: list,
      references: list,
    })
    .refine(
      (l) =>
        l.sections[0].start === 0 &&
        l.sections.every(
          (s, i) => s.start < l.blocks.length && (!i || s.start > l.sections[i - 1].start)
        ),
      { message: 'Section indices must start at 0 and increase within blocks' }
    )
export const lesson = lessonWith(block)
export const evaluation = z.object({
  correct: z.boolean(),
  criteriaMet: list,
  gaps: list,
  misconceptions: list,
  followUp: text,
  confidenceGuidance: text,
})
export const discovery = z.object({
  items: z
    .array(z.object({ title: text, subject: text, difficulty: text, depth: z.enum(depths) }))
    .min(6)
    .max(9),
})
export const bridge = z.object({ from: text, to: text, why: text })
export const challenge = z.object({
  instruction: text,
  metric: z.enum(['fallTime', 'impactSpeed', 'waveSpeed', 'distance', 'slope']),
  target: z.number(),
  tolerance: z.number().min(0.001).max(1),
})
export const rabbitPaths = z
  .object({
    items: z
      .array(
        z.object({
          subject: text.max(60),
          question: text.max(200),
          why: text.max(260),
        })
      )
      .length(3),
  })
  .refine(
    ({ items }) =>
      new Set(items.map((x) => x.question.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''))).size === 3,
    'Give three distinct questions.'
  )
const sourceNames = z.array(text.max(180)).max(3).optional()
export const generated = lesson
  .extend({
    id: z.uuid(),
    version: z.literal(1),
    durationMinutes: z.number().positive().optional(),
    depth: z.enum(depths).optional(),
    generationMeta: meta,
    topic: text,
    position: z.number().int().nonnegative(),
    viewed: z.number(),
    completed: z.boolean(),
    extended: z.boolean().optional(),
    sourceNames,
    rabbit: z.object({ paths: rabbitPaths, meta }).optional(),
    origin: z.object({ id: z.uuid(), why: text.max(260) }).optional(),
    notes: z.string(),
    bookmarks: z.array(z.number().int().nonnegative()),
    highlights: list,
    collection: z.string(),
    saved: list,
    adaptations: z
      .array(z.object({ index: z.number().int().nonnegative(), block, meta }))
      .optional(),
    extras: z.array(z.object({ index: z.number(), block, meta, request: text, sourceNames })),
    results: z.record(
      z.string(),
      z.object({
        frame: z.number().int().min(0).max(20).optional(),
        correct: z.boolean().optional(),
        hints: z.number(),
        misses: z.number(),
        response: z.string().optional(),
        draft: z.string().optional(),
        confidence: z.number().int().min(1).max(5).optional(),
        feedback: evaluation.optional(),
        feedbackMeta: meta.optional(),
        hint: z.object({ text, meta: meta.optional() }).optional(),
      })
    ),
  })
  .refine(
    (l) =>
      l.position < l.blocks.length &&
      l.bookmarks.every((i) => i < l.blocks.length) &&
      l.extras.every((x) => x.index >= 0 && x.index < l.blocks.length)
  )
export type Study = z.infer<typeof generated>
export const scheduled = z.object({
  id: text,
  lessonId: z.uuid(),
  card: review,
  stepKey: z.string().optional(),
  scheduledFromLesson: z.boolean().optional(),
  meta,
  due: z.number(),
  last: z.number().optional(),
  streak: z.number(),
  correct: z.number(),
  incorrect: z.number(),
  hints: z.number(),
  independent: z.number(),
  confidence: z.number().optional(),
})
export type Scheduled = z.infer<typeof scheduled>
export const batch = z.object({
  id: text,
  items: z.array(
    discovery.shape.items.element.extend({
      skipped: z.boolean().optional(),
      depth: z.enum(depths).optional(),
      minutes: z.number().positive().optional(),
    })
  ),
  meta,
})
export const edge = bridge.extend({ id: text, meta })
export const queued = z.object({
  title: text,
  meta,
  minutes: z.number().positive().optional(),
  depth: z.enum(depths).optional(),
  difficulty: text.optional(),
})
export const activity = z.object({
  id: text,
  lessonId: text,
  time: z.number(),
  seconds: z.number(),
  action: z.enum(['advance', 'complete']).optional(),
  correct: z.boolean().optional(),
  confidence: z.number().optional(),
  independent: z.boolean().optional(),
  corrected: z.boolean().optional(),
  review: z.boolean().optional(),
})
export const savedLab = z.object({
  id: z.string().uuid(),
  updated: z.number(),
  prompt: text,
  design: labDesign,
  meta,
  previous: z.string().uuid().optional(),
})
export type SavedLab = z.infer<typeof savedLab>
export const archive = z
  .object({
    version: z.literal(1),
    lessons: z.array(generated),
    cards: z.array(scheduled),
    queue: z.array(queued),
    edges: z.array(edge),
    events: z.array(activity),
    batches: z.array(batch),
    labs: z.array(savedLab).default([]),
  })
  .strict()
export function dedupe(items: z.infer<typeof discovery>['items'], existing: string[]) {
  const key = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
  const seen = new Set(existing.map(key))
  return items.filter((i) => {
    const k = key(i.title)
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
}
