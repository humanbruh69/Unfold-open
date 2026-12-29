'use client'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowRight, ArrowUpRight, Layers, Compass, Plus } from 'lucide-react'
import { db } from '@/lib/db'
import { PassportStrip } from './Passport'
import { useApp } from '@/lib/store'
import { Engraving } from './Engraving'

const orbit = (
  <svg className="spiral" viewBox="-180 -130 360 260" aria-hidden fill="none" stroke="currentColor">
    {Array.from({ length: 52 }, (_, i) => (
      <ellipse
        key={i}
        rx={124 - i * 0.68}
        ry={42 + i * 0.56}
        transform={`rotate(${i * 2.42 - 40}) translate(${i * 0.67 - 16} 0)`}
      />
    ))}
    <circle r="146" strokeDasharray="2 5" />
    <circle r="165" strokeWidth=".6" />
    <path strokeDasharray="5 5" d="M-180 0H180M0-130V130" />
    <circle cx="146" r="7" fill="var(--paper)" strokeWidth="2" />
    <circle cx="-108" cy="98" r="6" fill="currentColor" />
    <circle cx="-146" r="4" fill="currentColor" />
  </svg>
)
function Plate({ cards = false }: { cards?: boolean }) {
  return (
    <svg className="deskPlate" viewBox="0 0 160 108" stroke="currentColor" fill="none" aria-hidden>
      {cards ? (
        <g transform="translate(80 54)">
          {Array.from({ length: 11 }, (_, i) => (
            <g key={i} transform={`translate(${(i - 5) * 4} ${6 - i}) rotate(${-22 + i * 3.4})`}>
              <rect
                x="-42"
                y="-29"
                width="84"
                height="58"
                fill={i === 9 ? 'var(--accent)' : 'var(--paper)'}
                strokeWidth="1.45"
              />
              {i === 10 && (
                <>
                  <circle r="15" fill="var(--accent)" />
                  <path d="M-8 0H8M0 -8V8M-36-22h9M27 22h9" strokeWidth="1.8" />
                </>
              )}
            </g>
          ))}
        </g>
      ) : (
        <>
          <path strokeDasharray="3 4" d="M0 54h160M80 0v108" />
          {Array.from({ length: 18 }, (_, i) => (
            <path key={i} d={`M-20 ${64 - i} q25 ${-104 + i * 6} 50 0 t50 0 t50 0 t50 0`} />
          ))}
          <path d="M-20 54q25-54 50 0t50 0t50 0t50 0" stroke="var(--accent)" strokeWidth="3" />
          <circle cx="80" cy="54" r="6.5" fill="var(--accent)" strokeWidth="1.5" />
        </>
      )}
    </svg>
  )
}
export function Dashboard() {
  const [now, tick] = useState<number>()
  const draft = useApp((s) => s.lessonDraft)
  useEffect(() => {
    tick(Date.now())
    const timer = setInterval(() => tick(Date.now()), 30000)
    return () => clearInterval(timer)
  }, [])
  const due = useLiveQuery(
    () =>
      db.cards
        .where('due')
        .belowOrEqual(now ?? 0)
        .count(),
    [now]
  )
  const queue = useLiveQuery(() => db.queue.toArray()) ?? []
  const labs = useLiveQuery(() => db.labs.orderBy('updated').reverse().limit(3).toArray()) ?? []
  return (
    <div className="page dashboard">
      <div className="between deskTitle">
        <h1>
          Workspace<i>.</i>
        </h1>
        {now && (
          <span className="mono">
            {new Date(now).toLocaleDateString('en-US', {
              weekday: 'short',
              month: 'short',
              day: 'numeric',
            })}
          </span>
        )}
      </div>
      <Link
        href="/learn"
        className="startLesson"
        aria-label={draft ? 'Open draft · ' + draft : 'What are we learning today?'}
      >
        <div className="deskLead">
          <small className="mono">{draft ? 'Draft in Learn' : 'New lesson'}</small>
          <span>{draft || 'What are we learning today?'}</span>
          <b>
            {draft ? 'Open draft' : 'Ask a question'}
            <ArrowRight size={18} />
          </b>
        </div>
        <div className="startMark" aria-hidden="true">
          {orbit}
          <span className="deskCore" />
        </div>
      </Link>
      <PassportStrip />
      {Boolean(due) && (
        <Link href="/recall" className="dueStrip">
          <Layers size={19} />
          {due} {due === 1 ? 'card' : 'cards'} due for review <ArrowRight size={19} />
        </Link>
      )}
      <div className="deskShelves">
        <section>
          <div className="between sectionHead">
            <h2>{queue.length ? 'Curiosity queue' : 'Practice'}</h2>
            {queue.length > 0 && (
              <Link href="/discover">
                Discover <ArrowRight size={16} />
              </Link>
            )}
          </div>
          {queue.length === 0 && (
            <Link className="deskFeature" href="/learn/cards">
              <Plate cards />
              <div>
                <strong>Make flashcards</strong>
                <small>From your notes, no key needed.</small>
              </div>
              <ArrowUpRight size={19} />
            </Link>
          )}
          {queue.slice(0, 3).map((q) => (
            <Link
              className="listItem"
              key={q.title}
              href={{ pathname: '/learn', query: { topic: q.title } }}
            >
              <Engraving subject="" topic={q.title} />
              <span>{q.title}</span>
              <ArrowUpRight size={18} />
            </Link>
          ))}
          {queue.length === 0 ? (
            <Link className="deskFoot" href="/discover">
              <Compass size={17} /> Find a question in Discover
            </Link>
          ) : (
            <Link className="deskFoot" href="/library#queue">
              View queue ({queue.length}) <ArrowRight size={16} />
            </Link>
          )}
        </section>
        <section>
          <div className="between sectionHead">
            <h2>{labs.length ? 'My labs' : 'Experiment'}</h2>
            <Link href={labs.length ? '/lab' : '/lab/tools'}>
              {labs.length ? 'Open Lab' : 'All previews'}
              <ArrowRight size={16} />
            </Link>
          </div>
          {labs.length === 0 && (
            <Link className="deskFeature" href="/lab/wave">
              <Plate />
              <div>
                <strong>Wave explorer</strong>
                <small>Change the frequency. Watch it move.</small>
              </div>
              <ArrowUpRight size={19} />
            </Link>
          )}
          {labs.map((l) => (
            <Link className="listItem" key={l.id} href={'/lab/' + l.id}>
              <span>{l.design.title}</span>
              <span className="mono">{l.design.dimension} →</span>
            </Link>
          ))}
          <Link href="/lab" className="deskFoot">
            <Plus size={17} /> {labs.length ? 'Create a lab' : 'Create your first lab'}
          </Link>
        </section>
      </div>
    </div>
  )
}
