'use client'
import { sourcePrompt } from '@/lib/sources'
import { Sources, useSources } from './Sources'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowRight, ArrowUpRight, SlidersHorizontal } from 'lucide-react'
import { db, saveStudy, uid } from '@/lib/db'
import { get, useApp, openDrawer, set } from '@/lib/store'
import { connected } from '@/lib/ai/models'
import { depthPlans, savedDepth, type Depth } from '@/lib/depth'
import { lessonPlan } from '@/lib/ai/presentation'
import { generated, type Study } from '@/lib/schemas'
import { DeckLink } from './Deck'
import { Engraving } from './Engraving'
import { Modes } from './Models'
import { useJob, Tag } from './Job'
export function useLaunch() {
  const job = useJob(),
    router = useRouter()
  function launch(
    topic: string,
    options: {
      clearDraft?: boolean
      attachments?: ReturnType<typeof useSources>['selected']
      depth?: Depth
      difficulty?: string
      source?: { id: string; title: string; why: string }
    } = {}
  ) {
    if (!topic.trim()) return
    const { learning } = get().p
    const depth = options.depth ?? get().p.depth
    const scope = depthPlans[depth]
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
      `Build an interactive lesson on ${JSON.stringify(topic)}.${level}${connection} Lesson depth: ${depth}. ${scope.focus} Aim for ${scope.blocks} varied blocks, increasing section starts from 0, concise titles and definitions. Include a multiple_choice with an explanation and a flashcard. ${plan.guide}` +
        sourcePrompt(options.attachments ?? []),
      async (data, generationMeta) => {
        const item = generated.parse({
          ...data,
          id: uid(),
          topic,
          version: 1,
          depth,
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
        if (options.clearDraft && get().lessonDraft === topic) set({ lessonDraft: '' })
        router.push('/learn/' + item.id)
      }
    )
  }
  return { ...job, launch }
}
function Matches({ items, query }: { items: Study[]; query: string }) {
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
  const { tier, ready, lessonDraft } = useApp()
  const ok = connected(tier)
  const [draft, write] = useState(initial)
  const plain = !initial && !source
  const query = plain ? lessonDraft : draft
  function type(value: string) {
    if (plain) set({ lessonDraft: value })
    else write(value)
  }
  const lessons = useLiveQuery(() => db.lessons.orderBy('viewed').reverse().toArray()) ?? []
  const recent = lessons.find((l) => !l.completed)
  const saved = useLiveQuery(
    async () => (initial ? ((await db.queue.get(initial)) ?? null) : null),
    [initial]
  )
  const [customize, setCustomize] = useState(false)
  const queued = !customize && query === initial ? saved : null
  const queuedDepth = queued ? savedDepth(queued) : undefined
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
        clearDraft: plain,
        attachments: sources.selected,
        depth: queuedDepth,
        difficulty: queued?.difficulty,
      })
  }
  return (
    <>
      {recent && !query.trim() && !source && (
        <Link className="resumeLesson" href={'/learn/' + recent.id}>
          <Engraving subject={recent.subject} />
          <span>
            <span className="mono">Continue learning</span>
            <strong>{recent.title}</strong>
            <small>
              Step {recent.position + 1} of {recent.blocks.length} ·{' '}
              {recent.sections.filter((section) => section.start <= recent.position).at(-1)?.title}
            </small>
          </span>
          <ArrowRight size={21} />
          <span
            className="resumeTrack"
            aria-hidden="true"
            style={{ width: ((recent.position + 1) / recent.blocks.length) * 100 + '%' }}
          />
        </Link>
      )}
      <form
        className="panel stack learnComposer"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <div className="between topicHead">
          <label htmlFor="lessonTopic">What do you want to learn?</label>
          {query && (
            <button type="button" disabled={busy} onClick={() => type('')}>
              Clear
            </button>
          )}
        </div>
        <textarea
          id="lessonTopic"
          value={query}
          onChange={(e) => type(e.target.value)}
          placeholder="Why does time slow down near a black hole?"
          aria-label="Topic"
          required={ok}
          maxLength={1500}
          disabled={job.busy}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && !e.nativeEvent.isComposing) {
              e.preventDefault()
              submit()
            }
          }}
        />

        {queued && (queued.difficulty || queuedDepth) && (
          <div className="row">
            <small>
              From your queue{queued.difficulty && ' · ' + queued.difficulty}
              {queuedDepth && ' · ' + queuedDepth}
            </small>
            <button type="button" onClick={() => setCustomize(true)}>
              Use my settings
            </button>
          </div>
        )}
        <div className="composerTools">
          <Sources state={sources} scope="lesson" busy={job.busy} />
          <details className="lessonOptions">
            <summary>
              <SlidersHorizontal size={15} /> Lesson options
            </summary>
            <Modes showDepth={!queuedDepth} />
          </details>
        </div>
        <div className="between learnActions">
          {query.trim() ? (
            <Link
              className="lessonToLab"
              href="/lab"
              onClick={() => set({ labDraft: query.trim() })}
            >
              Turn this question into a lab <ArrowUpRight size={15} />
            </Link>
          ) : !ok ? null : (
            <Link href="/discover">Find a question in Discover →</Link>
          )}
          <button className="primary" disabled={busy || (ok && !query.trim())}>
            {tier === 'validating' ? 'Starting…' : ok ? 'Generate lesson' : 'Add engine'}{' '}
            <ArrowRight size={18} />
          </button>
        </div>
        {query.trim() && <Matches items={lessons} query={query} />}
      </form>
      {job.status}
      {!query && !source && <DeckLink />}
    </>
  )
}
