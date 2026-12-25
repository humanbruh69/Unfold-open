import type { z } from 'zod'
import type { activity } from './schemas'

export const rules = {
  start: 1_000_000,
  daily: 100,
  streakStep: 25,
  maxBonus: 150,
  finish: 300,
  answer: 50,
  answerLimit: 10,
  missed: 50,
  maxLossDays: 3,
}

// Use an ordinal of local calendar dates. A 23-hour Sunday is still a full day.
export function dayNumber(time: number) {
  const d = new Date(time)
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000
}
export function dayLabel(
  day: number,
  options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }
) {
  return new Date(day * 86400000).toLocaleDateString('en-US', { ...options, timeZone: 'UTC' })
}

type Activity = z.infer<typeof activity>
type Entry = {
  day: number
  daily: number
  bonus: number
  lessons: number
  answers: number
  change: number
}

// Replay saved activity, never mutate a balance when a page is opened.
export function neuronScore(events: Activity[], labs: number[], now: number) {
  const today = dayNumber(now)
  const days = new Map<number, { lessons: number; answers: number }>()
  const finished = new Set<string>()
  function active(time: number) {
    const day = dayNumber(time)
    if (!Number.isFinite(day) || day > today) return
    const bucket = days.get(day) ?? { lessons: 0, answers: 0 }
    days.set(day, bucket)
    return bucket
  }
  labs.forEach(active)
  for (const e of events) {
    if (e.correct === undefined && !e.action) continue
    if (e.action === 'complete' && finished.has(e.lessonId)) continue
    const bucket = active(e.time)
    if (!bucket) continue
    if (e.action === 'complete') {
      finished.add(e.lessonId)
      bucket.lessons++
    }
    if (e.correct && e.independent && !e.corrected) bucket.answers++
  }
  let balance = rules.start,
    streak = 0,
    best = 0,
    previous: number | undefined
  const entries: Entry[] = []
  function gap(before: number) {
    if (previous === undefined || before <= previous + 1) return
    streak = 0
    const lossDays = Math.min(before - previous - 1, rules.maxLossDays)
    for (let n = 1; n <= lossDays; n++) {
      const change = -Math.min(rules.missed, balance - rules.start)
      if (!change) break
      balance += change
      entries.push({ day: previous + n, daily: 0, bonus: 0, lessons: 0, answers: 0, change })
    }
  }
  for (const day of [...days.keys()].sort((a, b) => a - b)) {
    gap(day)
    previous = day
    streak++
    best = Math.max(best, streak)
    const d = days.get(day)!
    const daily = rules.daily,
      bonus = Math.min((streak - 1) * rules.streakStep, rules.maxBonus)
    const lessons = d.lessons * rules.finish,
      answers = Math.min(d.answers, rules.answerLimit) * rules.answer
    const change = daily + bonus + lessons + answers
    entries.push({ day, daily, bonus, lessons, answers, change })
    balance += change
  }
  gap(today)
  return {
    balance,
    streak,
    best,
    today,
    activeDays: days.size,
    entries: entries.reverse(),
    activeToday: days.has(today),
  }
}
