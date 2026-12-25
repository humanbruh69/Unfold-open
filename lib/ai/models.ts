export const levels = ['minimal', 'low', 'medium', 'high', 'xhigh'] as const
export type Level = (typeof levels)[number]
export const thinking = {
  Reflex: ['minimal', 'Convey concise core intuition and sharp takeaways.'],
  Standard: ['low', 'Give structure, an analogy and one check question.'],
  Deep: ['medium', 'Trace mechanisms, equations and stepwise derivations.'],
  Overthink: [
    'high',
    'Stress-test assumptions with edge cases, counterexamples and failure modes.',
  ],
  Dialectic: ['high', 'Steelman opposing interpretations. Contrast thesis and antithesis.'],
  Research: [
    'xhigh',
    'Frame methodology, limits of evidence and open questions. Never invent citations.',
  ],
  Adaptive: [
    'medium',
    'Use performance history. Add prerequisite scaffolding when errors or repeated hints arise.',
  ],
} as const
export type Mode = keyof typeof thinking
export type Tier =
  'unconfigured' | 'validating' | 'free' | 'paid_verified' | 'paid_declared' | 'invalid'
export const paid = (t: Tier) => t === 'paid_verified' || t === 'paid_declared'
export const connected = (t: Tier) => t === 'free' || paid(t)
export function transition(
  action: 'clear' | 'validate' | 'ok' | 'declare' | 'verify' | 'deny' | 'reject'
): Tier {
  return (
    {
      clear: 'unconfigured',
      validate: 'validating',
      ok: 'free',
      declare: 'paid_declared',
      verify: 'paid_verified',
      deny: 'free',
      reject: 'invalid',
    } as const
  )[action]
}
const element = (
  atomic: number,
  symbol: string,
  name: string,
  modelId: string,
  tier: 'free' | 'paid',
  supportedThinkingLevels: readonly Level[],
  defaultThinkingLevel: Level,
  profile: string,
  description: string,
  pricing = 'Check AI Studio'
) => ({
  atomic,
  symbol,
  name,
  modelId,
  tier,
  supportedThinkingLevels,
  defaultThinkingLevel,
  description,
  profile,
  pricing,
  tasks: description.split(', '),
  classification: ['H', 'He', 'Ne', 'C'].includes(symbol)
    ? 'official_gemini_name'
    : 'unfold_ui_alias',
  contextCap: null as number | null,
  outputCap: null as number | null,
})
const standard = levels.slice(1, 4)
export const MODEL_REGISTRY = [
  element(
    1,
    'H',
    'Hydrogen',
    'gemini-4-hydrogen',
    'free',
    levels.slice(1),
    'high',
    'Fast',
    'Everyday reasoning, Socratic dialogue'
  ),
  element(
    2,
    'He',
    'Helium',
    'gemini-helium',
    'free',
    levels,
    'high',
    'Balanced',
    'Recommended, lessons, dialogue'
  ),
  element(
    3,
    'Li',
    'Lithium',
    'gemini-3.5-flash-lite',
    'free',
    levels.slice(0, 4),
    'minimal',
    'Rapid',
    'Flashcards, hints, Reflex'
  ),
  element(
    14,
    'Si',
    'Silicon',
    'gemini-3.8-flash',
    'free',
    standard,
    'medium',
    'General',
    'Everyday exploration, tutoring',
    'Intro rate ends Dec 31 2026 · check AI Studio'
  ),
  element(
    10,
    'Ne',
    'Neon',
    'gemini-4-neon',
    'paid',
    levels.slice(1),
    'high',
    'Deep',
    'Technical derivations, debate'
  ),
  element(
    6,
    'C',
    'Carbon',
    'gemini-4-carbon',
    'paid',
    standard,
    'medium',
    'Deliberate',
    'Proofs, critiques, research'
  ),
  element(
    54,
    'Xe',
    'Xenon',
    'gemini-3.1-pro-preview',
    'paid',
    standard,
    'high',
    'Deep',
    'Research, complex reasoning',
    '$2 / $12 per million through 200k, higher above'
  ),
  element(
    92,
    'U',
    'Uranium',
    '',
    'paid',
    standard,
    'medium',
    'Custom',
    'Choose another compatible Gemini ID'
  ),
]
export const model = (symbol: string) =>
  MODEL_REGISTRY.find((m) => m.symbol === symbol) ?? MODEL_REGISTRY[1]
export const byId = (id: string) => MODEL_REGISTRY.find((m) => m.modelId === id) ?? model('U')
export function resolveThinkingLevel(id: string, mode: Mode, adaptive: Level = 'medium') {
  const target = mode === 'Adaptive' ? adaptive : thinking[mode][0]
  const { supportedThinkingLevels: allowed } = byId(id)
  const distance = (l: Level) => Math.abs(levels.indexOf(l) - levels.indexOf(target))
  const level = allowed.reduce((a, b) => (distance(a) <= distance(b) ? a : b))
  return { level, target, clamped: level !== target }
}
export function routeModel(selected: string, task: string, mode: Mode, auto: boolean, tier: Tier) {
  if (!auto || !paid(tier)) return selected
  if (/hint|recall|discovery|surprise/i.test(task) || mode === 'Reflex') return 'He'
  return mode === 'Research'
    ? 'C'
    : mode === 'Overthink' || mode === 'Dialectic' || task === 'derivation'
      ? 'Ne'
      : selected
}

// Use text-capable models advertised by the connected key. Availability and
// remaining quota are separate. Never infer paid access from models.list.
export function labModels(models: Record<string, unknown>, tier: Tier) {
  return Object.keys(models).filter((id) => {
    if (
      !/^gemini-[a-zA-Z0-9._-]+$/.test(id) ||
      /image|tts|audio|robotics|live|embedding|computer-use|deprecated|argon/i.test(id)
    )
      return false
    const known = MODEL_REGISTRY.find((m) => m.modelId === id)
    return (
      paid(tier) ||
      (known
        ? known.tier === 'free'
        : /^gemini-(?:[0-9.]+-)?flash(?:-lite)?(?:-latest|-preview(?:-[0-9-]+)?|-[0-9]+)?$/.test(
            id
          ))
    )
  })
}
