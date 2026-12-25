'use client'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, grade, uid } from '@/lib/db'
import { get } from '@/lib/store'
import { Exercise } from './Exercise'
import { saveReview } from './Collection'
import { Tag } from './Job'
export function Recall() {
  const cards = useLiveQuery(() => db.cards.orderBy('due').toArray()) ?? []
  const [now, tick] = useState(Date.now)
  useEffect(() => {
    const t = setInterval(() => tick(Date.now()), 10000)
    return () => clearInterval(t)
  }, [])
  const due = cards.filter((c) => c.due <= now),
    c = due[0]
  return (
    <div className="page">
      <div className="between">
        <h1>
          Recall<i>.</i>
        </h1>
        <Link href="/settings">Review intervals →</Link>
      </div>
      <span className="mono">
        {due.length} due / {cards.length} cards
      </span>
      {c ? (
        <div className="panel reading stack">
          <Tag meta={c.meta} />
          <Exercise
            key={c.id}
            q={c.card}
            review
            record={async (r, confidence) => {
              const updated = grade(c, !!r.correct, r.hints, confidence, get().p.intervals)
              await db.transaction('rw', db.cards, db.events, async () => {
                await db.cards.put(updated)
                await db.events.add(saveReview(uid(), c.lessonId, !!r.correct, r.hints, confidence))
              })
              tick(Date.now())
            }}
          />
          <Link href={'/learn/' + c.lessonId}>Revisit lesson →</Link>
        </div>
      ) : (
        <div className="empty">
          <h2>
            {cards.length
              ? 'Next review · ' + new Date(cards[0].due).toLocaleString()
              : 'Read it yesterday? Prove it today. Start with a lesson.'}
          </h2>
        </div>
      )}
      <Link href="/library">Generate more cards from lessons, notes or highlights →</Link>
      {cards.length > 0 && (
        <details>
          <summary>Review history</summary>
          {cards.map((x) => (
            <div className="listItem" key={x.id}>
              {x.card.text}
              <small>
                {x.correct} correct / {x.incorrect} incorrect / {x.hints} hints / {x.independent}{' '}
                independent · Last {x.last ? new Date(x.last).toLocaleString() : '—'} · Next{' '}
                {new Date(x.due).toLocaleString()}
              </small>
            </div>
          ))}
        </details>
      )}
    </div>
  )
}
