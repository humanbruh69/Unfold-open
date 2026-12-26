export const depths = ['Quick', 'Standard', 'In-depth', 'Comprehensive'] as const
export type Depth = (typeof depths)[number]

export const depthPlans: Record<Depth, { blocks: string; focus: string }> = {
  Quick: { blocks: '5–6', focus: 'Focus on the core idea and one example.' },
  Standard: {
    blocks: '7–10',
    focus: 'Explain the main ideas with a worked example and a practice question.',
  },
  'In-depth': {
    blocks: '11–14',
    focus: 'Explore why it works, compare examples and correct a common misconception.',
  },
  Comprehensive: {
    blocks: '15–18',
    focus:
      'Connect foundations, applications and edge cases, then combine them in a final challenge.',
  },
}

// Older preferences, queued questions and discovery batches stored minutes.
export function savedDepth(value: { depth?: unknown; minutes?: number }): Depth | undefined {
  return (
    depths.find((d) => d === value.depth) ??
    (value.minutes == null
      ? undefined
      : value.minutes <= 5
        ? 'Quick'
        : value.minutes <= 10
          ? 'Standard'
          : value.minutes <= 30
            ? 'In-depth'
            : 'Comprehensive')
  )
}
