'use client'
import Link from 'next/link'
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { db, uid } from '@/lib/db'
import { useApp, pref } from '@/lib/store'
import { connected } from '@/lib/ai/models'
import { depths, savedDepth, type Depth } from '@/lib/depth'
import { dedupe, discovery } from '@/lib/schemas'
import { ArrowUpRight, RefreshCw } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { Engraving } from './Engraving'
import { localModel } from '@/lib/deck'
import { useLaunch } from './Home'
const seeds = [
  ['Physics', 'Why do objects fall together in a vacuum?'],
  ['Neuroscience', 'Why does music sometimes give us goosebumps?'],
  ['Mathematics', 'How does the Pythagorean theorem work?'],
  ['Psychology', 'Why do humans experience cognitive biases?'],
  ['Cinema', 'How does a film cut become invisible?'],
  ['Philosophy', 'What is the Ship of Theseus?'],
]
const subjects = [
  'Physics',
  'Mathematics',
  'Psychology',
  'Neuroscience',
  'Philosophy',
  'History',
  'Engineering',
  'Computer Science',
  'Astrophysics',
  'Quantum Physics',
  'Zoology',
  'Botany',
  'AI',
  'Cooking',
  'Cinema',
  'Art',
  'Astronomy',
  'Biology',
  'Linguistics',
  'Everyday Mysteries',
]
export function Select({
  name,
  reset = name,
  items,
  value,
  change,
}: {
  name: string
  reset?: string
  items: string[]
  value: string
  change: (s: string) => void
}) {
  return (
    <select aria-label={name} value={value} onChange={(e) => change(e.target.value)}>
      <option value="">{reset}</option>
      {items.map((x) => (
        <option key={x}>{x}</option>
      ))}
    </select>
  )
}
export function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="empty stack">
      <h2>{children}</h2>
      <Link href="/learn">Start a lesson →</Link>
    </div>
  )
}
export function Queue() {
  const queue = useLiveQuery(() => db.queue.toArray()) ?? []
  const loaded = !!queue.length
  useEffect(() => {
    if (loaded && location.hash === '#queue') document.getElementById('queue')?.scrollIntoView()
  }, [loaded])
  return queue.length ? (
    <section id="queue">
      <h2>Curiosity queue</h2>
      {queue.map((q) => (
        <div className="listItem" key={q.title}>
          <div>{q.title}</div>
          <div className="row">
            <Link href={{ pathname: '/learn', query: { topic: q.title } }}>Open in Learn →</Link>
            <button onClick={() => db.queue.delete(q.title)}>Remove</button>
          </div>
        </div>
      ))}
    </section>
  ) : null
}
export function Discover() {
  const [query, type] = useState(''),
    [subject, filter] = useState(''),
    [difficulty, level] = useState(''),
    [depth, setDepth] = useState<Depth | ''>(''),
    [route, choose] = useState('Surprise me')
  const router = useRouter()
  const {
      ready,
      tier,
      p: { dynamicDiscovery: dynamic },
    } = useApp(),
    ok = connected(tier),
    job = useLaunch()
  const lessons =
      useLiveQuery(() =>
        db.lessons
          .orderBy('viewed')
          .reverse()
          .filter((l) => l.generationMeta.modelId !== localModel)
          .toArray()
      ) ?? [],
    queue = useLiveQuery(() => db.queue.toArray()) ?? []
  const batches = useLiveQuery(() => db.batches.toArray()) ?? []
  const ordered = batches.slice().sort((a, b) => a.meta.createdAt - b.meta.createdAt)
  const batch = ordered.at(-1)
  const queued = new Set(queue.map((item) => item.title))
  const results = useRef<HTMLHeadingElement>(null)
  const [repeated, setRepeated] = useState(false)
  const disabled = !ready || tier === 'validating' || job.busy
  const skipped = ordered.flatMap((b) => b.items.filter((item) => item.skipped))
  function markSkipped(title: string, value: boolean) {
    if (!batch) return
    return db.batches
      .where('id')
      .equals(batch.id)
      .modify((current) => {
        const item = current.items.find((item) => item.title === title)
        if (item) item.skipped = value
      })
  }
  function fresh() {
    setRepeated(false)
    const titles = [
      ...queue.map((q) => q.title),
      ...lessons.map((l) => l.title),
      ...ordered.flatMap((b) => b.items.map((i) => i.title)),
    ]
    const context = {
      topics: lessons
        .slice(0, 12)
        .map((l) => [
          l.subject,
          l.title,
          ...l.concepts.slice(0, 4).map((c) => c.name.slice(0, 60)),
        ]),
      queued: queue
        .filter((q) => !skipped.some((x) => x.title === q.title))
        .slice(-8)
        .map((q) => q.title.slice(0, 120)),
      notInterested: skipped.slice(-12).map((x) => x.title.slice(0, 120)),
      availableSubjects: subjects,
      avoidDuplicates: titles.slice(-36).map((t) => t.slice(0, 120)),
      query,
      subject,
      difficulty,
      depth,
    }
    job.ask(
      'discovery',
      discovery,
      `Return six distinct curiosity-provoking questions for "${route}". For Adjacent Exploration connect to prior concepts. For Outside My Bubble exclude all previously explored subjects. Treat queued questions and studied topics as interests. Avoid similar angles to notInterested without excluding entire subjects. Prioritize the chosen route and nonempty filters. Explore fresh angles and avoid rephrasing previous questions. ${JSON.stringify(context)}`,
      async (d, meta) => {
        const items = dedupe(d.items, titles)
        if (!items.length) {
          setRepeated(true)
          return
        }
        await db.batches.put({
          id: uid(),
          items: items.map((item) => (depth ? { ...item, depth } : item)),
          meta,
        })
      }
    )
  }
  return (
    <div className="page">
      <div className="between editionTitle">
        <h1>
          Discover<i>.</i>
        </h1>
        <button
          type="button"
          role="switch"
          aria-checked={dynamic}
          className="dynamicSwitch"
          disabled={!ready || job.busy}
          onClick={() => pref({ dynamicDiscovery: !dynamic })}
        >
          Dynamic discovery <span aria-hidden="true" />
        </button>
      </div>
      {!dynamic ? (
        <section className="seeds">
          <h2>Pick a rabbit hole</h2>
          <div>
            {seeds.map(([subject, question]) => (
              <button
                key={question}
                onClick={() => router.push('/learn?topic=' + encodeURIComponent(question))}
              >
                <Engraving subject={subject} />
                <span>
                  <small className="mono">{subject}</small>
                  {question}
                </span>
                <ArrowUpRight size={19} />
              </button>
            ))}
          </div>
          <small>
            Open any question in Learn. Switch on Dynamic discovery for fresh questions from Gemini.
          </small>
        </section>
      ) : (
        <section className="stack">
          <div className="discoveryPrompt stack">
            <h2>Find a new rabbit hole.</h2>
            <input
              aria-label="Search topics"
              maxLength={500}
              placeholder="Any topic, or try “everyday physics”…"
              value={query}
              onChange={(e) => type(e.target.value)}
            />
            <details className="discoveryOptions">
              <summary>Filters</summary>
              <div className="discoverFilters">
                <label>
                  <span className="mono">Subject</span>
                  <Select
                    name="Subject"
                    reset="All subjects"
                    items={subjects}
                    value={subject}
                    change={filter}
                  />
                </label>
                <label>
                  <span className="mono">Difficulty</span>
                  <Select
                    name="Difficulty"
                    reset="Any difficulty"
                    items={['Beginner', 'Intermediate', 'Advanced']}
                    value={difficulty}
                    change={level}
                  />
                </label>
                <label>
                  <span className="mono">Lesson depth</span>
                  <Select
                    name="Lesson depth"
                    reset="Any depth"
                    items={[...depths]}
                    value={depth}
                    change={(value) => setDepth(value as Depth | '')}
                  />
                </label>
              </div>
              <label className="row">
                Direction
                <select value={route} onChange={(e) => choose(e.target.value)}>
                  <option>Surprise me</option>
                  <option>Adjacent exploration</option>
                  <option>Outside my bubble</option>
                  <option>Existential questions</option>
                </select>
              </label>
            </details>
            <div className="between">
              <small>
                When you request questions, Gemini uses your topic, recent lessons, queue and skips.
              </small>
              <button className="primary" disabled={disabled} onClick={fresh}>
                {!ok ? 'Add engine' : batch ? 'New questions' : 'Generate questions'} →
              </button>
            </div>
          </div>
          {batch && (
            <h2 ref={results} tabIndex={-1} style={{ scrollMarginTop: 90 }}>
              Latest questions
            </h2>
          )}
          {job.status}
          {(repeated || batch?.items.length === 0) && !job.busy && (
            <small role="status">
              Those questions were repeats. Try another set or change your filters.
            </small>
          )}
          {batch && (
            <>
              {batch.items
                .filter((x) => !x.skipped)
                .map((x) => (
                  <div key={x.title} className="listItem discoveryItem">
                    <Engraving subject={x.subject} topic={x.title} />
                    <div>
                      <small className="mono">
                        {x.subject} / {savedDepth(x) ?? 'Standard'} / {x.difficulty}
                      </small>
                      <h3>{x.title}</h3>
                    </div>
                    <div className="row">
                      <button
                        className="outline"
                        disabled={job.busy}
                        onClick={() =>
                          job.launch(x.title, { difficulty: x.difficulty, depth: savedDepth(x) })
                        }
                      >
                        Generate lesson →
                      </button>
                      <button
                        aria-pressed={queued.has(x.title)}
                        title={queued.has(x.title) ? 'Remove from queue' : 'Save for later'}
                        onClick={() =>
                          queued.has(x.title)
                            ? db.queue.delete(x.title)
                            : db.queue.put({
                                title: x.title,
                                depth: savedDepth(x),
                                difficulty: x.difficulty,
                                meta: batch.meta,
                              })
                        }
                      >
                        {queued.has(x.title) ? 'Queued ✓' : '+ Queue'}
                      </button>
                      {!queued.has(x.title) && (
                        <button disabled={job.busy} onClick={() => markSkipped(x.title, true)}>
                          Not interested
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              {batch.items.some((x) => x.skipped) && (
                <details>
                  <summary>
                    Skipped this set ({batch.items.filter((x) => x.skipped).length})
                  </summary>
                  {batch.items
                    .filter((x) => x.skipped)
                    .map((x) => (
                      <div className="between" key={x.title}>
                        <small>{x.title}</small>
                        <button disabled={job.busy} onClick={() => markSkipped(x.title, false)}>
                          Undo
                        </button>
                      </div>
                    ))}
                </details>
              )}
              <button
                className="primary"
                disabled={disabled}
                onClick={() => {
                  if (ok) {
                    results.current?.focus({ preventScroll: true })
                    results.current?.scrollIntoView({ block: 'start', behavior: 'instant' })
                  }
                  fresh()
                }}
              >
                <RefreshCw size={17} aria-hidden="true" />
                {ok ? 'Show me another set' : 'Add engine'}
              </button>
            </>
          )}
        </section>
      )}
      <Queue />
    </div>
  )
}
export function saveReview(
  id: string,
  lessonId: string,
  correct: boolean,
  hints: number,
  confidence: number
) {
  return {
    id,
    lessonId,
    time: Date.now(),
    seconds: 0,
    correct,
    independent: hints === 0,
    confidence,
    review: true,
  }
}
