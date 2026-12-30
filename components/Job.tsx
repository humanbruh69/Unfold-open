'use client'
import { useEffect, useRef, useState } from 'react'
import { Failure, classify } from '@/lib/ai/errors'
import { billing, generate } from '@/lib/ai/client'
import { get, pref, openDrawer, useApp } from '@/lib/store'
import type { Meta } from '@/lib/schemas'
import { byId } from '@/lib/ai/models'
import type { z } from 'zod'
import { localModel } from '@/lib/deck'
import { Signal } from './Signal'
type Task = (ctrl: AbortController, progress: (s: string) => void) => Promise<void>
const verbs: Record<string, string[]> = {
  'cross-question': ['Checking the logic', 'Testing the argument', 'Sharpening the next question'],
  lesson: [
    'Warming the engine',
    'Unfolding the topic',
    'Connecting the dots',
    'Shaping the lesson',
  ],
  tutor: ['Turning it over', 'Tracing the idea', 'Finding the right words'],
  discovery: ['Scouting rabbit holes', 'Following loose threads', 'Collecting questions'],
  'lab design': ['Sketching the setup', 'Wiring the controls', 'Assembling the lab'],
  evaluation: ['Reading your answer', 'Weighing the evidence', 'Checking the reasoning'],
  recall: ['Dusting off memories', 'Building recall cards'],
  hint: ['Hunting for a clue', 'Keeping the answer under wraps'],
  'rabbit hole discovery': ['Tracing connections', 'Digging three rabbit holes'],
  surprise: ['Shuffling ideas', 'Looking for a loose thread'],
  'lab analysis': ['Reading the instruments', 'Making sense of the numbers'],
  'lab challenge': ['Setting the controls', 'Designing a challenge'],
  adapt: ['Changing gears', 'Reshaping your lesson'],
  bridge: ['Mapping the gap', 'Tracing connections'],
  default: ['Warming the engine', 'Turning the gears', 'Folding ideas together'],
}
function EngineStatus({ stage, task }: { stage: string; task: string }) {
  const [step, turn] = useState(0)
  const cycle = verbs[task] ?? verbs.default
  useEffect(() => {
    const t = setInterval(() => turn((n) => n + 1), 2700)
    return () => clearInterval(t)
  }, [])
  if (stage === 'VALIDATING') return <>Checking the engine’s work…</>
  if (stage === 'REPAIRING') return <>Retuning the response…</>
  if (stage === 'CONNECTING') return <>Starting the engine…</>
  const count = stage.match(/(\d+) CHARS/)?.[1]
  return (
    <span>
      {cycle[step % cycle.length]}…{count && ' · ' + count + ' chars'}
    </span>
  )
}
export function useJob() {
  const [taskName, nameTask] = useState('default')
  const controller = useRef<AbortController | null>(null)
  const retry = useRef<Task | null>(null)
  const [stage, progress] = useState(''),
    [error, fail] = useState<Failure>(),
    [delay, count] = useState(0)
  useEffect(
    () => () => {
      controller.current?.abort()
      controller.current = null
    },
    []
  )
  useEffect(() => {
    if (delay) {
      const id = setTimeout(() => count(delay - 1), 1000)
      return () => clearTimeout(id)
    }
  }, [delay])
  async function run(task: Task) {
    if (controller.current) return
    if (get().tier === 'validating') return
    if (!['free', 'paid_verified', 'paid_declared'].includes(get().tier)) {
      openDrawer('key')
      return
    }
    const c = (controller.current = new AbortController())
    retry.current = task
    progress('CONNECTING')
    fail(undefined)
    count(0)
    try {
      await task(c, progress)
      retry.current = null
    } catch (e) {
      const err = e instanceof Failure ? e : new Failure(classify(e))
      fail(err)
      count(err.delay)
    } finally {
      controller.current = null
      progress('')
    }
  }
  function ask<T>(
    task: string,
    schema: z.ZodType<T>,
    prompt: string,
    save: (data: T, m: Meta) => void | Promise<unknown>,
    labModel?: string
  ) {
    nameTask(task)
    return run(async (c, s) => {
      const result = await generate(task, schema, prompt, c, s, labModel)
      c.signal.throwIfAborted()
      await save(result.data, result.meta)
    })
  }
  const again = () => {
    if (retry.current) void run(retry.current)
  }
  return {
    run,
    ask,
    busy: !!stage,
    status: stage ? (
      <Signal stage={stage} task={taskName} stop={() => controller.current?.abort()}>
        <EngineStatus stage={stage} task={taskName} />
      </Signal>
    ) : error ? (
      <div className="error" role="alert">
        <strong>{error.message}</strong>
        {['lesson', 'tutor', 'lab design', 'cross-question'].includes(taskName) && (
          <p>
            <small>
              Retry resends the original request, including any attached excerpts. Submit a new
              request to use your edits.
            </small>
          </p>
        )}
        <div className="row">
          <button onClick={again} disabled={delay > 0}>
            Retry {delay || ''}
            {delay ? 's' : ''}
          </button>
          {error.code === 'PAID_TIER_REQUIRED' && get().drawer !== 'locked' ? (
            <>
              <button
                onClick={() => {
                  pref({ symbol: 'He' })
                  again()
                }}
              >
                Retry on Helium
              </button>
              <a href={billing}>Billing docs →</a>
            </>
          ) : (
            <button onClick={() => openDrawer('models')}>Switch engine</button>
          )}
          {delay || error.code === 'QUOTA_EXHAUSTED_RPD' ? (
            <button onClick={() => pref({ symbol: 'Li', auto: false })}>Use Flash-Lite</button>
          ) : null}
          <button
            onClick={() => {
              retry.current = null
              fail(undefined)
            }}
          >
            Dismiss
          </button>
        </div>
        {error.detail && (
          <details>
            <summary>Diagnostics</summary>
            <pre>{error.detail}</pre>
          </details>
        )}
      </div>
    ) : null,
  }
}
export function Tag({ meta: m }: { meta: Meta }) {
  const show = useApp((s) => s.p.thoughts)
  if (m.modelId === 'unfold-starter')
    return <div className="tag mono">Interactive lesson · On this device</div>
  if (m.modelId === localModel)
    return <div className="tag mono">Your flashcards · On this device</div>
  const info = byId(m.modelId)
  return (
    <div className="tag mono">
      Gemini {info.symbol === 'U' ? m.modelId : info.name} · {m.resolvedThinkingLevel}
      {m.total != null ? ' · ' + m.total + ' tok' : ''}
      {show && m.thoughts && (
        <details>
          <summary>Thought summary</summary>
          <p>{m.thoughts}</p>
        </details>
      )}
    </div>
  )
}
