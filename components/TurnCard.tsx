'use client'
import { useState } from 'react'
import { RotateCw, Check, ArrowRight } from 'lucide-react'
import type { Card } from '@/lib/schemas'
import { Notation } from './Notation'

export function TurnCard({
  card,
  marked,
  onRate,
}: {
  card: Extract<Card, { type: 'flashcard' }>
  marked?: boolean
  onRate: (correct: boolean) => Promise<void>
}) {
  const [shown, show] = useState(false),
    [busy, wait] = useState(false),
    [error, report] = useState(false)
  async function rate(value: boolean) {
    wait(true)
    report(false)
    try {
      await onRate(value)
    } catch {
      report(true)
    } finally {
      wait(false)
    }
  }
  return (
    <div className="turnCard">
      <div className="mono">Front</div>
      <h3>
        <Notation text={card.text} />
      </h3>
      {shown ? (
        <>
          <div className="mono">Back</div>
          <p>
            <Notation text={card.answer} />
          </p>
          {marked === undefined ? (
            <div className="row">
              <button className="outline" disabled={busy} onClick={() => rate(false)}>
                Practice again
              </button>
              <button className="primary" disabled={busy} onClick={() => rate(true)}>
                Got it <Check size={16} />
              </button>
            </div>
          ) : (
            <button onClick={() => show(false)}>
              <RotateCw size={16} /> Turn over
            </button>
          )}
        </>
      ) : (
        <button className="outline" onClick={() => show(true)}>
          Show answer <ArrowRight size={16} />
        </button>
      )}
      {marked !== undefined && (
        <small role="status">{marked ? 'Got it' : 'Needs practice'} · Review scheduled</small>
      )}
      {error && <small role="alert">Couldn’t save your review. Try again.</small>}
    </div>
  )
}
