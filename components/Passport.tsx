'use client'
import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import Link from 'next/link'
import Image from 'next/image'
import { ArrowUpRight, BrainCircuit, Check, Orbit } from 'lucide-react'
import { db } from '@/lib/db'
import { graph } from '@/lib/graph'
import { dayLabel, neuronScore, rules } from '@/lib/neurons'
import { Engraving } from './Engraving'

const format = (n: number) => n.toLocaleString('en-US')
const delta = (n: number) => (n > 0 ? '+' : '') + format(n)

function useScore() {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    function sync() {
      clearTimeout(timer)
      const d = new Date()
      setNow(d.getTime())
      timer = setTimeout(sync, d.setHours(24, 0, 0, 50) - Date.now())
    }
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [])
  return useLiveQuery(async () => {
    const [events, labs] = await Promise.all([
      db.events.filter((e) => !!e.action || e.correct !== undefined).toArray(),
      db.labs.toArray(),
    ])
    return neuronScore(
      events,
      labs.map((l) => l.meta.createdAt),
      now
    )
  }, [now])
}

export function PassportStrip() {
  const score = useScore()
  return (
    <Link href="/passport" className="passportStrip">
      <BrainCircuit size={25} />
      <span>Passport</span>
      <strong>{score ? format(score.balance) : '…'} neurons</strong>
      <span className="mono weekStrip">
        <span>{score?.streak ?? 0}-day streak</span>
        {score && (
          <span className="weekDays" aria-label="Last seven days">
            {Array.from({ length: 7 }, (_, i) => {
              const day = score.today - 6 + i
              const active = score.entries.some((e) => e.day === day && e.daily > 0)
              const label = dayLabel(day) + (active ? ' · Studied' : ' · No activity')
              return (
                <span
                  key={day}
                  title={label}
                  aria-label={label}
                  data-active={active}
                  data-today={i === 6}
                >
                  {dayLabel(day, { weekday: 'narrow' })}
                </span>
              )
            })}
          </span>
        )}
      </span>
      <ArrowUpRight size={18} />
    </Link>
  )
}

function Cortex({ earned }: { earned: number }) {
  // A symbolic network on the left-facing illustration. Density grows with earned points.
  const count = 5 + Math.min(50, Math.floor(2 * Math.sqrt(earned / 50)))
  const points = Array.from({ length: count }, (_, i) => {
    const angle = i * 2.39996,
      r = Math.sqrt(i / 55)
    const y = 38 * r * Math.sin(angle)
    return { x: 52 + 26 * r * Math.cos(angle) - y * 0.29, y: 93 + y }
  })
  return (
    <div className="brainMap cortex">
      <Image
        unoptimized
        src="/brain.png"
        alt="Illustration of the prefrontal cortex with a symbolic neuron network"
        width={1536}
        height={1024}
      />
      <svg viewBox="0 0 300 200" aria-hidden="true">
        <path d="M52 93 18 49V22H91" stroke="var(--accent)" fill="none" strokeWidth="1.6" />
        <text x="18" y="16">
          PFC / 01
        </text>
        {points.map(({ x, y }, i) => {
          const next = points[Math.max(0, i - 5)]
          return (
            <g key={i}>
              <line
                x1={x}
                x2={next.x}
                y1={y}
                y2={next.y}
                stroke="var(--accent)"
                strokeWidth="1.7"
              />
              <circle cx={x} cy={y} r={i ? 3.2 : 6} fill="var(--accent)" stroke="var(--button)" />
            </g>
          )
        })}
      </svg>
    </div>
  )
}

function Balance() {
  const s = useScore()
  const [all, expand] = useState(false)
  if (!s) return <p>Opening Passport…</p>
  const week = Array.from({ length: 7 }, (_, i) => s.today - 6 + i)
  return (
    <>
      <section className="panel cortexCard">
        <div>
          <div className="mono">Prefrontal cortex / Neurons</div>
          <strong className="neuronTotal">{format(s.balance)}</strong>
          <div className="row">
            <b>{s.streak}-day streak</b> · Best {s.best} · {s.activeDays}{' '}
            {s.activeDays === 1 ? 'day' : 'days'} studied
          </div>
          <div className="neuronWeek" aria-label="Last seven days">
            {week.map((day) => {
              const entry = s.entries.find((e) => e.day === day)
              return (
                <div
                  key={day}
                  data-active={entry?.daily ? true : undefined}
                  data-today={day === s.today}
                  title={dayLabel(day)}
                >
                  <span className="mono">{dayLabel(day, { weekday: 'short' })}</span>
                  <strong>{entry ? delta(entry.change) : '—'}</strong>
                </div>
              )
            })}
          </div>
          <small>
            Neurons are fictional points. Your score grows with practice and doesn’t measure your
            brain.
          </small>
        </div>
        <Cortex earned={s.balance - rules.start} />
      </section>
      <details className="scoreRules">
        <summary>How neurons add up · Activity history</summary>
        <ul>
          <li>Start with {format(rules.start)} neurons. Your balance can’t go below that.</li>
          <li>
            +{rules.daily} once per local day when you advance with Continue, finish a lesson,
            attempt an exercise or review, or build or revise a lab.
          </li>
          <li>
            +{rules.streakStep} for each consecutive day after the first, up to +{rules.maxBonus}{' '}
            extra per day.
          </li>
          <li>
            +{rules.finish} the first time you finish each lesson. +{rules.answer} for each correct
            answer without hints or corrections, up to {rules.answerLimit} answers per day.
          </li>
          <li>
            A full missed day resets your streak and costs {rules.missed} neurons. Loss stops after{' '}
            {rules.maxLossDays} days per break. Today stays open until midnight.
          </li>
        </ul>
        <small>
          Based on activity saved in this browser. Deleting lessons or labs removes their
          contributions.
        </small>
        {!s.entries.length && <p>Your first study day will appear here.</p>}
        {s.entries.slice(0, all ? undefined : 7).map((e) => (
          <div key={e.day} className="listItem">
            <div>
              {dayLabel(e.day, { month: 'short', day: 'numeric', year: 'numeric' })}
              <div>
                <small>
                  {e.daily
                    ? [
                        'Study +' + e.daily,
                        e.bonus && 'Streak +' + e.bonus,
                        e.lessons && 'Lessons +' + e.lessons,
                        e.answers && 'Answers +' + e.answers,
                      ]
                        .filter(Boolean)
                        .join(' · ')
                    : 'Missed day'}
                </small>
              </div>
            </div>
            <b>{delta(e.change)}</b>
          </div>
        ))}
        {s.entries.length > 7 && (
          <button className="outline" onClick={() => expand(!all)}>
            {all ? 'Show less' : 'Show all days'}
          </button>
        )}
      </details>
    </>
  )
}

export default function Passport() {
  const data = useLiveQuery(async () => {
    const [lessons, cards, edges] = await Promise.all([
      db.lessons.orderBy('viewed').reverse().toArray(),
      db.cards.toArray(),
      db.edges.toArray(),
    ])
    return { lessons, cards, edges }
  })
  const { lessons, cards, edges } = data ?? { lessons: [], cards: [], edges: [] }
  const { links } = graph(lessons, cards, edges)
  const subjects = new Map<string, typeof lessons>()
  const concepts = new Map<
    string,
    { name: string; definition: string; lessonId: string; mastered: boolean }
  >()
  for (const l of lessons) {
    const key = l.subject.toLowerCase()
    const stamp = subjects.get(key) ?? []
    stamp.push(l)
    subjects.set(key, stamp)
    const reviews = cards.filter((c) => c.lessonId === l.id)
    const mastered = l.completed && reviews.length > 0 && reviews.every((c) => c.streak > 0)
    for (const c of l.concepts) {
      const name = c.name.toLowerCase()
      if (!concepts.has(name) || mastered) concepts.set(name, { ...c, lessonId: l.id, mastered })
    }
  }
  const known = [...concepts.values()].filter((c) => c.mastered)
  const branches = lessons.flatMap((l) => {
    const parent = lessons.find((x) => x.id === l.origin?.id)
    return l.origin && parent ? [{ parent, l, why: l.origin.why }] : []
  })
  return (
    <div className="page passport">
      <div className="between">
        <h1>
          Passport<i>.</i>
        </h1>
        <Link href="/atlas" className="row">
          <Orbit size={18} />
          Open Atlas
        </Link>
      </div>
      <Balance />
      {!!lessons.length && (
        <section className="passportStats">
          <a href="#subjects">
            <b>{subjects.size}</b> Subjects explored
          </a>
          <a href="#mastery">
            <b>
              {known.length} / {concepts.size}
            </b>{' '}
            Concepts mastered
          </a>
          <a href="#connections">
            <b>{links.length}</b> Connections
          </a>
        </section>
      )}
      {data && !lessons.length ? (
        <div className="empty stack">
          <h2>Your first stamp awaits.</h2>
          <p>
            Start a lesson to collect a subject stamp. Finish it to unlock three new paths in Rabbit
            Hole Mode.
          </p>
          <Link href="/learn">Start a lesson →</Link>
        </div>
      ) : (
        <>
          <section id="subjects" className="stack">
            <h2>Subject stamps</h2>
            <div className="stamps">
              {[...subjects].map(([name, items]) => (
                <details key={name}>
                  <summary>
                    <Engraving subject={name} />
                    <strong>{items[0].subject}</strong>
                    <small>
                      {items.filter((l) => l.completed).length} / {items.length} complete
                    </small>
                  </summary>
                  {items.map((l) => (
                    <Link key={l.id} className="listItem" href={'/learn/' + l.id}>
                      {l.title} <ArrowUpRight size={16} />
                    </Link>
                  ))}
                </details>
              ))}
            </div>
          </section>
          <section id="mastery" className="stack">
            <div className="between">
              <h2>Concept mastery</h2>
              <Link href="/recall">Review cards →</Link>
            </div>
            <p>
              Finish a lesson and pass each of its Recall cards without hints to mark its concepts
              mastered. This is a lesson-wide estimate. A missed card reopens practice.
            </p>
            <details>
              <summary>
                {known.length} mastered · {concepts.size - known.length} in practice
              </summary>
              {[...concepts.values()].map((c) => (
                <Link className="listItem" key={c.name} href={'/learn/' + c.lessonId}>
                  <span>
                    <b>{c.name}</b>
                    <br />
                    <small>{c.definition}</small>
                  </span>
                  {c.mastered ? (
                    <Check aria-label="Mastered" />
                  ) : (
                    <span className="mono">Practice</span>
                  )}
                </Link>
              ))}
            </details>
          </section>
          <section id="connections" className="stack">
            <h2>Connections</h2>
            {branches.length ? (
              branches.map(({ parent, l, why }) => (
                <div key={l.id} className="trail">
                  <span className="mono">Rabbit hole</span>
                  <div>
                    <Link href={'/learn/' + parent.id}>{parent.title}</Link> →{' '}
                    <Link href={'/learn/' + l.id}>{l.title}</Link>
                  </div>
                  <small>{why}</small>
                </div>
              ))
            ) : (
              <p>Finish a lesson and follow a Rabbit Hole suggestion to see your trail here.</p>
            )}
            <details>
              <summary>All Atlas connections ({links.length})</summary>
              {links.map((e, i) => (
                <div className="listItem" key={i}>
                  <div>
                    {e.from} → {e.to}
                    <br />
                    <small>{e.why}</small>
                  </div>
                </div>
              ))}
            </details>
          </section>
        </>
      )}
    </div>
  )
}
