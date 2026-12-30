import type { Block, Study } from './schemas'

export function stepAt(lesson: Study, index: number) {
  const variant = lesson.adaptations?.findLast((x) => x.index === index)
  const key = variant ? 'adapt' + index + '-' + variant.meta.createdAt : String(index)
  return {
    key,
    variant,
    block: variant?.block ?? lesson.blocks[index],
    result: lesson.results[key],
  }
}

const labels: Partial<Record<Block['type'], string>> = {
  multiple_choice: 'Choose an answer',
  prediction: 'Predict',
  explanation: 'How it works',
  breakdown: 'Work through it',
  short_answer: 'Apply it',
  teach_back: 'Explain your reasoning',
  flashcard: 'Recall',
  experiment: 'Experiment',
  simulation: 'Experiment',
  counterexample: 'Test the rule',
  misconception: 'Check an assumption',
  question: 'Try it',
  curve: 'Predict',
}

export function purpose(block: Block, index: number) {
  if (index === 0 && block.type === 'multiple_choice') return 'Make a prediction'
  return labels[block.type] ?? block.type.replaceAll('_', ' ')
}

export function lessonChecks(lesson: Study) {
  return lesson.blocks.flatMap((_, index) => {
    const { key, block, result } = stepAt(lesson, index)
    if (!('answer' in block)) return []
    const status =
      result?.correct === false
        ? 'Needs review'
        : result?.correct === undefined
          ? result?.response !== undefined || result?.draft || result?.hints
            ? 'In progress'
            : 'Unanswered'
          : result.hints || result.misses
            ? 'With help'
            : result.feedback?.correct
              ? 'Engine-checked'
              : block.type === 'multiple_choice'
                ? 'Correct'
                : 'Self-checked'
    return [
      {
        index,
        key,
        block,
        result,
        status,
        revisit: !result?.correct || !!result.hints || !!result.misses,
      },
    ]
  })
}

export function nextCheck(lesson: Study) {
  const checks = lessonChecks(lesson)
  return (
    checks.find((c) => c.status === 'Needs review') ??
    checks.find((c) => c.result?.correct === undefined) ??
    checks.find((c) => c.revisit)
  )
}
