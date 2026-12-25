import { type Study, type Card } from './schemas'
import { levels, type Level } from './ai/models'
export type Result = Study['results'][string]
export const emptyResult: Result = { misses: 0, hints: 0 }
export function score(q: Extract<Card, { type: 'multiple_choice' }>, choice: number) {
  return choice === q.correctIndex
}
export function nextHint(r: Result) {
  return r.misses >= 2 ? 'prerequisites' : r.hints ? 'scaffold' : 'clue'
}
export function confirmGrade(r: Result, mark: boolean) {
  return { ...r, correct: mark, misses: r.misses + Number(!mark) }
}
export function adaptiveLevel(
  level: Level,
  correct: boolean,
  streak: number,
  hints: number
): Level {
  const step = !correct || hints >= 2 ? 1 : streak >= 2 ? -1 : 0
  return levels[Math.min(4, Math.max(1, levels.indexOf(level) + step))]
}
