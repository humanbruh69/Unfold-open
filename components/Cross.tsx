'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowRight, Trash2 } from 'lucide-react'
import { db, uid } from '@/lib/db'
import { connected } from '@/lib/ai/models'
import { useApp } from '@/lib/store'
import {
  opening,
  question,
  followUp,
  finish,
  examine,
  nextStage,
  stages,
  rounds,
  type Assessment,
  type Session,
} from '@/lib/cross'
import { Sources, useSources } from './Sources'
import { Notation } from './Notation'
import { useJob } from './Job'
import { TitlePrint } from './Print'

const runLink = (id: string) => '/cross?run=' + id
const labels = { solid: 'Solid', partial: 'Almost there', revisit: 'Take another look' }

export function Cross({ lesson, source, run }: { lesson?: string; source?: string; run?: string }) {
  const entry = useLiveQuery(
    async () => (lesson ? ((await db.lessons.get(lesson)) ?? null) : null),
    [lesson]
  )
  const exam = useLiveQuery(async () => (run ? ((await db.exams.get(run)) ?? null) : null), [run])
  if (run && exam) return <Round key={exam.id} session={exam} />
  if ((run && exam === undefined) || (lesson && entry === undefined))
    return <div className="page">Turning pages…</div>
  return (
    <div className="page">
      <TitlePrint kind="cross" />
      {(run || (lesson && !entry)) && (
        <p role="alert">That session or lesson isn’t saved in this browser.</p>
      )}
      <Setup
        source={source}
        initial={entry?.title.slice(0, 500) ?? ''}
        context={
          entry?.concepts
            .slice(0, 4)
            .map((c) => c.name + ' — ' + c.definition)
            .join('\n')
            .slice(0, 900) ?? ''
        }
      />
      <History />
    </div>
  )
}

function History() {
  const sessions = useLiveQuery(() => db.exams.orderBy('updated').reverse().toArray())
  const [deleting, confirm] = useState('')
  const [error, report] = useState('')
  if (!sessions?.length) return null
  return (
    <section className="stack">
      <h2>Previous sessions</h2>
      {error && <p role="alert">{error}</p>}
      {sessions.map((s) => (
        <article className="shelfRow" key={s.id}>
          <div className="between">
            <Link href={runLink(s.id)}>
              <small className="mono">
                {new Date(s.updated).toLocaleDateString()} ·{' '}
                {s.current
                  ? 'Resume ' + s.history.length + '/' + rounds + ' answered'
                  : 'Review answers'}
              </small>
              <h3>{s.topic} →</h3>
            </Link>
            <button aria-label={'Delete session ' + s.topic} onClick={() => confirm(s.id)}>
              <Trash2 size={17} />
            </button>
          </div>
          {deleting === s.id && (
            <div className="row">
              Erase answers and their neuron activity?
              <button className="outline" onClick={() => confirm('')}>
                Cancel
              </button>
              <button
                className="primary"
                onClick={async () => {
                  try {
                    await db.transaction('rw', db.events, db.exams, async () => {
                      await db.events.where('lessonId').equals(s.id).delete()
                      await db.exams.delete(s.id)
                    })
                    confirm('')
                  } catch {
                    report('Couldn’t delete this session.')
                  }
                }}
              >
                Delete session
              </button>
            </div>
          )}
        </article>
      ))}
    </section>
  )
}
function Setup({
  source,
  initial,
  context,
}: {
  source?: string
  initial: string
  context: string
}) {
  const router = useRouter()
  const job = useJob()
  const tier = useApp((s) => s.tier)
  const ok = connected(tier)
  const [topic, write] = useState(initial)
  const sources = useSources(topic, source)
  const [pending, setPending] = useState(false)
  const locked = job.busy || pending || tier === 'validating'
  return (
    <section className="stack">
      <form
        className="stack examForm"
        onSubmit={(e) => {
          e.preventDefault()
          if (locked || sources.reading || (ok && !topic.trim())) return
          const id = uid()
          void job.ask(
            'cross-question',
            question,
            opening(topic.trim(), context, sources.selected),
            async (current) => {
              await db.exams.add({
                id,
                topic: topic.trim(),
                updated: Date.now(),
                basis: current.criteria,
                current,
                history: [],
                stage: 0,
              })
              setPending(true)
              router.push(runLink(id))
            }
          )
        }}
      >
        <label htmlFor="claim">What do you think you understand?</label>
        <textarea
          id="claim"
          placeholder="Why does ice float? Make me explain it."
          maxLength={500}
          disabled={locked}
          value={topic}
          onChange={(e) => write(e.target.value)}
          required={ok}
        />
        {context && (
          <details>
            <summary>Included from your lesson</summary>
            <p>{context}</p>
          </details>
        )}
        <Sources state={sources} busy={locked} scope="cross" />
        <div className="between">
          <small>
            One opening request, then one per answer. Your answers go to Gemini. Sessions stay in
            this browser, outside your Library backup.
          </small>
          <button className="primary" disabled={locked || sources.reading || (ok && !topic.trim())}>
            {tier === 'validating' ? 'Starting…' : ok ? 'Start five rounds' : 'Add engine'}{' '}
            <ArrowRight size={18} />
          </button>
        </div>
      </form>
      {job.status}
    </section>
  )
}

function Round({ session: s }: { session: Session }) {
  const [answer, write] = useState('')
  const tier = useApp((state) => state.tier)
  const ok = connected(tier)
  const job = useJob()
  const last = s.history.at(-1)
  const number = s.history.length + 1
  const [conflict, alertUser] = useState(false)
  function submit() {
    const current = s.current
    if (!current || job.busy || !answer.trim()) return
    const prompt = examine(s, answer.trim())
    void job.ask<Assessment>(
      'cross-question',
      number === rounds ? finish : followUp,
      prompt,
      async (result) => {
        const { verdict, feedback } = result
        const turn = {
          answer: answer.trim(),
          stage: s.stage,
          question: current.question,
          verdict,
          feedback,
        }
        const updated = Date.now()
        const saved = await db.transaction('rw', db.exams, db.events, async () => {
          const live = await db.exams.get(s.id)
          if (live?.history.length !== s.history.length) return false
          await db.exams.put({
            ...s,
            updated,
            history: [...s.history, turn],
            stage: nextStage(s.stage, verdict),
            current: 'next' in result ? result.next : undefined,
            takeaway: 'takeaway' in result ? result.takeaway : undefined,
          })
          await db.events.put({
            id: 'cross:' + s.id + ':' + number,
            lessonId: s.id,
            time: updated,
            seconds: 0,
            correct: verdict === 'solid',
            independent: true,
          })
          return true
        })
        alertUser(!saved)
        write('')
        window.scrollTo({ top: 0, behavior: 'instant' })
      }
    )
  }
  return (
    <div className="page oral">
      <div className="between">
        <Link href="/cross">← All sessions</Link>
        <span className="mono">Cross-questioning / {s.current ? 'Autosaved' : 'Complete'}</span>
      </div>
      <h1>
        {s.topic}
        {!/[?!.]$/.test(s.topic) && <i>.</i>}
      </h1>
      <div className="roundRail" aria-label={s.history.length + ' answered out of ' + rounds}>
        {stages.map((_, i) => (
          <span key={i} data-state={i < number - 1 ? 'done' : i === number - 1 ? 'current' : ''}>
            0{i + 1}
          </span>
        ))}
      </div>
      <div className="stack" aria-live="polite">
        {conflict && (
          <p role="alert">Another tab already submitted that round. The latest question is here.</p>
        )}
        {last && (
          <div className="feedback">
            <b className="mono">
              Round {number - 1} / {labels[last.verdict]}
            </b>
            <p>
              <Notation text={last.feedback} />
            </p>
          </div>
        )}
        {s.current ? (
          <section className="stack">
            <span className="mono">
              Round {number} of {rounds} / {stages[s.stage]}
            </span>
            <h2>
              <Notation text={s.current.question} />
            </h2>
            <textarea
              aria-label="Your answer"
              maxLength={2000}
              value={answer}
              disabled={job.busy}
              onChange={(e) => write(e.target.value)}
              placeholder="In your own words…"
            />
            <div className="between">
              <small>Gemini can get it wrong. Check the reasoning.</small>
              <button
                className="primary"
                disabled={job.busy || tier === 'validating' || !answer.trim()}
                onClick={submit}
              >
                {tier === 'validating'
                  ? 'Starting…'
                  : !ok
                    ? 'Add engine'
                    : number === rounds
                      ? 'Finish round five'
                      : 'Submit answer'}{' '}
                <ArrowRight size={18} />
              </button>
            </div>
          </section>
        ) : (
          <section className="stack">
            <h2>
              Five rounds down<i>.</i>
            </h2>
            <b>
              {s.history.filter((t) => t.verdict === 'solid').length} of {rounds} solid answers
            </b>
            <p>
              <Notation text={s.takeaway ?? ''} />
            </p>
            <div className="row">
              <Link className="primary" href="/cross">
                New session →
              </Link>
              <Link href={{ pathname: '/learn', query: { topic: s.topic } }}>
                Study this topic →
              </Link>
            </div>
          </section>
        )}
      </div>
      {job.status}
      {!!last && (
        <details open={!s.current} className="answerLog">
          <summary>Review answers · {s.history.length}</summary>
          {s.history.map((turn, i) => (
            <article key={i} className="shelfRow stack">
              <b className="mono">
                {i + 1} / {stages[turn.stage]} / {labels[turn.verdict]}
              </b>
              <b>
                <Notation text={turn.question} />
              </b>
              <p>{turn.answer}</p>
              <p>
                <Notation text={turn.feedback} />
              </p>
            </article>
          ))}
        </details>
      )}
    </div>
  )
}
