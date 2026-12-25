'use client'
import { Sources, useSources } from './Sources'
import Link from 'next/link'
import { useEffect, useState, useRef } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  ArrowRight,
  ArrowUpRight,
  Layers,
  SlidersHorizontal,
  KeyRound,
  CalendarDays,
} from 'lucide-react'
import { db } from '@/lib/db'
import { connected } from '@/lib/ai/models'
import { useApp, openDrawer, set } from '@/lib/store'
import { Engraving } from './Engraving'
import { Matches, useLaunch } from './Home'
import { FlaskConical } from 'lucide-react'
import { PassportStrip } from './Passport'
import { Modes } from './Models'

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

export function Dashboard({ initial = '', source }: { initial?: string; source?: string }) {
  const [now, tick] = useState<number>()
  useEffect(() => {
    tick(Date.now())
    const timer = setInterval(() => tick(Date.now()), 15000)
    return () => clearInterval(timer)
  }, [])
  const { p, tier, ready } = useApp(),
    ok = connected(tier)
  const [query, type] = useState(initial),
    input = useRef<HTMLInputElement>(null)
  const sources = useSources(query, source)
  const job = useLaunch()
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
  function suggest(text: string) {
    type(text)
    input.current?.focus({ preventScroll: true })
    input.current?.scrollIntoView({ block: 'center' })
  }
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
      <section>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!ok) openDrawer('key')
            else if (!sources.reading) job.launch(query, { attachments: sources.selected })
          }}
        >
          <div className="askPanel">
            {spiral}
            <div className="promptArea">
              <label htmlFor="question">What’s your rabbit hole?</label>
              <div className="askBox">
                <input
                  id="question"
                  aria-label="Topic"
                  ref={input}
                  maxLength={1500}
                  value={query}
                  required={ok}
                  placeholder="Why do we dream in first person?"
                  onChange={(e) => type(e.target.value)}
                />
                <button
                  disabled={
                    sources.reading ||
                    !ready ||
                    tier === 'validating' ||
                    job.busy ||
                    (ok && !query.trim())
                  }
                >
                  {ok ? 'Generate lesson' : tier === 'validating' ? 'Starting…' : 'Add engine'}
                  {ok ? <ArrowRight size={17} /> : <KeyRound size={16} />}
                </button>
              </div>
              <details className="deskModes">
                <summary>
                  <SlidersHorizontal size={15} /> {p.learning} <span>·</span> {p.minutes} min{' '}
                  <span>·</span> {p.thinking}
                </summary>
                <Modes />
              </details>
            </div>
          </div>
          <Sources state={sources} busy={job.busy} scope="lesson" />
          {query.trim() && <Matches query={query} items={lessons} />}
        </form>
        {job.status}
      </section>
      <div className="deskDares">
        <Link href="/sources">
          <span className="mono">01 / Source Library</span>
          <strong>
            Bring receipts. <ArrowUpRight size={17} />
          </strong>
        </Link>
        <Link href="/cross">
          <span className="mono">02 / Cross-questioning</span>
          <strong>
            Defend your take. <ArrowUpRight size={17} />
          </strong>
        </Link>
      </div>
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
      {queue.length > 0 && (
        <section>
          <div className="between sectionHead">
            <h2>Curiosity queue</h2>
            <Link href="/discover">
              Discover <ArrowRight size={16} />
            </Link>
          </div>
          {queue.map((q) => (
            <button
              className="listItem w-full text-left"
              key={q.title}
              onClick={() => suggest(q.title)}
            >
              {q.title}
              <ArrowUpRight size={18} />
            </button>
          ))}
        </section>
      )}
      <section>
        <div className="between sectionHead">
          <h2>My labs</h2>
          <Link href="/lab">
            Open Lab <ArrowRight size={16} />
          </Link>
        </div>
        <Link
          className="launchStudio"
          href="/lab"
          onClick={() => {
            if (query.trim()) set({ labDraft: query.trim() })
          }}
        >
          <FlaskConical />
          <span>
            {query.trim()
              ? 'Turn this question into a lab'
              : 'Create an interactive lab with Gemini'}
          </span>
          <ArrowUpRight />
        </Link>
        {labs.map((l) => (
          <Link className="listItem" key={l.id} href={'/lab/' + l.id}>
            {l.design.title}
            <span className="mono">{l.design.dimension} · Open →</span>
          </Link>
        ))}
      </section>
    </div>
  )
}
