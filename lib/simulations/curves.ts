import { z } from 'zod'

// Formulas are implemented here, never interpreted from model-provided strings.
export const families = ['Linear', 'Quadratic', 'Sine', 'Exponential', 'Absolute value'] as const
export const curveSchema = z
  .object({
    family: z.enum(families),
    a: z.number().min(-5).max(5),
    b: z.number().min(-4).max(4),
    c: z.number().min(-5).max(5),
  })
  .strict()
  .describe(
    'y = a · f(x − b) + c. f is identity, square, sine in radians, 2 to the power x, or absolute value.'
  )
export type Curve = z.infer<typeof curveSchema>
export function value({ family, a, b, c }: Curve, x: number) {
  const t = x - b
  const y =
    family === 'Linear'
      ? t
      : family === 'Quadratic'
        ? t * t
        : family === 'Sine'
          ? Math.sin(t)
          : family === 'Exponential'
            ? 2 ** t
            : Math.abs(t)
  return a * y + c
}
export function formula({ family, a, b, c }: Curve) {
  const t = b === 0 ? 'x' : `x ${b > 0 ? '−' : '+'} ${Math.abs(b)}`
  const group =
    family === 'Absolute value'
      ? '|' + t + '|'
      : family === 'Sine'
        ? 'sin(' + t + ')'
        : family === 'Exponential'
          ? '2^(' + t + ')'
          : '(' + t + ')' + (family === 'Quadratic' ? '²' : '')
  return `y = ${a} · ${group} ${c < 0 ? '−' : '+'} ${Math.abs(c)}`
}
export const curveExperiment = z
  .object({
    type: z.literal('curve'),
    text: z
      .string()
      .trim()
      .min(1)
      .max(600)
      .describe(
        'Prediction question about the explicit change from baseline to trial at the given x. Do not reveal the result.'
      ),
    baseline: curveSchema,
    trial: curveSchema,
    x: z.number().min(-5).max(5),
    explanation: z
      .string()
      .trim()
      .min(1)
      .max(2000)
      .describe('Explain the mechanism, assumptions and limits of the model.'),
  })
  .strict()
  .refine(
    (b) =>
      b.baseline.family === b.trial.family &&
      (['a', 'b', 'c'] as const).filter((k) => b.baseline[k] !== b.trial[k]).length === 1,
    { message: 'Keep the same family and change exactly one parameter.' }
  )
export const breakdown = z
  .object({
    type: z.literal('breakdown'),
    text: z.string().trim().min(1).max(600),
    steps: z
      .array(
        z.object({
          title: z.string().trim().min(1).max(60),
          detail: z.string().trim().min(1).max(1200),
        })
      )
      .min(2)
      .max(8),
  })
  .strict()
