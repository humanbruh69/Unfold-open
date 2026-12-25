'use client'
import { sourcePrompt } from '@/lib/sources'
import { Sources, useSources } from './Sources'
import { useLiveQuery } from 'dexie-react-hooks'
import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import {
  ArrowUpRight,
  Bookmark,
  PanelLeft,
  PanelRight,
  Maximize,
  Minimize,
  Check,
  ArrowLeft,
} from 'lucide-react'
import { db, uid, schedule, completeLesson } from '@/lib/db'
import { type Study, type Block, review } from '@/lib/schemas'
import { useApp, pref, set, get } from '@/lib/store'
import { adaptiveLevel, type Result } from '@/lib/progress'
import type { skills } from '@/lib/ai/skills'
import { lessonPlan, tutorPlan } from '@/lib/ai/presentation'
import { Drawer } from './Shell'
import { Modes } from './Models'
import { Tag, useJob } from './Job'
import { Engraving } from './Engraving'
import { Render } from './Blocks'
import { RabbitHole, ParentLesson } from './RabbitHole'
import { Notation } from './Notation'
function SourceList({ names }: { names: string[] }) {
  return (
    <details className="sourceList">
      <summary>Sources · {names.length}</summary>
      {names.map((name, i) => (
        <div key={i}>
          S{i + 1} · {name}
        </div>
      ))}
      <small>Only selected excerpts were used. Verify citations against the original.</small>
    </details>
  )
}
function lastVisual(block?: Block) {
  if (block && ('figure' in block || 'table' in block))
    return { figure: block.figure, table: block.table }
}
const actions = {
  'Explain more simply': 'explain',
  'Go deeper': 'decompose',
  'Give an example': 'explain',
  'Show analogy': 'analogy',
  'Show visual': 'visualize',
  'Step by step': 'animate',
  'Plot a curve': 'plot',
  'Test me': 'challenge',
  'Explore connection': 'connect',
} as const
export default function Workspace({ id }: { id: string }) {
  const s = useLiveQuery(async () => (await db.lessons.get(id)) ?? null, [id])
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
    void db.lessons.update(id, { viewed: Date.now() })
    let last = Date.now()
    const timer = setInterval(() => {
      const now = Date.now()
      if (!document.hidden && now - last < 16000)
        void db.events.put({
          id: uid(),
          lessonId: id,
          time: now,
          seconds: Math.floor((now - last) / 1000),
        })
      last = now
    }, 15000)
    return () => clearInterval(timer)
  }, [id])
  if (!s)
    return (
      <div className="page">
        {s === null ? 'Lesson unavailable in this browser.' : 'Opening…'}
        <Link href="/library">Library →</Link>
      </div>
    )
  return <Reader key={id} s={s} />
}
function Reader({ s }: { s: Study }) {
  const i = s.position,
    variant = s.adaptations?.findLast((x) => x.index === i),
    b = variant?.block ?? s.blocks[i],
    { p } = useApp(),
    job = useJob(),
    [side, panel] = useState(''),
    [message, type] = useState(''),
    [scenario, editScenario] = useState(''),
    [left, outline] = useState(true),
    [right, tools] = useState(true)
  const [notes, write] = useState(s.notes),
    streak = useRef(0)
  const sources = useSources(message)
  const justCompleted = useRef(false)
  useEffect(() => {
    if (s.completed && justCompleted.current) {
      justCompleted.current = false
      document.getElementById('rabbit')?.focus()
    }
  }, [s.completed])
  const section = s.sections.filter((x) => x.start <= i).at(-1)!
  function patch(changes: Partial<Study>) {
    void db.lessons.update(s.id, changes)
  }
  const extra = s.extras.filter((x) => x.index === i)
  function ask(
    request: string,
    skill?: keyof typeof skills,
    attachments: typeof sources.selected = []
  ) {
    const plan = tutorPlan(request, b, skill)
    const context = {
      title: s.title,
      section: section.title,
      current: b,
      preceding: s.blocks.slice(Math.max(section.start, i - 2), i).map((x) => x.text.slice(0, 400)),
      dialogue: extra.slice(-2).map((x) => [x.request.slice(0, 300), x.block.text.slice(0, 600)]),
      // Keep the last structured result available for follow-ups about its labels or data.
      previousVisual:
        extra.at(-1)?.block &&
        /\b(?:diagram|drawing|figure|side|angle|label|table|row|column|cell|data|values?)s?\b/i.test(
          request
        )
          ? lastVisual(extra.at(-1)?.block)
          : undefined,
      performance: s.results[i],
    }
    job.ask(
      'tutor',
      plan.schema,
      `Reply with one new block. ${plan.objective} ${plan.guide} Request: ${JSON.stringify(request)}. Ground in ${JSON.stringify(context)}` +
        sourcePrompt(attachments),
      async (block, meta) => {
        await db.lessons.update(s.id, {
          extras: [
            ...s.extras,
            {
              block,
              request,
              index: i,
              meta,
              ...(attachments.length && { sourceNames: attachments.map((x) => x.name) }),
            },
          ],
        })
        const r = review.safeParse(block)
        if (r.success) await db.cards.add(schedule(r.data, s.id, meta))
        if (skill === 'whatIf') editScenario('')
        else if (!skill) type('')
      }
    )
  }
  function record(r: Result, confidence: number) {
    const independent = !r.hints && !r.misses && r.correct === true
    streak.current = independent ? streak.current + 1 : 0
    set({ adaptive: adaptiveLevel(get().adaptive, !!r.correct, streak.current, r.hints) })
    if (streak.current >= 2) streak.current = 0
    void db.events.add({
      id: uid(),
      lessonId: s.id,
      time: Date.now(),
      seconds: 0,
      correct: r.correct,
      confidence,
      independent: !r.hints,
      corrected: !!r.correct && r.misses > 0,
    })
  }
  const rail = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const track = rail.current
    const current = track?.children[i] as HTMLElement | undefined
    if (track && current && track.scrollWidth > track.clientWidth) {
      track.scrollLeft +=
        current.getBoundingClientRect().left -
        track.getBoundingClientRect().left +
        (current.offsetWidth - track.clientWidth) / 2
    }
  }, [i])
  function bookmark() {
    patch({
      bookmarks: s.bookmarks.includes(i) ? s.bookmarks.filter((n) => n !== i) : [...s.bookmarks, i],
    })
  }
  function advance() {
    void db.events.add({
      id: uid(),
      lessonId: s.id,
      time: Date.now(),
      seconds: 0,
      action: 'advance',
    })
    goto(i + 1)
  }
  function goto(position: number) {
    panel('')
    patch({ position })
    window.scrollTo({ top: 0 })
  }
  const outlineContent = (
    <div className="stack">
      <div className="subjectTitle">
        <Engraving subject={s.subject} />
        <span className="mono">{s.subject}</span>
      </div>
      <h3>{s.title}</h3>
      <Tag meta={s.generationMeta} />
      <progress value={s.completed ? s.blocks.length : i} max={s.blocks.length} />
      {s.sections.map((x) => (
        <button
          key={x.start}
          className={x === section ? 'active' : ''}
          disabled={job.busy}
          onClick={() => goto(x.start)}
        >
          {x.title}
        </button>
      ))}
      <Modes />
      {p.learning !==
        (s.adaptations?.at(-1)?.meta.learningMode ?? s.generationMeta.learningMode) && (
        <button className="outline" disabled={job.busy} onClick={() => adapt()}>
          Adapt upcoming blocks
        </button>
      )}
      <details>
        <summary>Objectives & prerequisites</summary>
        {[...s.objectives, ...s.prerequisites].join(' · ')}
      </details>
      <Link href="/library">Library →</Link>
    </div>
  )
  function adapt() {
    const rest = s.blocks
      .slice(i + 1)
      .map((b, n) => s.adaptations?.findLast((x) => x.index === i + 1 + n)?.block ?? b)
    if (!rest.length) return ask('Extend this lesson by one step in the new mode.')
    const plan = lessonPlan(s.topic, p.learning, rest)
    job.ask(
      'adapt',
      plan.blockSchema.array().length(rest.length),
      `Rewrite upcoming blocks using the new learning mode. Preserve topic order, figures, data and block count. ${plan.guide} ` +
        JSON.stringify(rest),
      async (data, meta) => {
        await db.transaction('rw', db.lessons, db.cards, async () => {
          await db.lessons.update(s.id, {
            adaptations: [
              ...(s.adaptations ?? []),
              ...data.map((block, n) => ({ index: i + n + 1, block, meta })),
            ],
          })
          for (const b of data) {
            const parsed = review.safeParse(b)
            if (parsed.success) await db.cards.add(schedule(parsed.data, s.id, meta))
          }
        })
      }
    )
  }
  const tutor = (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault()
        if (message.trim() && !sources.reading) {
          ask(message, undefined, sources.selected)
          panel('')
        }
      }}
    >
      <h3>Gemini tutor</h3>
      {extra.length > 0 && (
        <details>
          <summary>Section thread</summary>
          {extra.map((x, n) => (
            <div key={n}>
              <strong>{x.request}</strong>
              <p>
                <Notation text={x.block.text} />
              </p>
            </div>
          ))}
        </details>
      )}
      <textarea
        aria-label="Ask tutor"
        required
        value={message}
        placeholder="Ask about this section…"
        onChange={(e) => type(e.target.value)}
      />
      <Sources state={sources} busy={job.busy} scope="tutor" />
      <button className="outline" disabled={job.busy || sources.reading}>
        Ask tutor
      </button>
    </form>
  )
  const toolsContent = (
    <div className="stack">
      {tutor}
      <h3>Notes</h3>
      <textarea
        aria-label="Notes"
        placeholder="Private on this device"
        value={notes}
        onChange={(e) => {
          write(e.target.value)
          patch({ notes: e.target.value })
        }}
      />
      <details>
        <summary>Glossary</summary>
        {s.concepts.map((c) => (
          <p key={c.name}>
            <button onClick={() => patch({ saved: [...new Set([...s.saved, c.name])] })}>
              {c.name} {s.saved.includes(c.name) ? '✓' : '+'}
            </button>
            {c.definition}
          </p>
        ))}
      </details>
      <details>
        <summary>Related concepts</summary>
        {s.relatedConcepts.map((c) => (
          <Link className="listItem" key={c} href={'/learn?topic=' + encodeURIComponent(c)}>
            {c} →
          </Link>
        ))}
      </details>
      <details>
        <summary>Verify independently</summary>
        {s.references.join(' · ')}
      </details>
      <label>
        <input
          type="checkbox"
          checked={p.thoughts}
          onChange={() => pref({ thoughts: !p.thoughts })}
        />
        Show thought summaries
      </label>
      <details>
        <summary>Usage inspector</summary>
        {[
          s.generationMeta,
          ...new Set((s.adaptations ?? []).map((x) => x.meta)),
          ...s.extras.map((x) => x.meta),
        ].map((m, j) => (
          <div key={j}>
            <Tag meta={m} />
            {m.latencyMs} ms · In {m.promptTokens ?? '—'} / Out {m.outputTokens ?? '—'} / Thinking{' '}
            {m.thoughtsTokenCount ?? '—'}
          </div>
        ))}
      </details>
    </div>
  )
  const render = (x: typeof b, id: string) => (
    <Render
      key={id}
      b={x}
      prior={s.results[id]}
      save={(r) => {
        void db.lessons
          .where('id')
          .equals(s.id)
          .modify((l) => {
            l.results[id] = r
          })
      }}
      record={record}
    />
  )
  return (
    <div className={p.focus ? 'page studyReader focused' : 'page studyReader'}>
      <div className="between studyToolbar">
        <button
          className="outline"
          onClick={() =>
            matchMedia('(max-width:1000px)').matches || p.focus ? panel('Outline') : outline(!left)
          }
        >
          <PanelLeft size={16} />
          Outline
        </button>
        <button onClick={() => pref({ focus: !p.focus })}>
          {p.focus ? <Minimize size={16} /> : <Maximize size={16} />}
          {p.focus ? 'Exit focus' : 'Focus mode'}
        </button>
        <button
          className="outline"
          onClick={() =>
            matchMedia('(max-width:1000px)').matches || p.focus ? panel('Tools') : tools(!right)
          }
        >
          <PanelRight size={16} />
          Notes & tutor
        </button>
      </div>
      {s.origin && <ParentLesson id={s.origin.id} />}
      <div ref={rail} className="lessonRail" role="group" aria-label="Lesson steps">
        {s.blocks.map((block, j) => {
          const label =
            'Go to step ' +
            (j + 1) +
            ' · ' +
            block.type.replaceAll('_', ' ') +
            (s.bookmarks.includes(j) ? ' · Saved' : '')
          return (
            <button
              key={j}
              aria-label={label}
              title={label}
              aria-current={i === j ? 'step' : undefined}
              disabled={job.busy}
              data-past={j < i || s.completed}
              data-saved={s.bookmarks.includes(j)}
              onClick={() => goto(j)}
            />
          )
        })}
      </div>
      <div className="reader">
        {left && !p.focus && <aside>{outlineContent}</aside>}
        <div className="stack reading" key={i}>
          <div className="stepHeading">
            <div className="mono stepLabel" aria-live="polite">
              Step {i + 1} / {s.blocks.length} · {section.title} · {b.type.replaceAll('_', ' ')}
            </div>
            <button
              title="Bookmark step"
              aria-label="Bookmark step"
              aria-pressed={s.bookmarks.includes(i)}
              onClick={bookmark}
            >
              <Bookmark size={20} fill={s.bookmarks.includes(i) ? 'var(--accent)' : 'none'} />
            </button>
          </div>
          {i === 0 && (
            <>
              <h2>{s.title}</h2>
              <p className="standfirst">
                <Notation text={s.description} />
              </p>
            </>
          )}
          {variant && (
            <>
              <Tag meta={variant.meta} />
              <details>
                <summary>Original block</summary>
                {render(s.blocks[i], String(i))}
              </details>
            </>
          )}
          {s.sourceNames?.length && <SourceList names={s.sourceNames} />}
          <article className="stack">
            {render(b, variant ? 'adapt' + i + '-' + variant.meta.createdAt : String(i))}
          </article>
          {s.extras.map(
            (x, j) =>
              x.index === i && (
                <article className="response stack" key={j}>
                  <strong>{x.request}</strong>
                  <Tag meta={x.meta} />
                  {x.sourceNames?.length && <SourceList names={x.sourceNames} />}
                  {render(x.block, 'extra' + j)}
                </article>
              )
          )}
          <form
            className="counterfactual"
            onSubmit={(e) => {
              e.preventDefault()
              if (scenario.trim()) ask('What if ' + scenario.trim(), 'whatIf')
            }}
          >
            <label htmlFor="scenario">What if?</label>
            <input
              id="scenario"
              type="text"
              maxLength={1000}
              required
              value={scenario}
              onChange={(e) => editScenario(e.target.value)}
              placeholder="Change one assumption…"
            />
            <button className="primary" disabled={job.busy}>
              Explore →
            </button>
          </form>
          {job.status}
          <details className="actionsPanel" open={!p.focus}>
            <summary className="mono">Learning tools</summary>
            <div className="row actions">
              <Link className="outline" href={'/cross?lesson=' + s.id}>
                Cross-question me <ArrowUpRight size={16} />
              </Link>
              {Object.entries(actions).map(([label, skill]) => (
                <button key={label} disabled={job.busy} onClick={() => ask(label, skill)}>
                  {label}
                </button>
              ))}
              <Link
                className="lessonToLab"
                href="/lab"
                onClick={() =>
                  set({
                    labDraft: (
                      'Build an interactive model of ' +
                      s.title +
                      ' focusing on ' +
                      section.title
                    ).slice(0, 1500),
                  })
                }
              >
                Create a lab →
              </Link>
              <button onClick={bookmark}>{s.bookmarks.includes(i) ? 'Unsave' : 'Save this'}</button>
              <button onClick={() => panel('Add note')}>Add note</button>
              <button
                onClick={() => {
                  const t = window.getSelection()?.toString().trim() || b.text
                  patch({ highlights: [...new Set([...s.highlights, t])] })
                }}
              >
                {s.highlights.includes(b.text) ? 'Highlighted' : 'Highlight'}
              </button>
            </div>
          </details>
          <div className="between lessonFoot">
            <button disabled={!i || job.busy} onClick={() => goto(i - 1)}>
              <ArrowLeft size={16} />
              Previous
            </button>
            {i < s.blocks.length - 1 ? (
              <button className="primary" disabled={job.busy} onClick={advance}>
                Continue →
              </button>
            ) : s.completed ? (
              <Link className="row" href="/recall">
                <Check size={17} />
                Review cards →
              </Link>
            ) : (
              <button
                className="primary"
                onClick={() => {
                  justCompleted.current = true
                  void completeLesson(s.id)
                }}
              >
                Complete lesson
              </button>
            )}
          </div>
          {s.completed && i === s.blocks.length - 1 && <RabbitHole lesson={s} />}
        </div>
        {right && !p.focus && <aside>{toolsContent}</aside>}
      </div>
      {side && (
        <Drawer title={side} close={() => panel('')}>
          {side === 'Outline' ? outlineContent : toolsContent}
        </Drawer>
      )}
    </div>
  )
}
