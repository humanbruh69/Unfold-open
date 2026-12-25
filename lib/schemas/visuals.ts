import { z } from 'zod'

const cell = z.string().trim().min(1).max(180)
export const table = z
  .object({
    headers: z.array(cell).min(2).max(6),
    rows: z.array(z.array(cell).min(2).max(6)).min(1).max(12),
  })
  .refine(
    (t) => t.rows.every((row) => row.length === t.headers.length),
    'Match each row to the headers.'
  )

// Only numbers, short literal labels and point indices reach the SVG renderer.
const coord = z.number().min(-10000).max(10000)
const index = z.number().int().min(0).max(23)
const label = z.string().trim().max(14)
export const figure = z
  .object({
    alt: z.string().trim().min(1).max(320),
    points: z
      .array(z.tuple([coord, coord, label]))
      .min(1)
      .max(24),
    lines: z.array(z.tuple([index, index, label, z.enum(['solid', 'dash', 'arrow'])])).max(36),
    circles: z
      .array(z.tuple([index, coord.positive()]))
      .max(8)
      .optional(),
    angles: z
      .array(z.tuple([index, index, index, label]))
      .max(8)
      .optional(),
  })
  .refine(({ points, lines, circles = [], angles = [] }) => {
    const distinct = (a: number, b: number) =>
      points[a] && points[b] && (points[a][0] !== points[b][0] || points[a][1] !== points[b][1])
    return (
      lines.length + circles.length > 0 &&
      lines.every(([a, b]) => distinct(a, b)) &&
      circles.every(([a]) => !!points[a]) &&
      angles.every(([a, v, b]) => distinct(a, v) && distinct(v, b) && distinct(a, b))
    )
  }, 'Use valid zero-based indices and nonzero line and angle arms. Include lines or circles.')

export const visuals = { figure: figure.optional(), table: table.optional() }
export type Visuals = z.infer<z.ZodObject<typeof visuals>>
