import { z } from 'zod'
import { block, explanation, question, lessonWith, text, type Block } from '../schemas'
import { figure, table } from '../schemas/visuals'
import { modes, skills } from './skills'

type Kind = Block['type']
const spatial =
  /\b(?:triangles?|trigonometry|pythagor\w*|geometry|geometric|polygons?|hypotenuse|quadrilaterals?|perpendicular|parallelograms?|inclined planes?|free[- ]body|force vectors?|ray optics|refraction|circle theorem\w*|unit circle|angle bisectors?)\b|[∠△]/i
const plainText =
  /\b(?:text[- ]only|plain text|only text|no (?:visuals|graphics|illustrations)|without visuals)\b/i
const noDrawing =
  /\b(?:no|omit|skip|without|avoid|do not (?:use|draw)|don't (?:use|draw)) (?:(?:tables?|columns?) (?:or|and) )?(?:any |a )?(?:diagrams?|drawings?|sketches?|svg|graphs?|visuals?|figures?)\b/i
const noTable =
  /\b(?:no|omit|skip|without|avoid|do not use|don't use) (?:(?:diagrams?|drawings?|figures?) (?:or|and) )?(?:any |a )?(?:tables?|tabular|columns?)\b/i
const diagram = /\b(?:draw(?:ing)?|sketch|diagrams?|illustrate|svg|visuali[sz]e)\b/i
const grid = /\b(?:tabular|tabler|tabulate|side[- ]by[- ]side|columns|tables?)\b/i
const notation =
  'Use Unicode for scientific notation (π, Δ, ×, m/s², H₂O). For complex math use $LaTeX$ inline.'
const drawingGuide =
  'Use figure only for spatial relationships. Put the problem in text. Use accurate Cartesian coordinates (y up), short Unicode labels or "". points=[x,y,label], lines=[from,to,label,style], circles=[center,radius], angles=[a,vertex,b,label] per entry. Point indices start at 0. Describe the figure in alt.'

// Decide locally before serializing the contract. Explicit exclusions override the teaching mode.
function intent(request: string) {
  const plain = plainText.test(request)
  const allowDrawing = !plain && !noDrawing.test(request)
  const allowTable = !plain && !noTable.test(request)
  const draw =
    allowDrawing &&
    diagram.test(
      request.replace(
        /\b(?:this|that|your|previous) (?:diagram|drawing|sketch)\b|\bdraw (?:a )?(?:conclusions?|inferences?|comparisons?|parallels?)\b|\b(?:what (?:is|are)|define|explain) (?:an? )?(?:svg|diagrams?)\b/gi,
        ''
      )
    )
  const tabulate =
    allowTable &&
    grid.test(
      request.replace(
        /\b(?:this|that|your|previous) table\b|\b(?:periodic|water|times|multiplication|database|sql) tables?\b|table (?:tennis|of contents|salt)|(?:sql|database|newspaper) columns|(?:what (?:is|are)|define|explain) (?:an? )?(?:tables?|columns?)\b/gi,
        ''
      )
    )
  return {
    allowDrawing,
    draw,
    tabulate,
    figure: allowDrawing && (draw || spatial.test(request)),
    table:
      allowTable &&
      (tabulate ||
        /\b(?:compare|contrast)\b.+\b(?:by|across|in terms of|on the basis of)\b/i.test(request)),
    plot:
      allowDrawing &&
      /\b(?:plot|graph|graphing|parabolas?|sine waves?|quadratic functions?)\b/i.test(request),
  }
}

function select(kinds: Kind[], use: ReturnType<typeof intent>, single = false) {
  const choices: z.ZodType<Block>[] = []
  for (const schema of block.options) {
    const type = schema.shape.type.value
    if (!kinds.includes(type)) continue
    if (type === 'explanation' || type === 'question') {
      const drawing = single && use.draw ? figure : figure.optional()
      const data = single && use.tabulate ? table : table.optional()
      const base = type === 'question' ? question : explanation
      if (use.figure && use.table)
        choices.push(
          type === 'question'
            ? question.extend({ figure: drawing, table: data })
            : explanation.extend({ figure: drawing, table: data })
        )
      else if (use.figure)
        choices.push(
          type === 'question'
            ? question.extend({ figure: drawing })
            : explanation.extend({ figure: drawing })
        )
      else if (use.table)
        choices.push(
          type === 'question'
            ? question.extend({ table: data })
            : explanation.extend({ table: data })
        )
      else choices.push(base)
    } else choices.push(schema)
  }
  const schema = choices.length === 1 ? choices[0] : z.union(choices)
  const guide = [
    notation,
    use.figure && drawingGuide,
    use.draw && 'Include the requested figure.',
    use.table &&
      (use.tabulate
        ? 'Include the requested table.'
        : 'Use a table only for comparable values across multiple attributes.'),
    kinds.includes('curve') &&
      'For a curve, predict the direction of change at fixed x before explaining. Change exactly one coefficient.',
  ]
    .filter(Boolean)
    .join(' ')
  return { schema, guide, objective: 'Answer the learner directly.' }
}

// Require one transfer task in the original request. Save it as a normal teach-back
// so the offline reader, Recall, backups and older lessons share one format.
const application = z.object({
  text: text.describe('New situation. Ask for a decision or prediction and why, with no solution.'),
  hints: z.array(text).min(1).max(2),
  answer: text.describe('A worked answer that connects the evidence to the conclusion.'),
  rubric: z.array(text).min(2).max(3).describe('Specific points to check in the reasoning.'),
})

export function lessonPlan(topic: string, learning: string, rest?: Block[]) {
  const use = intent(topic)
  const visual = learning === 'Visual' && use.allowDrawing
  // On adaptation, only carry over attachments that occur in the remaining steps.
  if (rest) {
    use.draw = use.tabulate = false
    use.figure = rest.some((b) => 'figure' in b && !!b.figure)
    use.table = rest.some((b) => 'table' in b && !!b.table)
  }
  const kinds: Kind[] = [
    'explanation',
    'multiple_choice',
    'flashcard',
    'prediction',
    'misconception',
    'short_answer',
    'summary',
  ]
  for (const kind of modes.find((m) => m.name === learning)?.sequence ?? []) {
    if (learning !== 'Visual' || visual) kinds.push(kind)
  }
  if (use.figure || /\b(?:questions?|problems?|practice)\b/i.test(topic)) kinds.push('question')
  if (use.plot) kinds.push('curve')
  if (/\b(?:timeline|chronology)\b/i.test(topic)) kinds.push('timeline')
  if (/\b(?:equations?|derive|derivation|formula)\b/i.test(topic)) kinds.push('equation')
  if (rest) kinds.push(...rest.map((b) => b.type))
  const { schema, guide } = select(kinds, use)
  const lessonSchema = lessonWith(schema).refine((l) => {
    const drawn = l.blocks.some((b) => 'figure' in b && b.figure)
    const tabulated = l.blocks.some((b) => 'table' in b && b.table)
    return (
      (!use.draw || drawn) &&
      (!use.tabulate || tabulated) &&
      (!visual || drawn || l.blocks.some((b) => ['diagram', 'curve', 'breakdown'].includes(b.type)))
    )
  }, 'Include the explicitly requested visual formats.')
  return {
    lessonSchema,
    guidedSchema: lessonSchema
      .safeExtend({ application })
      .refine((lesson) => lesson.blocks.length < 100, 'Leave room for one final application step.'),
    blockSchema: schema,
    guide: guide + (visual ? ' Include at least one visual.' : ''),
  }
}

export function tutorPlan(request: string, current: Block, skill?: keyof typeof skills) {
  const use = intent(request)
  if (skill === 'visualize') {
    if (spatial.test(current.text) || ('figure' in current && current.figure))
      use.draw = use.figure = true
    else return { ...select(['diagram'], use, true), objective: skills.visualize.objective }
  }
  if (skill && skill !== 'visualize' && !use.draw && !use.tabulate)
    return {
      ...select(skills[skill].kinds, { ...use, figure: false, table: false }, true),
      objective: skills[skill].objective,
    }
  const practice =
    /\b(?:quiz me|test me|(?:give me|pose|create|write|generate) (?:a |an )?(?:\w+ ){0,3}(?:problem|question)|ask me)\b/i.test(
      request
    )
  const kinds: Kind[] = [practice ? 'question' : 'explanation']
  if (!use.draw && !use.tabulate) {
    if (use.plot) kinds.push('curve')
    if (/\bflashcards?\b/i.test(request)) kinds.push('flashcard')
    if (/\b(?:mcq|multiple[- ]choice)\b/i.test(request)) kinds.push('multiple_choice')
    if (/\b(?:timeline|chronology)\b/i.test(request)) kinds.push('timeline')
  }
  return select(kinds, use, true)
}
