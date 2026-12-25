'use client'
import { neighborhood, pathBetween } from '@/lib/paths'
import { Engraving } from './Engraving'
import { useState } from 'react'
import { ReactFlow, Background, Controls, MarkerType, MiniMap } from '@xyflow/react'
import '@xyflow/react/style.css'
import Link from 'next/link'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, uid } from '@/lib/db'
import { graph } from '@/lib/graph'
import { bridge } from '@/lib/schemas'
import { Tag, useJob } from './Job'
import { Select, Empty } from './Collection'
export default function Atlas() {
  const lessons = useLiveQuery(() => db.lessons.toArray()) ?? [],
    cards = useLiveQuery(() => db.cards.toArray()) ?? [],
    edges = useLiveQuery(() => db.edges.toArray()) ?? []
  const [q, type] = useState(''),
    [subject, choose] = useState(''),
    [list, toggle] = useState(false),
    [selection, setSelection] = useState(''),
    [radius, expand] = useState(0),
    [target, end] = useState(''),
    [why, inspect] = useState('')
  const job = useJob()
  const { nodes, links } = graph(lessons, cards, edges)
  function select(name: string) {
    setSelection(name)
    end('')
    inspect('')
    expand(0)
  }
  function reset() {
    select('')
    type('')
    choose('')
  }
  const path = pathBetween(selection, target, links)
  const nearby = radius ? neighborhood(selection, links, radius) : null
  const displayed = Array.from(nodes.values()).filter((n) =>
    path.length
      ? path.includes(n.title)
      : nearby
        ? nearby.has(n.title)
        : (!subject || n.subject === subject) && n.title.toLowerCase().includes(q.toLowerCase())
  )
  // Arrange lesson roots above the concepts they introduce.
  const positions = new Map<string, { x: number; y: number }>()
  let offset = 0
  for (const lesson of lessons) {
    const neighbors = new Set([...lesson.prerequisites, ...lesson.relatedConcepts])
    const group = displayed.filter(
      (v) => v.lessonId === lesson.id || (!v.lessonId && neighbors.has(v.title))
    )
    const root = group.find((v) => v.title === lesson.title)
    const branches = group.filter((v) => v !== root && !positions.has(v.title))
    if (!root && !branches.length) continue
    const cols = Math.max(1, Math.min(5, branches.length))
    if (root) positions.set(root.title, { x: offset + (cols - 1) * 110, y: 0 })
    branches.forEach((v, i) =>
      positions.set(v.title, { x: offset + (i % cols) * 220, y: 220 + Math.floor(i / cols) * 200 })
    )
    offset += cols * 220 + 100
  }
  for (const [i, name] of path.entries())
    positions.set(name, {
      x: (Math.floor(i / 3) % 2 ? 2 - (i % 3) : i % 3) * 225,
      y: Math.floor(i / 3) * 210,
    })
  const flow = displayed.map((v, i) => ({
    id: 'n' + i,
    className:
      v.title === selection ? 'selectedNode' : v.state === 'Unexplored' ? 'futureNode' : '',
    position: positions.get(v.title) ?? { x: offset + i * 220, y: 220 },
    data: {
      label: (
        <>
          <div className="mono">
            {path.length ? 'Step ' + (1 + path.indexOf(v.title)) : v.subject}
          </div>
          <strong>{v.title}</strong>
          <div className="mono">{v.state}</div>
          {v.progress != null && <progress value={v.progress} max={100} />}
        </>
      ),
    },
  }))
  const ids = new Map(displayed.map((v, i) => [v.title, flow[i].id]))
  const paths = links.filter((l) => ids.has(l.from) && ids.has(l.to))
  const selected = nodes.get(selection),
    reason = links.find((x) => x.id === why)
  return (
    <div className="page">
      <h1>
        Atlas<i>.</i>
      </h1>
      {!nodes.size ? (
        <div className="atlasEmpty">
          <Engraving subject="Physics" />
          <Empty>Explore a concept to begin your map.</Empty>
        </div>
      ) : (
        <>
          <div className="row">
            <input
              placeholder="Search concepts"
              aria-label="Search concepts"
              value={q}
              onChange={(e) => {
                select('')
                type(e.target.value)
              }}
            />
            <Select
              name="All subjects"
              items={Array.from(new Set(lessons.map((l) => l.subject)))}
              value={subject}
              change={(v) => {
                select('')
                choose(v)
              }}
            />
            <button className="outline" onClick={() => toggle(!list)}>
              {list ? 'Graph view' : 'List view'}
            </button>
            <button
              className="primary"
              disabled={job.busy}
              onClick={() =>
                job.ask(
                  'map',
                  bridge
                    .array()
                    .min(1)
                    .max(6)
                    .refine((a) => a.every((e) => nodes.has(e.from) && e.from !== e.to)),
                  'Connect these concepts or add next-step branches. Use exact names for from. Focus on ' +
                    selection +
                    JSON.stringify([...nodes.keys()]),
                  (data, meta) => db.edges.bulkPut(data.map((e) => ({ ...e, id: uid(), meta })))
                )
              }
            >
              Map connections with Gemini
            </button>
          </div>
          {job.status}
          <div className="atlasTools between">
            <span className="mono">
              {displayed.length} concepts / {paths.length} links
            </span>
            {selection ? (
              <>
                <strong>{selection}</strong>
                <button
                  className="outline"
                  onClick={() => {
                    end('')
                    expand(radius + 1)
                    type('')
                    choose('')
                  }}
                >
                  {radius ? 'Expand another step' : 'Isolate neighbors'}
                </button>
                <Select
                  name="Trace path to…"
                  items={[...nodes.keys()].filter((n) => n !== selection)}
                  value={target}
                  change={(v) => {
                    expand(0)
                    end(v)
                    choose('')
                    type('')
                  }}
                />
                <button onClick={reset}>Show all</button>
              </>
            ) : (
              <small>Select a concept to trace its connections.</small>
            )}
          </div>
          {target &&
            (path.length ? (
              <ol className="row pathTrail">
                {path.map((name, i) => (
                  <li key={name}>
                    <button onClick={() => select(name)}>
                      {i + 1}. {name}
                    </button>
                  </li>
                ))}
              </ol>
            ) : (
              <p>These ideas have no connecting path yet.</p>
            ))}
          {!displayed.length ? (
            <button onClick={reset}>No matches · Clear filters</button>
          ) : list ? (
            <div>
              {displayed.map((v) => (
                <button className="listItem" key={v.title} onClick={() => select(v.title)}>
                  {v.title} · {v.state}
                </button>
              ))}
            </div>
          ) : (
            <div className="graph">
              <ReactFlow
                key={JSON.stringify([path, [...ids.keys()]])}
                nodes={flow}
                edges={paths.map((e) => ({
                  id: e.id,
                  source: ids.get(e.from)!,
                  target: ids.get(e.to)!,
                  style: {
                    stroke:
                      why === e.id ||
                      (path.length && Math.abs(path.indexOf(e.from) - path.indexOf(e.to)) === 1)
                        ? 'var(--accent)'
                        : 'var(--ink)',
                    strokeWidth: why === e.id || path.length ? 2.6 : 1.3,
                  },
                  markerEnd: { type: MarkerType.ArrowClosed },
                }))}
                fitView
                nodesDraggable={false}
                nodesConnectable={false}
                minZoom={0.08}
                onNodeClick={(_, n) => {
                  select(displayed[+n.id.slice(1)].title)
                  inspect('')
                }}
                onEdgeClick={(_, e) => inspect(e.id)}
              >
                <Background />
                <Controls showInteractive={false} />
                {displayed.length > 5 && (
                  <MiniMap
                    pannable
                    zoomable
                    nodeColor="var(--ink)"
                    maskColor="var(--wash)"
                    style={{ background: 'var(--paper)' }}
                  />
                )}
              </ReactFlow>
            </div>
          )}
          {selected && (
            <div className="stack nodeInfo">
              <h2>
                {selected.title} · {selected.state}
              </h2>
              <Tag meta={selected.meta} />
              {selected.definition}
              <Link
                href={
                  selected.lessonId
                    ? '/learn/' + selected.lessonId
                    : '/learn?topic=' + encodeURIComponent(selected.title)
                }
              >
                Explore →
              </Link>
            </div>
          )}
          {reason && (
            <aside>
              <Tag meta={reason.meta} />
              {reason.why}
            </aside>
          )}
          <details open={!!selected || list}>
            <summary>Learning paths</summary>
            {links
              .filter((x) => !selected || x.from === selection || x.to === selection)
              .map((e) => (
                <div className="listItem" key={e.id}>
                  <button onClick={() => select(e.from)}>{e.from}</button>→
                  <button onClick={() => select(e.to)}>{e.to}</button>
                  <button onClick={() => inspect(e.id)}>Why?</button>
                </div>
              ))}
          </details>
        </>
      )}
    </div>
  )
}
