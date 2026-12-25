'use client'
import Link from 'next/link'
import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { z } from 'zod'
import { db, backup, markdown, restore, schedule, uid } from '@/lib/db'
import { download, useApp, pref } from '@/lib/store'
import { connected } from '@/lib/ai/models'
import { dedupe, discovery, review, type Meta, type Card, type Study } from '@/lib/schemas'
import { ArrowUpRight } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { Engraving } from './Engraving'
import { useLaunch } from './Home'
import { Notation } from './Notation'
import { Tag, useJob } from './Job'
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
function Queue() {
  const queue = useLiveQuery(() => db.queue.toArray()) ?? []
  return queue.length ? (
    <section>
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
    [duration, time] = useState(''),
    [route, choose] = useState('Surprise me')
  const router = useRouter()
  const {
      ready,
      tier,
      p: { dynamicDiscovery: dynamic },
    } = useApp(),
    ok = connected(tier),
    job = useLaunch()
  const lessons = useLiveQuery(() => db.lessons.orderBy('viewed').reverse().toArray()) ?? [],
    queue = useLiveQuery(() => db.queue.toArray()) ?? []
  const batches = useLiveQuery(() => db.batches.toArray()) ?? []
  const batch = batches.slice().sort((a, b) => b.meta.createdAt - a.meta.createdAt)[0]
  function fresh() {
    const titles = [
      ...queue.map((q) => q.title),
      ...lessons.map((l) => l.title),
      ...batches.flatMap((b) => b.items.map((i) => i.title)),
    ]
    const context = {
      topics: lessons
        .slice(0, 12)
        .map((l) => [
          l.subject,
          l.title,
          ...l.concepts.slice(0, 4).map((c) => c.name.slice(0, 60)),
        ]),
      availableSubjects: subjects,
      avoidDuplicates: titles.slice(-36).map((t) => t.slice(0, 120)),
      query,
      subject,
      difficulty,
      duration,
    }
    job.ask(
      'discovery',
      discovery,
      `Return six distinct curiosity-provoking questions for "${route}". For Adjacent Exploration connect to prior concepts. For Outside My Bubble exclude all previously explored subjects. Honor nonempty filters. ${JSON.stringify(context)}`,
      async (d, meta) => {
        await db.batches.put({ id: uid(), items: dedupe(d.items, titles), meta })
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
                  <span className="mono">Duration</span>
                  <Select
                    name="Duration"
                    reset="Any duration"
                    items={['5 min', '10 min', '15 min', '30 min', '45 min', '60 min']}
                    value={duration}
                    change={time}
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
                Gemini uses your topic and recent study history only when you request questions.
              </small>
              <button
                className="primary"
                disabled={!ready || tier === 'validating' || job.busy}
                onClick={fresh}
              >
                {!ok ? 'Add engine' : batch ? 'New questions' : 'Generate questions'} →
              </button>
            </div>
          </div>
          {job.status}
          {batch && (
            <>
              <h2>Latest questions</h2>
              {!batch.items.length && (
                <small>All suggestions were duplicates. Try a different filter.</small>
              )}
              {batch.items.map((x) => (
                <div key={x.title} className="listItem discoveryItem">
                  <Engraving subject={x.subject} />
                  <div>
                    <small className="mono">
                      {x.subject} / {x.minutes} min / {x.difficulty}
                    </small>
                    <h3>{x.title}</h3>
                  </div>
                  <div className="row">
                    <button
                      className="outline"
                      disabled={job.busy}
                      onClick={() => job.launch(x.title, x)}
                    >
                      Generate lesson →
                    </button>
                    <button
                      onClick={() =>
                        db.queue.put({
                          title: x.title,
                          minutes: x.minutes,
                          difficulty: x.difficulty,
                          meta: batch.meta,
                        })
                      }
                    >
                      {queue.some((q) => q.title === x.title) ? 'Queued ✓' : '+ Queue'}
                    </button>
                  </div>
                </div>
              ))}
            </>
          )}
        </section>
      )}
      <Queue />
    </div>
  )
}
function MoreCards({ s }: { s: Study }) {
  const [source, choose] = useState('Lesson'),
    [preview, show] = useState<{ items: Card[]; meta: Meta }>(),
    job = useJob()
  const sources: Record<string, string> = {
    Lesson: JSON.stringify(s.blocks),
    ...(s.notes ? { Notes: s.notes } : {}),
    ...Object.fromEntries(s.highlights.map((h, i) => ['Highlight ' + (i + 1), h])),
  }
  return (
    <div className="stack">
      <div className="row">
        <select aria-label="Card source" value={source} onChange={(e) => choose(e.target.value)}>
          {Object.keys(sources).map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <button
          className="outline"
          disabled={job.busy}
          onClick={() =>
            job.ask(
              'recall',
              z.object({ items: review.array().min(1).max(8) }),
              'Make 4 varied recall items including an application problem (short_answer) from: ' +
                sources[source],
              (data, meta) => show({ ...data, meta })
            )
          }
        >
          Generate more cards with Gemini
        </button>
      </div>
      {job.status}
      {preview && (
        <div className="stack">
          <Tag meta={preview.meta} />
          {preview.items.map((c, i) => (
            <details key={i}>
              <summary>
                <Notation text={c.text} />
              </summary>
              {'options' in c && <Notation text={c.options.join(' · ')} />}
              <p>
                <Notation text={c.answer} />
              </p>
            </details>
          ))}
          <div className="row">
            <button
              className="primary"
              onClick={async () => {
                await db.cards.bulkAdd(preview.items.map((c) => schedule(c, s.id, preview.meta)))
                show(undefined)
              }}
            >
              Save cards
            </button>
            <button onClick={() => show(undefined)}>Discard</button>
          </div>
        </div>
      )}
    </div>
  )
}
export function Library() {
  const [query, type] = useState(''),
    [sort, order] = useState('Recently viewed'),
    [collection, filter] = useState(''),
    [message, notify] = useState(''),
    [undo, recover] = useState<Awaited<ReturnType<typeof backup>>>()
  const lessons = useLiveQuery(() => db.lessons.orderBy('viewed').reverse().toArray()) ?? []
  const labs = useLiveQuery(() => db.labs.orderBy('updated').reverse().toArray()) ?? []
  const matchingLabs = collection
    ? []
    : labs.filter((l) =>
        (l.design.title + ' ' + l.prompt).toLowerCase().includes(query.toLowerCase())
      )
  const groups = Array.from(new Set(lessons.map((s) => s.collection).filter(Boolean)))
  const list = lessons.filter(
    (s) =>
      (!collection || s.collection === collection) &&
      [s.title, s.topic, s.notes, s.subject, ...s.saved, ...s.highlights]
        .join(' ')
        .toLowerCase()
        .includes(query.toLowerCase())
  )
  if (sort === 'Title') list.sort((a, b) => a.title.localeCompare(b.title))
  async function remove(s: Study) {
    if (!confirm('Delete this lesson, notes and its reviews?')) return
    const data = await backup()
    recover({
      ...data,
      lessons: [s],
      events: data.events.filter((x) => x.lessonId === s.id),
      cards: data.cards.filter((x) => x.lessonId === s.id),
      edges: [],
      queue: [],
      batches: [],
      labs: [],
    })
    await db.transaction('rw', db.cards, db.lessons, db.events, async () => {
      await db.cards.where('lessonId').equals(s.id).delete()
      await db.events.where('lessonId').equals(s.id).delete()
      await db.lessons.delete(s.id)
    })
  }
  return (
    <div className="page">
      <div className="between">
        <h1>
          Library<i>.</i>
        </h1>
        <div className="row">
          <Link href="/sources">Source Library →</Link>
          <Link href="/recall">Review cards →</Link>
        </div>
      </div>
      <div className="row">
        <input
          aria-label="Search library"
          placeholder="Search your library"
          value={query}
          onChange={(e) => type(e.target.value)}
        />
        <Select name="All collections" items={groups} value={collection} change={filter} />
        <select aria-label="Sort" value={sort} onChange={(e) => order(e.target.value)}>
          <option>Recently viewed</option>
          <option>Title</option>
        </select>
        <button className="outline" onClick={async () => download('library.json', await backup())}>
          Export JSON
        </button>
        <label className="outline import">
          Import JSON
          <input
            type="file"
            accept=".json"
            onChange={async (e) => {
              const file = e.target.files?.[0]
              if (!file) return
              e.target.value = ''
              try {
                if (confirm('Merge library? Matching IDs will be replaced.')) {
                  await restore(JSON.parse(await file.text()))
                  notify('Library imported.')
                }
              } catch {
                notify('Invalid or incompatible library. No data imported.')
              }
            }}
          />
        </label>
      </div>
      <small>
        JSON backups exclude saved source text and cross-questioning sessions. They include
        activity, lesson notes and any excerpts quoted in generated answers.
      </small>
      {message}
      {undo && (
        <button
          onClick={async () => {
            await restore(undo)
            recover(undefined)
          }}
        >
          Undo deletion
        </button>
      )}
      {matchingLabs.length > 0 && (
        <section>
          <h2>Saved labs</h2>
          {matchingLabs.map((l) => (
            <Link key={l.id} className="listItem" href={'/lab/' + l.id}>
              {l.design.title}
              <span className="mono">{l.design.dimension} · Open →</span>
            </Link>
          ))}
        </section>
      )}
      {!list.length && !matchingLabs.length && (
        <Empty>
          {lessons.length ? 'No matching lessons.' : 'An empty shelf. One good “why?” fixes that.'}
        </Empty>
      )}
      {list.map((s) => (
        <section className="libraryItem stack" key={s.id}>
          <div className="between">
            <div>
              <Tag meta={s.generationMeta} />
              <Link href={'/learn/' + s.id}>
                <h2>{s.title} →</h2>
              </Link>
            </div>
            <span className="mono">
              {s.subject} · {s.completed ? 'Complete' : s.position + 1 + ' / ' + s.blocks.length}
            </span>
          </div>
          <details>
            <summary>Notes, highlights & saved concepts</summary>
            <p>{s.notes || 'No notes yet.'}</p>
            {s.highlights.map((h, i) => (
              <blockquote key={i}>{h}</blockquote>
            ))}
            {s.saved.join(' · ')}
            {s.bookmarks.map((i) => (
              <Link
                key={i}
                className="listItem"
                href={'/learn/' + s.id}
                onClick={() => db.lessons.update(s.id, { position: i })}
              >
                Bookmark · {s.blocks[i]?.text}
              </Link>
            ))}
          </details>
          <div className="row">
            <input
              aria-label="Collection"
              placeholder="Collection"
              list="collections"
              defaultValue={s.collection}
              onBlur={(e) => db.lessons.update(s.id, { collection: e.target.value.trim() })}
            />
            <button onClick={() => download(s.id + '.md', markdown(s))}>Export Markdown</button>
            <button onClick={() => remove(s)}>Delete</button>
          </div>
          <MoreCards s={s} />
        </section>
      ))}
      <datalist id="collections">
        {groups.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </datalist>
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
