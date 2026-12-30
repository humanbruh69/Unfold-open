'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { ArrowRight, ArrowUpRight } from 'lucide-react'
import { db, saveStudy, uid } from '@/lib/db'
import { makeSlopeLesson } from '@/lib/slopeLesson'

export function OpenStarter() {
  const router = useRouter()
  const [failed, fail] = useState(false)
  useEffect(() => {
    let active = true
    // Reopening from a second tab must not create another lesson or set of cards.
    db.transaction('rw', db.lessons, db.cards, db.queue, async () => {
      const saved = await db.lessons
        .filter((s) => s.generationMeta.modelId === 'unfold-starter')
        .first()
      if (saved) return saved.id
      const lesson = makeSlopeLesson(uid(), Date.now())
      await saveStudy(lesson)
      return lesson.id
    })
      .then((id) => {
        if (active) router.replace('/learn/' + id)
      })
      .catch(() => {
        if (active) fail(true)
      })
    return () => {
      active = false
    }
  }, [router])
  return (
    <div className="page">
      {failed ? (
        <>
          <p role="alert">Unable to save the lesson. Check browser storage and try again.</p>
          <Link href="/learn">Back to Learn</Link>
        </>
      ) : (
        <p role="status">Opening the slope lesson…</p>
      )}
    </div>
  )
}

function Landscape() {
  return (
    <svg
      viewBox="0 0 260 148"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      className="hillPlate"
      preserveAspectRatio="xMidYMid slice"
    >
      <circle cx="169" cy="62" r="44" fill="var(--accent)" stroke="none" />
      <path d="M0 124H260 M60 0V148 M181 0V148 M0 54H260" strokeDasharray="2 5" opacity=".65" />
      {Array.from({ length: 23 }, (_, i) => (
        <path
          key={i}
          fill="var(--paper)"
          strokeWidth="1.1"
          d={`M-8 ${74 + 3.9 * i} Q29 ${50 + 4 * i} 64 ${83 + 3.5 * i} T129 ${92 + 2.7 * i} L181 ${54 + 4.5 * i} C199 ${60 + 4.4 * i} 226 ${103 + 2 * i} 269 ${81 + 4.3 * i} V205H-8Z`}
        />
      ))}
      <path stroke="var(--paper)" strokeWidth="6" d="M42 124L181 54" />
      <path d="M42 124L181 54" strokeWidth="2.4" />
      <path d="M42 124H181V54" stroke="var(--paper)" strokeWidth="4" />
      <path d="M42 124H181V54" strokeWidth="1.4" strokeDasharray="4 3" />
      <path d="M181 54V25l21 6-21 6" strokeWidth="2" fill="currentColor" />
      <g fill="var(--accent)" strokeWidth="2">
        <circle cx="42" cy="124" r="5" />
        <circle cx="181" cy="54" r="5" />
      </g>
      <path d="M22 26h14m-7-7v14M232 124h14m-7-7v14" />
    </svg>
  )
}
export function StarterLink({ compact = false }: { compact?: boolean }) {
  return (
    <Link className={compact ? 'deskFeature compactStarter' : 'slopeLink'} href="/learn/slope">
      <Landscape />
      <span className="slopeLabel">
        {!compact && <span className="mono">Interactive lesson · No key needed</span>}
        <strong>How steep is a climb?</strong>
        {compact ? (
          <small>Try a lesson without a key.</small>
        ) : (
          <small>Pick a path, change the slope and find the same pattern in a draining tank.</small>
        )}
        {!compact && (
          <b>
            Try the lesson <ArrowRight size={16} />
          </b>
        )}
      </span>
      {compact && <ArrowUpRight size={19} />}
    </Link>
  )
}
