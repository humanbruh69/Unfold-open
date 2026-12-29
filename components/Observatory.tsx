'use client'
import { Signal } from './Signal'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Usage } from '@/lib/db'
import { graph } from '@/lib/graph'
import { byId } from '@/lib/ai/models'
function accuracy(data: { correct?: boolean }[]) {
  return data.length
    ? Math.round((data.filter((d) => d.correct).length / data.length) * 100) + '%'
    : '—'
}
function total(data: Usage[], key: keyof Usage) {
  const values = data.map((d) => d[key]).filter((x) => typeof x === 'number')
  return values.length ? values.reduce((a, b) => a + b, 0) : '—'
}
function histogram(names: string[]) {
  return Object.entries(Object.groupBy(names, (x) => x)).map(([name, list]) => ({
    name,
    value: list!.length,
  }))
}
function Chart({ data }: { data: { name: string; value: number }[] }) {
  return data.length ? (
    <div className="chart">
      <ResponsiveContainer width="100%" height={200} minWidth={1}>
        <BarChart data={data}>
          <XAxis dataKey="name" stroke="var(--ink)" fontSize={11} />
          <YAxis allowDecimals={false} width={42} stroke="var(--ink)" />
          <Tooltip contentStyle={{ background: 'var(--paper)', color: 'var(--ink)' }} />
          <Bar
            isAnimationActive={false}
            dataKey="value"
            fill="var(--accent)"
            stroke="var(--ink)"
            maxBarSize={56}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  ) : (
    <small>No activity recorded.</small>
  )
}
export default function Observatory() {
  const lessons = useLiveQuery(() => db.lessons.toArray()) ?? [],
    cards = useLiveQuery(() => db.cards.toArray()) ?? [],
    edges = useLiveQuery(() => db.edges.toArray()) ?? [],
    events = useLiveQuery(() => db.events.toArray()) ?? [],
    logs = useLiveQuery(() => db.usage.orderBy('timestamp').reverse().toArray()) ?? []
  const calls = logs.filter((l) => l.taskType !== 'validation')
  const { links } = graph(lessons, cards, edges)
  const weekly = Array.from({ length: 7 }, (_, i) => {
    const d = new Date()
    d.setDate(d.getDate() - 6 + i)
    return {
      name: d.toLocaleDateString(undefined, { weekday: 'short' }),
      value: events
        .filter((e) => new Date(e.time).toDateString() === d.toDateString())
        .reduce((n, e) => n + e.seconds, 0),
    }
  })
  const stats = {
    'Concepts explored': new Set(lessons.flatMap((l) => l.concepts.map((c) => c.name))).size,
    'Independent recall': accuracy(events.filter((e) => e.review && e.independent)),
    'Completed / generated': lessons.filter((l) => l.completed).length + ' / ' + lessons.length,
    'Due cards': cards.filter((c) => c.due <= Date.now()).length,
    'Learning minutes': (events.reduce((n, e) => n + e.seconds, 0) / 60).toFixed(1),
    'Errors corrected': events.filter((e) => e.corrected).length,
    Connections: links.length,
  }
  return (
    <div className="page">
      <h1>
        Observatory<i>.</i>
      </h1>
      <Signal />
      {!lessons.length && (
        <p>
          Generate your first lesson to start tracking progress. Reading time alone never earns
          mastery.
        </p>
      )}
      <div className="stats">
        {Object.entries(stats).map(([n, v]) => (
          <div key={n}>
            <div className="mono">{n}</div>
            <h2>{v}</h2>
          </div>
        ))}
      </div>
      <div className="columns">
        <section>
          <h2>Weekly activity · seconds</h2>
          <Chart data={events.length ? weekly : []} />
        </section>
        <section>
          <h2>Lessons by subject</h2>
          <Chart data={histogram(lessons.map((l) => l.subject))} />
        </section>
      </div>
      <h2>Confidence vs accuracy</h2>
      <div className="row">
        {[1, 2, 3, 4, 5].map((n) => (
          <span className="mono" key={n}>
            {n}/5 · {accuracy(events.filter((e) => e.confidence === n))}
          </span>
        ))}
      </div>
      <div className="between">
        <h2>Gemini usage</h2>
        <button
          className="outline"
          onClick={() => {
            if (confirm('Clear this browser’s usage log?')) void db.usage.clear()
          }}
        >
          Clear telemetry log
        </button>
      </div>
      {calls.length ? (
        <>
          <div className="stats">
            {(
              [
                'promptTokenCount',
                'candidatesTokenCount',
                'thoughtsTokenCount',
                'totalTokenCount',
              ] as const
            ).map((key, i) => (
              <div key={key}>
                <div className="mono">{['Input', 'Output', 'Thinking', 'Total'][i]}</div>
                <h2>{total(calls, key)}</h2>
              </div>
            ))}
            <div>
              <div className="mono">Avg latency</div>
              <h2>{Math.round(calls.reduce((n, c) => n + c.latencyMs, 0) / calls.length)} ms</h2>
            </div>
          </div>
          <div className="columns">
            <section>
              <h3>Calls by engine</h3>
              <Chart data={histogram(calls.map((c) => byId(c.modelId).symbol))} />
            </section>
            <section>
              <h3>Thinking levels</h3>
              <Chart data={histogram(calls.map((c) => c.thinkingLevel))} />
            </section>
          </div>
          <p>
            Reference cost ·{' '}
            {calls.some((c) => c.cost != null)
              ? '$' + calls.reduce((n, c) => n + (c.cost ?? 0), 0).toFixed(6)
              : 'Unavailable'}{' '}
            ({calls.filter((c) => c.cost != null).length} of {calls.length} calls priced)
          </p>
        </>
      ) : (
        <small>No generation calls recorded yet.</small>
      )}
      <small>
        Only returned counts are summed. Thinking tokens count toward maxOutputTokens and are billed
        at the output rate. Approximate reference rates — verify current Google AI Studio billing.
        Set missing rates in Settings.
      </small>
      <details>
        <summary>Request log · {logs.length}</summary>
        {logs.map((c, i) => (
          <div className="listItem mono" key={i}>
            {new Date(c.timestamp).toLocaleString()} · {c.modelId} / {c.taskType} · {c.status} ·{' '}
            {c.totalTokenCount ?? '—'} tok · {c.latencyMs} ms
          </div>
        ))}
      </details>
    </div>
  )
}
