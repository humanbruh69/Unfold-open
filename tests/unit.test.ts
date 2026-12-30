import { it, expect, vi, describe } from 'vitest'
import { sample, quiz } from './data'
import { z } from 'zod'
import { lesson, block, archive, dedupe, review } from '../lib/schemas'
import {
  MODEL_REGISTRY,
  resolveThinkingLevel,
  transition,
  paid,
  thinking,
  type Mode,
} from '../lib/ai/models'
import { classify } from '../lib/ai/errors'
import { generate, probe, thinkingConfig } from '../lib/ai/client'
import { get, set, storeKey, pref, themes } from '../lib/store'
import { grade, schedule, sanitize, firstReview } from '../lib/db'
import { score, confirmGrade, emptyResult, nextHint, adaptiveLevel } from '../lib/progress'
import { fall, wave, geometry } from '../lib/simulations'
const mock = vi.hoisted(() => ({ stream: vi.fn(), single: vi.fn() }))
vi.mock('@google/genai', () => ({
  GoogleGenAI: class {
    models = { generateContentStream: mock.stream, generateContent: mock.single }
  },
}))
vi.mock('../lib/db', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/db')>()),
  db: { usage: { add: vi.fn(async () => {}) }, settings: { put: vi.fn(async () => {}) } },
}))
it('validates nested lessons and refuses unsafe diagrams, simulations and missing explanations', () => {
  expect(lesson.parse(sample).blocks.length).toBe(2)
  expect(lesson.safeParse({ ...sample, sections: [{ title: 'a', start: 2 }] }).success).toBe(false)
  for (const b of [
    { type: 'simulation', simulationId: 'evil', text: 'x' },
    { type: 'diagram', text: '<script>' },
    { ...quiz, answer: '' },
    { ...quiz, correctIndex: 5 },
  ])
    expect(block.safeParse(b).success).toBe(false)
  expect(archive.safeParse({ apiKey: 'secret' }).success).toBe(false)
  expect(z.toJSONSchema(lesson)).toBeTruthy()
})
describe.each(MODEL_REGISTRY)('$symbol levels', (m) => {
  for (const mode of Object.keys(thinking) as Mode[])
    it(mode, () => {
      const { level } = resolveThinkingLevel(m.modelId, mode)
      expect(m.supportedThinkingLevels).toContain(level)
      if (['Ne', 'H', 'C'].includes(m.symbol)) expect(level).not.toBe('minimal')
      if (['C', 'Li', 'Si', 'Xe'].includes(m.symbol)) expect(level).not.toBe('xhigh')
      pref({ thinking: mode })
      expect(thinkingConfig(m.modelId)).not.toHaveProperty('thinkingBudget')
    })
})
it('tracks six states', () => {
  expect([
    transition('clear'),
    transition('validate'),
    transition('ok'),
    transition('declare'),
    transition('verify'),
    transition('reject'),
  ]).toEqual(['unconfigured', 'validating', 'free', 'paid_declared', 'paid_verified', 'invalid'])
  expect(paid(transition('deny'))).toBe(false)
})
it.each([
  [401, '', 'INVALID_KEY'],
  [403, '', 'INVALID_KEY'],
  [429, 'free_tier limit: 0', 'PAID_TIER_REQUIRED'],
  [429, 'PerMinute', 'RATE_LIMITED_RPM'],
  [429, 'PerDay', 'QUOTA_EXHAUSTED_RPD'],
  [400, 'thinkingLevel', 'UNSUPPORTED_THINKING_LEVEL'],
  [404, '', 'MODEL_UNAVAILABLE'],
  [0, 'aborted', 'ABORTED'],
  [0, 'SAFETY', 'SAFETY_BLOCKED'],
  [0, 'MAX_TOKENS', 'MAX_TOKENS_TRUNCATED'],
] as const)('classifies %i %s', (status, message, expected) =>
  expect(classify({ status, message })).toBe(expected)
)
const stream = (text: string) => [{ candidates: [{ content: { parts: [{ text }] } }] }]
function run() {
  return generate('lesson', lesson, 'topic', new AbortController(), vi.fn())
}
it('enforces locks and downgrades on zero free quota', async () => {
  storeKey('testing', false)
  set({ tier: 'free' })
  pref({ symbol: 'Ne' })
  await expect(run()).rejects.toMatchObject({ code: 'LOCKED' })
  set({ tier: 'paid_declared' })
  mock.stream.mockRejectedValueOnce({ status: 429, message: 'free_tier limit: 0' })
  await expect(run()).rejects.toMatchObject({ code: 'PAID_TIER_REQUIRED' })
  expect(get().tier).toBe('free')
  expect(get().p.symbol).toBe('He')
  mock.single.mockResolvedValueOnce({})
  await probe(new AbortController(), vi.fn())
  expect(get().tier).toBe('paid_verified')
})
it('repairs once then recovers without unsafe output', async () => {
  storeKey('testing', false)
  set({ tier: 'free' })
  pref({ symbol: 'He' })
  mock.stream.mockReset().mockResolvedValue(stream('bad'))
  await expect(run()).rejects.toMatchObject({ code: 'INVALID_OUTPUT' })
  expect(mock.stream).toHaveBeenCalledTimes(2)
  mock.stream
    .mockResolvedValueOnce(stream('{}'))
    .mockResolvedValueOnce(stream(JSON.stringify(sample)))
  expect((await run()).data.title).toBe(sample.title)
})
it('redacts JSON and Markdown', () => {
  const key = 'AIza' + 'x'.repeat(35)
  expect(sanitize(JSON.stringify({ apiKey: key, authToken: 'abcd' }))).not.toMatch(/AIza|abcd/)
  expect(sanitize('note ' + key + ' Bearer token')).not.toMatch(/AIza|token/)
})
it('quiz mastery requires a confirmed mark and hints escalate', () => {
  const q = review.parse(quiz)
  if (q.type !== 'multiple_choice') throw Error()
  expect(score(q, 1)).toBe(true)
  expect(emptyResult.correct).toBeUndefined()
  expect(confirmGrade(emptyResult, false).correct).toBe(false)
  expect(nextHint({ ...emptyResult, misses: 2 })).toBe('prerequisites')
  expect(adaptiveLevel('medium', true, 2, 0)).toBe('low')
})
it('spaces independent cards', () => {
  const c = schedule(review.parse(quiz), 'a', {
    modelId: 'm',
    createdAt: 1,
    requestedThinkingMode: 'Deep',
    learningMode: 'Raw',
    latencyMs: 30,
    resolvedThinkingLevel: 'medium',
  })
  expect(grade(c, true, 0, 3, [1], 0).due).toBe(86400000)
  expect(grade(c, true, 1, 3, [1], 0).streak).toBe(0)
})
it('deduplicates discovery', () => {
  const item = { title: 'Idea?', subject: 'a', difficulty: 'a', depth: 'Quick' as const }
  expect(dedupe([item, item], [])).toHaveLength(1)
  expect(dedupe([item], ['idea'])).toHaveLength(0)
})
it('computes vacuum impact, phase velocity and slopes', () => {
  expect(fall(20, 10, 3)).toMatchObject({ elapsed: 2, position: 0, velocity: -20 })
  expect(wave(2, 1, 5, 0, 1.25)).toEqual({ waveSpeed: 10, y: 1 })
  expect(geometry(0, 0, 3, 4).distance).toBe(5)
  expect(geometry(2, 0, 2, 4)).toMatchObject({ slope: null, equation: 'x = 2' })
})
it('persists seven theme selections', () => {
  for (const theme of themes) {
    pref({ theme })
    expect(get().p.theme).toBe(theme)
  }
})

import { experiment, steps, visualLesson } from './data'
import { curveExperiment, value, formula, curveSchema } from '../lib/simulations/curves'
import { neighborhood, pathBetween } from '../lib/paths'
it('uses bounded templates and one experimental variable', () => {
  const c = curveExperiment.parse(experiment)
  expect(value(c.trial, c.x)).toBe(4)
  expect(formula(c.trial)).toContain('2 · (x)')
  expect(lesson.safeParse(visualLesson).success).toBe(true)
  for (const trial of [
    c.baseline,
    { ...c.trial, b: 1 },
    { ...c.trial, a: 10 },
    { ...c.trial, family: 'custom' },
    { ...c.trial, expression: '1*2' },
  ])
    expect(block.safeParse({ ...c, trial }).success).toBe(false)
  expect(curveSchema.safeParse({ ...c.trial, c: Infinity }).success).toBe(false)
  expect(block.safeParse({ ...steps, steps: steps.steps.slice(0, 1) }).success).toBe(false)
  expect(
    block.safeParse({
      type: 'diagram',
      text: 'Figure',
      nodes: ['a', 'b'],
      edges: [{ from: 0, to: 2, label: 'bad' }],
    }).success
  ).toBe(false)
})
it('applies all shifts and scales', () => {
  const params = { a: 2, b: 1, c: 3 }
  expect(value({ ...params, family: 'Quadratic' }, 3)).toBe(11)
  expect(value({ ...params, family: 'Sine' }, 1 + Math.PI / 2)).toBe(5)
  expect(value({ ...params, family: 'Exponential' }, 4)).toBe(19)
  expect(value({ ...params, family: 'Absolute value' }, -2)).toBe(9)
})
it('uses shortest paths and terminates at cycles', () => {
  const links = [
    { from: 'A', to: 'B' },
    { from: 'B', to: 'C' },
    { from: 'C', to: 'A' },
    { from: 'D', to: 'C' },
  ]
  expect(pathBetween('A', 'D', links)).toEqual(['A', 'C', 'D'])
  expect(pathBetween('A', 'E', links)).toEqual([])
  expect(neighborhood('D', links, 1).size).toBe(2)
})

import { structures, project } from '../lib/simulations/carbon'
describe('3D carbon geometry', () => {
  it('has a closed 60-vertex fullerene with three bonds per atom', () => {
    const cage = structures[0]
    expect(cage.points).toHaveLength(60)
    expect(cage.edges).toHaveLength(90)
    expect(cage.neighbours.every((n) => n.length === 3)).toBe(true)
  })
  it('keeps all covalent links reciprocal, unit length and within each layer', () => {
    for (const m of structures) {
      expect(Math.max(...m.neighbours.map((n) => n.length))).toBe(m.coordination)
      for (const [a, b] of m.edges) {
        expect(m.neighbours[a]).toContain(b)
        expect(m.neighbours[b]).toContain(a)
        expect(Math.hypot(...m.points[a].map((x, i) => x - m.points[b][i]))).toBeCloseTo(1)
        if (m.title === 'Graphite') expect(m.points[a][1]).toBe(m.points[b][1])
      }
    }
  })
  it('returns to the same projection after a full rotation', () => {
    const p = structures[0].points[4]
    const a = project(p, 0, 0.25, 3),
      b = project(p, Math.PI * 2, 0.25, 3)
    expect(a.x).toBeCloseTo(b.x)
    expect(a.y).toBeCloseTo(b.y)
    expect(a.depth).toBeCloseTo(b.depth)
  })
})

import { labDesign, compile, defaultsFor } from '../lib/simulations/studio'
import { expression } from '../lib/simulations/expression'
import { labModels } from '../lib/ai/models'
import { generatedLab, revisedLab } from './data'
describe('Generated labs', () => {
  it('serializes the Gemini schema and evaluates a dynamic design', () => {
    expect(z.toJSONSchema(labDesign).properties).toHaveProperty('layers')
    for (const fixture of [generatedLab, revisedLab]) {
      const spec = labDesign.parse(fixture),
        run = compile(spec)
      expect(run(defaultsFor(spec), 0).values[0]).toBeCloseTo(Math.PI)
      expect(run({ k: 16 }, 0).values[0]).toBeCloseTo(Math.PI / 2)
      expect(run({ k: 4 }, Math.PI / 2).shapes[2].points[0][0]).toBeCloseTo(-4)
    }
  })
  it('evaluates exponentiation, negation, nested arithmetic and functions', () => {
    expect(expression('-2^2+2^3^2+max(3, sqrt(4))+sin(pi/2)', new Set())({})).toBe(512)
  })
  it('rejects scripts, unknown names, broken and unbounded expressions', () => {
    for (const x of [
      'window.location',
      'alert(1)',
      '1/0',
      'eval(t)',
      'constructor.constructor',
      'sqrt(-1)',
      'missing',
      't+',
      '42+'.repeat(120) + 't',
    ]) {
      expect(
        labDesign.safeParse({ ...generatedLab, layers: [{ kind: 'point', x, y: 0 }] }).success
      ).toBe(false)
    }
  })
  it('rejects unused controls, oversized scenes and off-screen content', () => {
    expect(
      labDesign.safeParse({
        ...generatedLab,
        controls: [...generatedLab.controls, { ...generatedLab.controls[0], id: 'unused' }],
      }).success
    ).toBe(false)
    expect(
      labDesign.safeParse({ ...generatedLab, layers: Array(15).fill(generatedLab.layers[1]) })
        .success
    ).toBe(false)
    expect(
      labDesign.safeParse({ ...generatedLab, layers: [{ kind: 'point', x: 'pos', y: 55 }] }).success
    ).toBe(false)
  })
  it('uses available text models and respects access restrictions', () => {
    expect(
      labModels(
        { 'gemini-flash-latest': {}, 'gemini-4-neon': {}, 'gemini-3-flash-image': {} },
        'free'
      )
    ).toEqual(['gemini-flash-latest'])
  })
})

import { lessonPlan, tutorPlan } from '../lib/ai/presentation'
import { measured, readings } from './data'

describe('request-dependent lesson formats', () => {
  const current = block.parse(measured)
  const contract = (schema: z.ZodType) => JSON.stringify(z.toJSONSchema(schema, { reused: 'ref' }))
  it.each([
    'Explain why the sky looks blue',
    'Solve x + 5 = 12',
    'What is the periodic table?',
    'Explain SQL columns',
    'Draw conclusions from this evidence',
    'Explain a triangle without diagrams',
    'Pythagoras, no tables or diagrams',
    'What does row 2 of this table mean?',
  ])('keeps unnecessary formats out of %s', (request) => {
    const reply = tutorPlan(request, current)
    expect(contract(reply.schema)).not.toMatch(/"(figure|table|curve|diagram)"/)
    expect(reply.guide).not.toMatch(/points=|table/)
    expect(reply.schema.parse(readings)).not.toHaveProperty('table')
  })
  it('keeps short prompts small even for visual learners who ask for text only', () => {
    const short = contract(tutorPlan('Explain this', current).schema)
    const basic = contract(lessonPlan('History of writing', 'First Principles').lessonSchema)
    expect(short.length).toBeLessThan(500)
    expect(basic.length).toBeLessThan(contract(lesson).length / 2)
    expect(basic).not.toMatch(/"(figure|diagram|table|curve|breakdown)"/)
    const plain = lessonPlan('Triangles in plain text', 'Visual')
    expect(plain.lessonSchema.safeParse(sample).success).toBe(true)
    expect(contract(plain.lessonSchema)).not.toContain('"figure"')
  })
  it('supports a single illustrated exercise and combined formats without a planning request', () => {
    const direct = tutorPlan('Give me a geometry question with a diagram and a table', current)
    expect(direct.schema.parse({ ...measured, table: readings.table })).toEqual({
      ...measured,
      table: readings.table,
    })
    expect(direct.schema.safeParse(measured).success).toBe(false)
    const drawing = tutorPlan('Show visual', current, 'visualize')
    expect(contract(drawing.schema)).toContain('"figure"')
    expect(contract(drawing.schema)).not.toContain('"table"')
    const lesson = lessonPlan('Draw a right triangle', 'Visual')
    expect(lesson.lessonSchema.safeParse(sample).success).toBe(false)
    expect(lesson.lessonSchema.safeParse({ ...sample, blocks: [measured] }).success).toBe(true)
    expect(tutorPlan('Compare metals by mass and density', current).schema.parse(readings)).toEqual(
      readings
    )
  })
  it('rejects malformed, out of bounds and oversized visual data', () => {
    for (const figure of [
      '<svg onload="alert(1)"/>',
      { ...measured.figure, lines: [[0, 9, '', 'solid']] },
      { ...measured.figure, circles: [[0, -4]] },
      { ...measured.figure, angles: [[0, 1, 0, 'θ']] },
      {
        ...measured.figure,
        points: [
          [0, 0, 'A'],
          [Infinity, 2, 'B'],
        ],
      },
    ])
      expect(block.safeParse({ ...measured, figure }).success).toBe(false)
    for (const rows of [[['wrong', 'width']], Array(13).fill(readings.table.rows[0])])
      expect(block.safeParse({ ...readings, table: { ...readings.table, rows } }).success).toBe(
        false
      )
  })
})

import { neuronScore, dayNumber } from '../lib/neurons'
import { rabbitPaths } from '../lib/schemas'
describe('Passport neuron balance', () => {
  const time = (day: number, hour = 12) => new Date(2026, 2, day, hour).getTime()
  const step = (day: number) => ({
    id: String(day),
    time: time(day),
    seconds: 0,
    lessonId: 'test',
    action: 'advance' as const,
  })
  const complete = { ...step(1), action: 'complete' as const }
  it('protects the starting million before activity and ignores passive time', () => {
    expect(
      neuronScore([{ ...step(1), action: undefined, seconds: 300 }], [], time(90))
    ).toMatchObject({ balance: 1000000, streak: 0, entries: [] })
  })
  it('credits a single completion, practice day, and unassisted answers only', () => {
    const answer = { ...step(1), action: undefined, correct: true, independent: true }
    const events = [
      complete,
      complete,
      step(1),
      answer,
      { ...answer, corrected: true },
      { ...answer, independent: false },
      { ...answer, correct: false },
    ]
    expect(neuronScore(events, [], time(1))).toMatchObject({ balance: 1000450, streak: 1 })
    expect(neuronScore(Array(40).fill(answer), [], time(1)).balance).toBe(1000600)
  })
  it('does not deduct for today. Deductions begin after a full missed calendar day', () => {
    expect(neuronScore([complete], [], time(2, 23))).toMatchObject({ balance: 1000400, streak: 1 })
    const after = neuronScore([complete], [], time(3, 0))
    expect(after).toMatchObject({ balance: 1000350, streak: 0, best: 1 })
    expect(after.entries[0]).toMatchObject({ day: dayNumber(time(2)), change: -50 })
    expect(neuronScore([complete], [], time(90)).balance).toBe(1000250)
    expect(neuronScore([step(1)], [], time(90)).balance).toBe(1000000)
  })
  it('rebuilds a streak after breaks, sorts imported events and never double charges on reload', () => {
    const events = [step(5), step(2), step(1), step(2)]
    const s = neuronScore(events, [], time(5))
    expect(s).toMatchObject({ balance: 1000225, best: 2, streak: 1, activeDays: 3 })
    expect(neuronScore(events, [], time(5))).toEqual(s)
  })
  it('counts local dates across clock changes and caps streak bonuses', () => {
    const dates = Array.from({ length: 10 }, (_, i) => time(i + 1))
    const s = neuronScore([], dates, time(10))
    expect(s).toMatchObject({ best: 10, streak: 10 })
    expect(s.entries[0].change).toBe(250)
    expect(s.entries[9].change).toBe(100)
  })
  it('accepts only three distinct paths', () => {
    const path = { subject: 'Music', question: 'Why rhythm?', why: 'Regular motion' }
    expect(rabbitPaths.safeParse({ items: [path] }).success).toBe(false)
    expect(rabbitPaths.safeParse({ items: [path, path, path] }).success).toBe(false)
  })
})

import { excerptLimit, excerpts, makeSource, sourcePrompt } from '../lib/sources'
describe('Engine source budgets and availability', () => {
  it('separates engine outages from connectivity errors', () => {
    for (const e of [
      { status: 503 },
      { code: 503 },
      { message: 'HTTP 503' },
      { error: { status: 'UNAVAILABLE', code: 503 } },
    ])
      expect(classify(e)).toBe('ENGINE_OVERHEATED')
    expect(classify({ message: 'Failed to fetch' })).toBe('NETWORK_OFFLINE')
  })
  it('adds no extra instructions for a question without sources', () => {
    expect(sourcePrompt([])).toBe('')
    expect(sourcePrompt([], true)).toBe('')
  })
  it('selects requested pages and relevant passages and shares a fixed budget', () => {
    const file = makeSource(
      'paper.pdf',
      Array.from({ length: 70 }, (_, i) => ({
        location: 'Page ' + (i + 1),
        text: (i === 46 ? 'unique penguin result ' : 'other findings ') + 'a'.repeat(960),
      }))
    )
    const selected = excerpts([file, file, file], 'explain penguin on page 60')
    expect(selected.map((s) => s.id)).toEqual(['S1', 'S2', 'S3'])
    for (const source of selected) {
      expect(source.passages.some((p) => p.location === 'Page 60')).toBe(true)
      expect(source.passages.some((p) => p.text.includes('unique penguin result'))).toBe(true)
    }
    expect(
      selected.flatMap((s) => s.passages).reduce((n, p) => n + p.text.length, 0)
    ).toBeLessThanOrEqual(excerptLimit)
    expect(sourcePrompt(selected)).not.toContain('"Page 2"')
  })
  it('limits metadata on documents with many small pages and rejects scans', () => {
    expect(() => makeSource('scan.pdf', [{ location: 'Page 1', text: '   ' }])).toThrow(
      /No readable text/
    )
    const files = makeSource(
      'cards.pdf',
      Array.from({ length: 900 }, (_, i) => ({ location: 'Page ' + (i + 1), text: 'x' }))
    )
    expect(excerpts([files], '')[0].passages.length).toBeLessThanOrEqual(18)
  })
})

import {
  nextStage,
  question as oralQuestion,
  finish as lastRound,
  followUp as nextRound,
} from '../lib/cross'
describe('Adaptive cross-questioning', () => {
  it('adjusts by one step and keeps the five stages bounded', () => {
    expect(nextStage(0, 'revisit')).toBe(0)
    expect(nextStage(2, 'partial')).toBe(2)
    expect(nextStage(2, 'solid')).toBe(3)
    expect(nextStage(2, 'revisit')).toBe(1)
    expect(nextStage(4, 'solid')).toBe(4)
  })
  it('requires a real question and feedback, with a takeaway only on the last turn', () => {
    const next = { question: 'Why?', criteria: 'Explain the pattern.' }
    const feedback = { feedback: 'Clear explanation.', verdict: 'solid' }
    expect(oralQuestion.safeParse({ ...next, question: ' ' }).success).toBe(false)
    expect(nextRound.safeParse({ ...feedback, next }).success).toBe(true)
    expect(lastRound.safeParse({ ...feedback, next }).success).toBe(false)
    expect(lastRound.safeParse({ ...feedback, takeaway: 'Try an example.' }).success).toBe(true)
  })
})

import { savedDepth } from '../lib/depth'
it('maps legacy time preferences and gives an explicit depth priority', () => {
  expect([5, 10, 15, 30, 45, 60].map((minutes) => savedDepth({ minutes }))).toEqual([
    'Quick',
    'Standard',
    'In-depth',
    'In-depth',
    'Comprehensive',
    'Comprehensive',
  ])
  expect(savedDepth({ depth: 'Quick', minutes: 60 })).toBe('Quick')
  expect(savedDepth({})).toBeUndefined()
})

import { createDeck, parsePairs, localModel } from '../lib/deck'
import { findStudy } from '../lib/findStudy'
describe('Personal flashcards', () => {
  const id = '12345678-1234-4a78-8abc-123456789012'
  it('imports tab-separated and written notes and identifies invalid line numbers', () => {
    const parsed = parsePairs(
      'When?\t10:30\r\n\nCafé :: coffee\nΩ: ohm\ninvalid\n:blank\nTime — 20:00'
    )
    expect(parsed.cards).toEqual([
      { front: 'When?', back: '10:30' },
      { front: 'Café', back: 'coffee' },
      { front: 'Ω', back: 'ohm' },
      { front: 'Time', back: '20:00' },
    ])
    expect(parsed.invalid).toEqual([5, 6])
  })
  it('uses the existing backup and search format and keeps local provenance', () => {
    const deck = createDeck(
      id,
      'Cells',
      parsePairs('Ribosome: Protein assembly\nNucleus: DNA').cards,
      10
    )
    expect(deck.generationMeta.modelId).toBe(localModel)
    expect(findStudy(deck, 'dna')?.step).toBe(1)
    expect(findStudy({ ...deck, notes: 'check notes' }, 'check')?.group).toBe('Notes')
    expect(findStudy(deck, 'missing')).toBeNull()
    expect(
      archive.parse({
        version: 1,
        lessons: [deck],
        cards: [],
        queue: [],
        events: [],
        edges: [],
        batches: [],
        labs: [],
      }).lessons[0]
    ).toEqual(deck)
    expect(() => createDeck(id, 'Empty', [], 1)).toThrow()
  })
})

import { makeSlopeLesson } from '../lib/slopeLesson'
import { lessonChecks, nextCheck } from '../lib/understanding'
describe('understanding checks', () => {
  it('requires a separate application with usable criteria for new lessons only', () => {
    const plan = lessonPlan('History of writing', 'First Principles')
    expect(plan.lessonSchema.safeParse(sample).success).toBe(true)
    expect(plan.guidedSchema.safeParse(sample).success).toBe(false)
    const application = {
      text: 'What happens in a new situation?',
      answer: 'Explain why.',
      hints: ['Check the premise.'],
      rubric: ['Evidence', 'Reasoning'],
    }
    expect(plan.guidedSchema.safeParse({ ...sample, application }).success).toBe(true)
    expect(
      plan.guidedSchema.safeParse({ ...sample, application: { ...application, rubric: ['Good'] } })
        .success
    ).toBe(false)
    expect(JSON.stringify(z.toJSONSchema(plan.guidedSchema, { reused: 'ref' }))).not.toMatch(
      /"(table|figure|curve|diagram)"/
    )
  })
  it('uses the visible version and prioritizes missed questions over open and supported ones', () => {
    const lesson = makeSlopeLesson(crypto.randomUUID(), 123)
    expect(lessonChecks(lesson).map((c) => c.index)).toEqual([0, 3, 4])
    lesson.results = {
      '0': { correct: true, hints: 0, misses: 0 },
      '3': { correct: true, hints: 1, misses: 1 },
      '4': { correct: false, hints: 0, misses: 1 },
    }
    expect(nextCheck(lesson)?.index).toBe(4)
    lesson.adaptations = [
      { index: 4, block: lesson.blocks[4], meta: { ...lesson.generationMeta, createdAt: 321 } },
    ]
    expect(nextCheck(lesson)?.status).toBe('Unanswered')
    lesson.results['adapt4-321'] = { correct: true, hints: 0, misses: 0 }
    expect(nextCheck(lesson)?.index).toBe(3)
    expect(lessonChecks(lesson).map((c) => c.status)).toEqual([
      'Correct',
      'With help',
      'Self-checked',
    ])
  })
})

it('separates lesson attempts from later retrieval', () => {
  const pass = { correct: true, hints: 0, misses: 0 }
  expect(firstReview(pass, [3], 0)).toBe(3 * 86400000)
  expect(firstReview({ ...pass, correct: false }, [3], 0)).toBe(600000)
  expect(firstReview({ ...pass, misses: 1 }, [3], 0)).toBe(600000)
  expect(firstReview({ ...pass, hints: 1 }, [3], 0)).toBe(600000)
  expect(firstReview({ hints: 0, misses: 0 }, [3], 0)).toBeUndefined()
})
