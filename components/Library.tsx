'use client'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Archive, ArrowRight, ArrowUpRight, Search, SlidersHorizontal } from 'lucide-react'
import { z } from 'zod'
import { db, backup, markdown, restore, schedule } from '@/lib/db'
import { documentIndex } from '@/lib/documents'
import { download } from '@/lib/store'
import { review, type Meta, type Card, type Study } from '@/lib/schemas'
import { Notation } from './Notation'
import { Tag, useJob } from './Job'
import { Engraving } from './Engraving'
import { Plate } from './Print'
import { Drawer } from './Shell'
import { Select, Queue } from './Collection'
import { SourceLibrary } from './SourceLibrary'

function Backups() {
  const [open, show] = useState(false)
  const [message, notify] = useState('')
  return (
    <>
      <button
        className="outline"
        onClick={() => {
          notify('')
          show(true)
        }}
      >
        <Archive size={16} />
        Backups
      </button>
      {open && (
        <Drawer title="Library backups" close={() => show(false)}>
          <div className="stack">
            <p>
              Export lessons, labs, notes, reviews and activity as JSON. Import a backup to merge it
              with this library.
            </p>
            <small>
              Keep your original files. Backups exclude saved source text, cross-questioning
              sessions and engine keys. They may include source names and quoted passages.
            </small>
            <div className="row">
              <button
                className="outline"
                onClick={async () => download('library.json', await backup())}
              >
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
            <div role="status">{message}</div>
          </div>
        </Drawer>
      )}
    </>
  )
}

function MoreCards({ s }: { s: Study }) {
  const [source, choose] = useState('Lesson'),
    [preview, show] = useState<{ items: Card[]; meta: Meta }>(),
    job = useJob()
  const sources: Record<string, string> = {
    Lesson: '',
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
                (source === 'Lesson' ? JSON.stringify(s.blocks) : sources[source]),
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
  const params = useSearchParams()
  const requested = params.get('tab')
  const tab = requested === 'labs' || requested === 'sources' ? requested : 'lessons'
  const [query, type] = useState('')
  const [sort, order] = useState('Recently viewed')
  const [collection, filter] = useState('')
  const [filters, showFilters] = useState(false)
  const [undo, recover] = useState<Awaited<ReturnType<typeof backup>>>()
  const lessons = useLiveQuery(() => db.lessons.orderBy('viewed').reverse().toArray())
  const labs = useLiveQuery(() => db.labs.orderBy('updated').reverse().toArray())
  // Only read names and IDs. The document reader loads passages on demand.
  const docs = useLiveQuery(documentIndex)
  const needle = query.trim().toLowerCase()
  const matches = (text: string) => text.toLowerCase().includes(needle)
  const groups = Array.from(new Set(lessons?.map((s) => s.collection).filter(Boolean)))
  const group = groups.includes(collection) ? collection : ''
  const list = lessons?.filter(
    (s) =>
      (!group || s.collection === group) &&
      (!needle ||
        matches(
          [s.title, s.topic, s.notes, s.subject, s.collection, ...s.saved, ...s.highlights].join(
            ' '
          )
        ))
  )
  if (sort === 'Title') list?.sort((a, b) => a.title.localeCompare(b.title))
  const matchingLabs = needle ? labs?.filter((l) => matches(l.design.title + ' ' + l.prompt)) : labs
  const matchingDocs = needle ? docs?.filter((doc) => matches(doc.name)) : docs
  const sections = [
    ['lessons', 'Lessons', list?.length],
    ['labs', 'Labs', matchingLabs?.length],
    ['sources', 'Sources', matchingDocs?.length],
  ] as const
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
    <div className="page libraryPage">
      <div className="between">
        <h1>
          Library<i>.</i>
        </h1>
        <Backups />
      </div>
      <nav aria-label="Library sections" className="libraryTabs">
        {sections.map(([key, label, count]) => {
          const href = key === 'lessons' ? '/library' : '/library?tab=' + key
          return (
            <Link
              key={key}
              href={href}
              aria-current={tab === key ? 'page' : undefined}
              onNavigate={(e) => {
                // Switching shelves is local. Keep the search and unsaved source notes.
                e.preventDefault()
                if (tab !== key) window.history.pushState(null, '', href)
              }}
            >
              {label}
              <span className="mono">{count ?? '–'}</span>
            </Link>
          )
        })}
      </nav>
      <div className="librarySearch">
        <label>
          <Search size={18} />
          <input
            type="search"
            aria-label="Search library"
            placeholder="Search your library"
            value={query}
            onChange={(e) => type(e.target.value)}
          />
        </label>
        {tab === 'lessons' && !!lessons?.length && (
          <button
            className="outline"
            aria-expanded={filters}
            aria-label="Filter and sort lessons"
            onClick={() => showFilters(!filters)}
          >
            <SlidersHorizontal size={17} />
            {group || sort === 'Title' ? 'Filtered' : 'Filters'}
          </button>
        )}
      </div>
      {tab === 'lessons' && (
        <>
          {filters && !!lessons?.length && (
            <div className="row libraryFilters">
              <Select name="All collections" items={groups} value={group} change={filter} />
              <select aria-label="Sort" value={sort} onChange={(e) => order(e.target.value)}>
                <option>Recently viewed</option>
                <option>Title</option>
              </select>
              <button
                onClick={() => {
                  filter('')
                  order('Recently viewed')
                }}
              >
                Reset
              </button>
            </div>
          )}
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

          {list?.length === 0 &&
            (needle || group ? (
              <p>No matching lessons.</p>
            ) : (
              <div className="shelfEmpty">
                <Plate book />
                <h2>One good “why?” is all it takes.</h2>
                <p>Every lesson you start lands here.</p>
                <Link className="primary" href="/learn">
                  Start a lesson <ArrowRight size={17} />
                </Link>
              </div>
            ))}
          <div className="lessonResults">
            {list?.map((s) => (
              <section className="libraryItem" key={s.id}>
                <Link href={'/learn/' + s.id} className="libraryTitle">
                  <Engraving subject={s.subject} />
                  <div>
                    <div className="mono">
                      {s.subject} ·{' '}
                      {s.completed
                        ? 'Complete'
                        : 'Step ' + (s.position + 1) + ' of ' + s.blocks.length}
                    </div>
                    <h2>{s.title}</h2>
                  </div>
                  <ArrowUpRight size={20} />
                </Link>
                {(s.notes || s.highlights.length + s.bookmarks.length + s.saved.length > 0) && (
                  <details>
                    <summary>Notes, highlights & bookmarks</summary>
                    {s.notes && <p>{s.notes}</p>}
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
                )}
                <details>
                  <summary>Lesson options</summary>
                  <div className="stack">
                    <div className="row">
                      <input
                        aria-label="Collection"
                        placeholder="Collection"
                        list="collections"
                        defaultValue={s.collection}
                        onBlur={(e) =>
                          db.lessons.update(s.id, { collection: e.target.value.trim() })
                        }
                      />
                      <button onClick={() => download(s.id + '.md', markdown(s))}>
                        Export Markdown
                      </button>
                      <button onClick={() => remove(s)}>Delete</button>
                    </div>
                    <MoreCards s={s} />
                    <Tag meta={s.generationMeta} />
                  </div>
                </details>
              </section>
            ))}
          </div>
          <datalist id="collections">
            {groups.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </datalist>
          {!!lessons?.length && <Link href="/recall">Review cards →</Link>}
          {!needle && !group && <Queue />}
        </>
      )}
      {tab === 'labs' && (
        <section>
          {matchingLabs?.length === 0 &&
            (needle ? (
              <p>No matching labs.</p>
            ) : (
              <div className="shelfEmpty">
                <Engraving subject="Physics" />
                <h2>What happens if…?</h2>
                <p>Build a lab and come back here to run it again.</p>
                <Link className="primary" href="/lab">
                  Create a lab <ArrowRight size={17} />
                </Link>
              </div>
            ))}
          {matchingLabs?.map((l) => (
            <Link key={l.id} className="libraryTitle savedLab" href={'/lab/' + l.id}>
              <Engraving subject={l.design.dimension === '3D' ? 'Engineering' : 'Physics'} />
              <div>
                <div className="mono">{l.design.dimension} · Lab</div>
                <h2>{l.design.title}</h2>
              </div>
              <ArrowUpRight size={20} />
            </Link>
          ))}
        </section>
      )}
      <div hidden={tab !== 'sources'}>
        <SourceLibrary
          docs={tab === 'sources' ? matchingDocs : undefined}
          searching={!!needle}
          clearSearch={() => type('')}
          active={tab === 'sources' ? params.get('source') : null}
        />
      </div>
    </div>
  )
}
