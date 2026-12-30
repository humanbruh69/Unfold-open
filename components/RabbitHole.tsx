'use client'
import { Checkpoints } from './Checkpoints'
import { z } from 'zod'
import { lessonPlan } from '@/lib/ai/presentation'
import { get } from '@/lib/store'
import Link from 'next/link'
import { ArrowLeft, ArrowUpRight, Orbit, Layers, Shuffle, Scale } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, schedule } from '@/lib/db'
import { review, rabbitPaths, type Study } from '@/lib/schemas'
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

export function RabbitHole({ lesson: s, go }: { lesson: Study; go: (index: number) => void }) {
  const job = useLaunch()
  const children = useLiveQuery(
    () => db.lessons.filter((l) => l.origin?.id === s.id).toArray(),
    [s.id]
  )
  const completion = useLiveQuery(() => db.events.get('complete:' + s.id), [s.id])
  const start = s.blocks.length
  const count = Math.min(3, 100 - start)
  function continueLesson(direction: 'deeper' | 'challenge') {
    const goal =
      direction === 'deeper'
        ? 'Explain the underlying mechanism behind a key idea. Work through a more advanced example step by step.'
        : 'Test a central claim against the strongest credible objection or counterexample. For established facts, test a misconception or boundary condition. Explain what the evidence supports without inventing controversy.'
    if (count <= 0) {
      return job.launch(
        (direction === 'deeper' ? 'Go deeper into ' : 'Critically examine ') +
          s.title.slice(0, 200),
        {
          source: { id: s.id, title: s.title, why: goal },
        }
      )
    }
    const plan = lessonPlan(s.topic, get().p.learning)
    const context = {
      topic: s.topic.slice(0, 500),
      title: s.title.slice(0, 200),
      difficulty: s.difficulty,
      covered: s.sections.slice(-12).map((section) => section.title.slice(0, 100)),
      lastSteps: s.blocks.slice(-3).map((block) => block.text.slice(0, 350)),
    }
    void job.ask(
      'lesson',
      z.object({
        title: z.string().trim().min(1).max(150),
        blocks: plan.blockSchema.array().length(count),
      }),
      `Continue the completed lesson with one new section of exactly ${count} steps. Build on prior knowledge without repetition. ${goal} Finish with a short_answer about a new situation. Ask why and give a non-revealing hint, model answer and two specific rubric points. ${plan.guide} Context: ${JSON.stringify(context)}`,
      async (data, meta) => {
        await db.transaction('rw', db.lessons, db.cards, async () => {
          const current = await db.lessons.get(s.id)
          if (!current?.completed || current.blocks.length !== start) return
          await db.lessons.update(s.id, {
            blocks: [...current.blocks, ...data.blocks],
            sections: [...current.sections, { title: data.title, start }],
            position: start,
            extended: true,
            completed: false,
            viewed: Date.now(),
          })
          for (const [index, block] of data.blocks.entries()) {
            const card = review.safeParse(block)
            if (card.success)
              await db.cards.add(schedule(card.data, s.id, meta, String(start + index)))
          }
        })
        window.scrollTo({ top: 0, behavior: 'instant' })
      }
    )
  }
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
      <strong>
        {completion && !s.extended
          ? `Lesson complete · +${rules.finish} neurons`
          : 'Lesson complete'}
      </strong>
      <Checkpoints lesson={s} go={go} />
      <hr />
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
      <div className="rabbitDirections">
        <button disabled={job.busy} onClick={() => continueLesson('deeper')}>
          <Layers size={20} />
          <span>
            <strong>Go deeper</strong>See how it works, step by step.
          </span>
        </button>
        <button
          disabled={job.busy}
          onClick={() => {
            if (!s.rabbit) return explore()
            const paths = document.getElementById('connections')
            paths?.focus({ preventScroll: true })
            paths?.scrollIntoView({ block: 'start' })
          }}
        >
          <Shuffle size={20} />
          <span>
            <strong>Go sideways</strong>
            {s.rabbit ? 'Revisit three saved connections.' : 'Find three links to other fields.'}
          </span>
        </button>
        <button disabled={job.busy} onClick={() => continueLesson('challenge')}>
          <Scale size={20} />
          <span>
            <strong>Challenge this</strong>Test an assumption or find its limits.
          </span>
        </button>
      </div>
      <small>
        {count > 0
          ? `Go deeper and Challenge this add ${count} ${count === 1 ? 'step' : 'steps'} to this lesson.`
          : 'This lesson is full. Go deeper and Challenge this start a linked lesson.'}{' '}
        New content uses engine quota.
      </small>
      {job.status}
      {s.rabbit && (
        <>
          <h3 id="connections" tabIndex={-1}>
            Connections
          </h3>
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
    </section>
  )
}
