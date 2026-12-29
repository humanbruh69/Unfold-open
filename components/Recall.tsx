'use client'
import { DeckLink } from './Deck'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, grade, uid } from '@/lib/db'
import { get } from '@/lib/store'
import { localModel } from '@/lib/deck'
import { TurnCard } from './TurnCard'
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
  async function rate(correct: boolean, hints: number, confidence: number) {
    await db.transaction('rw', db.cards, db.events, async () => {
      const current = await db.cards.get(c.id)
      if (!current || current.due > now) return
      await db.cards.put(grade(current, correct, hints, confidence, get().p.intervals))
      await db.events.add(saveReview(uid(), current.lessonId, correct, hints, confidence))
    })
    tick(Date.now())
  }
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
          {c.meta.modelId === localModel && c.card.type === 'flashcard' ? (
            <TurnCard key={c.id} card={c.card} onRate={(correct) => rate(correct, 0, 3)} />
          ) : (
            <Exercise
              key={c.id}
              q={c.card}
              review
              record={(r, confidence) => rate(!!r.correct, r.hints, confidence)}
            />
          )}
          <Link href={'/learn/' + c.lessonId}>Revisit lesson →</Link>
        </div>
      ) : (
        <div className="empty">
          <h2>
            {cards.length
              ? 'Next review · ' + new Date(cards[0].due).toLocaleString()
              : 'Your first review starts with a card.'}
          </h2>
        </div>
      )}
      <DeckLink />
      {cards.length > 0 && <Link href="/library">Make more cards from saved lessons →</Link>}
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
