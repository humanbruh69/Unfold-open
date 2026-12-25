'use client'
import { sourcePrompt } from '@/lib/sources'
import { Sources, useSources } from './Sources'
import { useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowRight, ArrowUpRight, Shuffle, Asterisk, ChartSpline } from 'lucide-react'
import { z } from 'zod'
import { db, saveStudy, uid } from '@/lib/db'
import { get, useApp, openDrawer, set } from '@/lib/store'
import { connected } from '@/lib/ai/models'
import { lessonPlan } from '@/lib/ai/presentation'
import { generated, text, type Study } from '@/lib/schemas'
import { Engraving } from './Engraving'
import { Modes } from './Models'
import { useJob, Tag } from './Job'
export const seeds = [
  ['Physics', 'Why do objects fall together in a vacuum?'],
  ['Neuroscience', 'Why does music sometimes give us goosebumps?'],
  ['Mathematics', 'How does the Pythagorean theorem work?'],
  ['Psychology', 'Why do humans experience cognitive biases?'],
  ['Cinema', 'How does a film cut become invisible?'],
  ['Philosophy', 'What is the Ship of Theseus?'],
]
export function useLaunch() {
  const job = useJob(),
    router = useRouter()
  function launch(
    topic: string,
    options: {
      attachments?: ReturnType<typeof useSources>['selected']
      minutes?: number
      difficulty?: string
      source?: { id: string; title: string; why: string }
    } = {}
  ) {
    if (!topic.trim()) return
    const { learning } = get().p
    const minutes = options.minutes ?? get().p.minutes
    const level = options.difficulty
      ? ' Target difficulty ' + JSON.stringify(options.difficulty) + '.'
      : ''
    const source = options.source
    const connection = source
      ? ' Connect the new topic to the previous lesson using this context ' +
        JSON.stringify({ title: source.title.slice(0, 200), link: source.why }) +
        '.'
      : ''
    const plan = lessonPlan(topic, learning)
    return job.ask(
      'lesson',
      plan.lessonSchema,
      `Build a ${minutes}-minute interactive lesson on ${JSON.stringify(topic)}.${level}${connection} Use 5–18 varied blocks, increasing section starts from 0, concise titles and definitions. Include a multiple_choice with an explanation and a flashcard. ${plan.guide}` +
        sourcePrompt(options.attachments ?? []),
      async (data, generationMeta) => {
        const item = generated.parse({
          ...data,
          id: uid(),
          topic,
          version: 1,
          ...(options.attachments?.length && {
            sourceNames: options.attachments.map((x) => x.name),
          }),
          origin: source && { id: source.id, why: source.why },
          position: 0,
          viewed: Date.now(),
          notes: '',
          bookmarks: [],
          highlights: [],
          collection: '',
          saved: [],
          extras: [],
          results: {},
          completed: false,
          generationMeta,
        })
        await saveStudy(item)
        router.push('/learn/' + item.id)
      }
    )
  }
  return { ...job, launch }
}
export function Matches({ items, query }: { items: Study[]; query: string }) {
  return items
    .filter((l) =>
      [l.title, l.topic, l.subject].join(' ').toLowerCase().includes(query.trim().toLowerCase())
    )
    .slice(0, 6)
    .map((l) => (
      <Link className="listItem" key={l.id} href={'/learn/' + l.id}>
        <span>Reopen · {l.title}</span>
        <Tag meta={l.generationMeta} />
      </Link>
    ))
}
export function Composer({ initial = '', source }: { initial?: string; source?: string }) {
  const { tier, ready } = useApp()
  const ok = connected(tier)
  const [query, type] = useState(initial)
  const input = useRef<HTMLTextAreaElement>(null)
  const lessons = useLiveQuery(() => db.lessons.orderBy('viewed').reverse().toArray()) ?? []
  const saved = useLiveQuery(
    async () => (initial ? ((await db.queue.get(initial)) ?? null) : null),
    [initial]
  )
  const [customize, setCustomize] = useState(false)
  const queued = !customize && query === initial ? saved : null
  const sources = useSources(query, source)
  const job = useLaunch()
  const busy =
    job.busy ||
    !ready ||
    tier === 'validating' ||
    sources.reading ||
    (!!initial && saved === undefined)
  function submit() {
    if (busy) return
    if (!ok) openDrawer('key')
    else if (query.trim())
      job.launch(query, {
        attachments: sources.selected,
        minutes: queued?.minutes,
        difficulty: queued?.difficulty,
      })
  }
  return (
    <>
      <form
        className="panel stack learnComposer"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <label htmlFor="lessonTopic">What’s your rabbit hole?</label>
        <textarea
          id="lessonTopic"
          ref={input}
          value={query}
          onChange={(e) => type(e.target.value)}
          placeholder="What keeps you up at 2 AM? Ask a question or name a topic…"
          aria-label="Topic"
          required={ok}
          maxLength={1500}
          disabled={job.busy}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              submit()
            }
          }}
        />
        <Sources state={sources} scope="lesson" busy={job.busy} />
        {queued && (queued.difficulty || queued.minutes) && (
          <div className="row">
            <small>
              From your queue{queued.difficulty && ' · ' + queued.difficulty}
              {queued.minutes && ' · ' + queued.minutes + ' min'}
            </small>
            <button type="button" onClick={() => setCustomize(true)}>
              Use my settings
            </button>
          </div>
        )}
        {ok && <Modes showDuration={!queued?.minutes} />}
        <div className="between learnActions">
          <div className="row">
            {ok && (
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  job.ask(
                    'surprise',
                    z.object({ question: text }),
                    'Suggest one bold unexpected question outside these topics: ' +
                      JSON.stringify(lessons.slice(0, 40).map((l) => l.topic)),
                    (d) => type(d.question.slice(0, 1500))
                  )
                }
              >
                <Shuffle size={16} />
                Surprise me
              </button>
            )}
            {query.trim() && (
              <Link
                className="lessonToLab"
                href="/lab"
                onClick={() => set({ labDraft: query.trim() })}
              >
                Turn this question into a lab <ArrowUpRight size={15} />
              </Link>
            )}
            {!ok && <small>Draft a question now. Add an engine to generate your lesson.</small>}
          </div>
          <button className="primary" disabled={busy || (ok && !query.trim())}>
            {tier === 'validating' ? 'Starting…' : ok ? 'Generate lesson' : 'Add engine'}{' '}
            <ArrowRight size={18} />
          </button>
        </div>
        {query.trim() && <Matches items={lessons} query={query} />}
      </form>
      {job.status}
      {ok && query.trim() && (
        <span className="mono">
          {query.length} characters · New generation uses your Gemini quota
        </span>
      )}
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
      <section className="seeds">
        <h2 className="mono">
          <Asterisk size={23} strokeWidth={3} /> Pick a rabbit hole{' '}
          <Link className="quickLab" href="/lab/curves">
            <ChartSpline size={17} /> Curve lab <ArrowUpRight size={15} />
          </Link>
        </h2>
        <div>
          {seeds.map(([s, q]) => (
            <button
              key={s}
              disabled={busy}
              onClick={() => {
                type(q)
                if (sources.selected.length) input.current?.focus()
                else if (ok) job.launch(q)
                else openDrawer('key')
              }}
            >
              <Engraving subject={s} />
              <span>
                <small className="mono">{s}</small>
                {q}
              </span>
              <ArrowUpRight size={19} />
            </button>
          ))}
        </div>
      </section>
    </>
  )
}
