'use client'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowRight, ArrowUpRight, Layers, CalendarDays, FlaskConical, Compass } from 'lucide-react'
import { db } from '@/lib/db'
import { Engraving } from './Engraving'
import { PassportStrip } from './Passport'

const spiral = (
  <svg
    className="spiral"
    viewBox="-165 -130 330 260"
    aria-hidden
    fill="none"
    stroke="currentColor"
    strokeWidth="1.35"
  >
    {Array.from({ length: 64 }, (_, i) => (
      <ellipse
        key={i}
        cx="50"
        cy="0"
        rx="102"
        ry="48"
        transform={`rotate(${i * 5.625}) rotate(${i * 2.8125} 50 0)`}
      />
    ))}
  </svg>
)

export function Dashboard() {
  const [now, tick] = useState<number>()
  useEffect(() => {
    tick(Date.now())
    const timer = setInterval(() => tick(Date.now()), 15000)
    return () => clearInterval(timer)
  }, [])
  const lessons = useLiveQuery(() => db.lessons.orderBy('viewed').reverse().toArray()) ?? []
  const due = useLiveQuery(
    () =>
      db.cards
        .where('due')
        .belowOrEqual(now ?? 0)
        .count(),
    [now]
  )
  const queue = useLiveQuery(() => db.queue.limit(3).toArray()) ?? []
  const labs = useLiveQuery(() => db.labs.orderBy('updated').reverse().limit(3).toArray()) ?? []
  const recent = lessons.filter((l) => !l.completed).slice(0, 3)
  const items = recent.length ? recent : lessons.slice(0, 3)
  return (
    <div className="page dashboard">
      <div className="between deskTitle">
        <h1>
          Workspace<i>.</i>
        </h1>
        {now && (
          <span className="mono">
            <CalendarDays size={16} />
            {new Date(now).toLocaleDateString('en-US', {
              weekday: 'short',
              month: 'long',
              day: 'numeric',
            })}
          </span>
        )}
      </div>
      <Link href="/learn" className="startLesson">
        <span>What are we learning today?</span>
        <div className="startMark" aria-hidden="true">
          {spiral}
          <ArrowRight className="startArrow" />
        </div>
      </Link>
      <PassportStrip />
      {Boolean(due) && (
        <Link href="/recall" className="dueStrip">
          <Layers size={19} />
          {due} {due === 1 ? 'card' : 'cards'} due for review <ArrowRight size={19} />
        </Link>
      )}
      {items.length > 0 && (
        <section>
          <div className="between sectionHead">
            <h2>{recent.length ? 'Continue learning' : 'Recent lessons'}</h2>
            <Link href="/library">
              View library <ArrowRight size={16} />
            </Link>
          </div>
          {items.map((l) => (
            <Link className="recentRow" key={l.id} href={'/learn/' + l.id}>
              <Engraving subject={l.subject} />
              <div>
                <small className="mono">{l.subject}</small>
                <h3>{l.title}</h3>
              </div>
              <div>
                <small>
                  {l.completed ? 'Completed' : `Step ${l.position + 1} of ${l.blocks.length}`}
                </small>
                <progress
                  aria-label="Lesson progress"
                  max={l.blocks.length}
                  value={l.completed ? l.blocks.length : l.position + 1}
                />
              </div>
              <ArrowUpRight size={19} />
            </Link>
          ))}
        </section>
      )}
      <div className="deskShelves">
        <section>
          <div className="between sectionHead">
            <h2>Curiosity queue</h2>
            {queue.length > 0 && (
              <Link href="/discover">
                Discover <ArrowRight size={16} />
              </Link>
            )}
          </div>
          {queue.length === 0 && (
            <Link className="launchStudio" href="/discover">
              <Compass />
              <span>Find a question in Discover</span>
              <ArrowUpRight />
            </Link>
          )}
          {queue.map((q) => (
            <Link
              className="listItem"
              key={q.title}
              href={{ pathname: '/learn', query: { topic: q.title } }}
            >
              <span>{q.title}</span>
              <ArrowUpRight size={18} />
            </Link>
          ))}
        </section>
        <section>
          <div className="between sectionHead">
            <h2>My labs</h2>
            {labs.length > 0 && (
              <Link href="/lab">
                Open Lab <ArrowRight size={16} />
              </Link>
            )}
          </div>
          {labs.length === 0 && (
            <Link className="launchStudio" href="/lab">
              <FlaskConical />
              <span>Create your first lab</span>
              <ArrowUpRight />
            </Link>
          )}
          {labs.map((l) => (
            <Link className="listItem" key={l.id} href={'/lab/' + l.id}>
              <span>{l.design.title}</span>
              <span className="mono">{l.design.dimension} →</span>
            </Link>
          ))}
        </section>
      </div>
    </div>
  )
}
