'use client'
import Link from 'next/link'
import { ArrowLeft, ArrowUpRight, Orbit } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/lib/db'
import { rabbitPaths, type Study } from '@/lib/schemas'
import { rules } from '@/lib/neurons'
import { useLaunch } from './Home'
import { Tag } from './Job'

export function ParentLesson({ id }: { id: string }) {
  const parent = useLiveQuery(() => db.lessons.get(id), [id])
  return (
    parent && (
      <Link className="row parentStudy" href={'/learn/' + id}>
        <ArrowLeft size={16} /> From {parent.title}
      </Link>
    )
  )
}

export function RabbitHole({ lesson: s }: { lesson: Study }) {
  const job = useLaunch()
  const children = useLiveQuery(
    () => db.lessons.filter((l) => l.origin?.id === s.id).toArray(),
    [s.id]
  )
  const completion = useLiveQuery(() => db.events.get('complete:' + s.id), [s.id])
  function explore() {
    void job.ask(
      'rabbit hole discovery',
      rabbitPaths,
      'Find three unexpected connections from this lesson to three different fields. Each question must stand alone as the topic of a new lesson. Give a specific, accurate one-sentence link in why. Avoid rephrasing the source. ' +
        JSON.stringify({
          title: s.title.slice(0, 200),
          subject: s.subject.slice(0, 80),
          concepts: s.concepts.slice(0, 6).map((c) => c.name.slice(0, 100)),
        }),
      async (paths, meta) => {
        await db.lessons.update(s.id, { rabbit: { paths, meta } })
      }
    )
  }
  return (
    <section id="rabbit" tabIndex={-1} className="rabbitPanel stack">
      {completion && <strong>Lesson complete · +{rules.finish} neurons</strong>}
      <div className="between">
        <span className="mono">
          <Orbit size={19} /> Rabbit Hole Mode
        </span>
        <Link className="row" href="/passport">
          View Passport <ArrowUpRight size={16} />
        </Link>
      </div>
      <h2>
        Where does this lead<i>?</i>
      </h2>
      {!s.rabbit ? (
        <>
          <p>
            Follow this lesson into three unexpected fields. Gemini will suggest three questions and
            save them here.
          </p>
          <button className="primary" disabled={job.busy} onClick={explore}>
            Find three connections <ArrowUpRight size={18} />
          </button>
        </>
      ) : (
        <>
          <Tag meta={s.rabbit.meta} />
          {s.rabbit.paths.items.map(({ subject, question, why }, i) => {
            const child = children?.find((l) => l.topic === question)
            const content = (
              <>
                <span className="mono">
                  0{i + 1} / {subject}
                </span>
                <strong>{question}</strong>
                <span>{why}</span>
                <b>
                  {child ? 'Reopen lesson' : 'Generate lesson'} <ArrowUpRight size={16} />
                </b>
              </>
            )
            return child ? (
              <Link key={question} className="rabbitPath" href={'/learn/' + child.id}>
                {content}
              </Link>
            ) : (
              <button
                className="rabbitPath"
                key={question}
                disabled={job.busy || !children}
                onClick={() => job.launch(question, { source: { id: s.id, title: s.title, why } })}
              >
                {content}
              </button>
            )
          })}
          <small>New lessons use Gemini. Reopening a saved lesson is free.</small>
        </>
      )}
      {job.status}
    </section>
  )
}
