'use client'
import { Notation } from './Notation'
import { VisualsPanel } from './Visuals'
import { useState } from 'react'
import { z } from 'zod'
import { useApp } from '@/lib/store'
import { connected } from '@/lib/ai/models'
import { evaluation, type Block, text } from '@/lib/schemas'
import { score, nextHint, confirmGrade, emptyResult, type Result } from '@/lib/progress'
import { Tag, useJob } from './Job'
export type Question = Extract<Block, { answer: string }>
export function Exercise({
  q,
  prior = emptyResult,
  save,
  record,
  review = false,
}: {
  q: Question
  prior?: Result
  save?: (result: Result) => void
  record?: (result: Result, confidence: number) => void
  review?: boolean
}) {
  const [r, setResult] = useState(prior),
    [draft, write] = useState(prior.response ?? ''),
    [revealed, reveal] = useState(prior.correct !== undefined),
    [confidence, rate] = useState(3),
    [hint, show] = useState<Result['hint']>(prior.hint)
  const job = useJob(),
    ok = connected(useApp((s) => s.tier))
  const pending = r.feedback && r.correct === undefined,
    marked = r.correct !== undefined
  function update(value: Result) {
    setResult(value)
    save?.(value)
  }
  function mark(correct: boolean, response = draft) {
    const value = confirmGrade({ ...r, response }, correct)
    update(value)
    reveal(true)
    if (!review) record?.(value, confidence)
  }
  const getHint = () => {
    const local = q.hints?.[r.hints]
    if (local && r.misses < 2) {
      show({ text: local })
      update({ ...r, hints: r.hints + 1, hint: { text: local } })
      return
    }
    job.ask(
      'hint',
      z.object({ hint: text }),
      `Give a ${nextHint(r)}. Hint number ${r.hints + 1}. Increase specificity without revealing the solution. ${JSON.stringify(q)}`,
      ({ hint }, meta) => {
        show({ text: hint, meta })
        update({ ...r, hints: r.hints + 1, hint: { text: hint, meta } })
      }
    )
  }
  return (
    <div className="stack exercise">
      <h3>
        <Notation text={q.text} />
      </h3>
      {q.type === 'question' && <VisualsPanel figure={q.figure} table={q.table} />}
      {!marked && !pending && !revealed && (
        <>
          <label>
            Confidence · {confidence}/5
            <input
              type="range"
              min={1}
              max={5}
              value={confidence}
              onChange={(e) => rate(+e.target.value)}
            />
          </label>
          {q.type === 'multiple_choice' ? (
            q.options.map((o, i) => (
              <button
                className="outline option"
                key={i}
                disabled={job.busy}
                onClick={() => mark(score(q, i), o)}
              >
                {String.fromCharCode(65 + i)} · <Notation text={o} />
              </button>
            ))
          ) : (
            <>
              <textarea
                aria-label="Your answer"
                placeholder="Try in your own words…"
                value={draft}
                onChange={(e) => write(e.target.value)}
              />
              {'rubric' in q && ok ? (
                <button
                  className="primary"
                  disabled={!draft.trim() || job.busy}
                  onClick={() =>
                    job.ask(
                      'evaluation',
                      evaluation,
                      'Assess against each rubric criterion. Return a proposed mark for human review. ' +
                        JSON.stringify({ q, response: draft }),
                      (feedback, feedbackMeta) =>
                        update({ ...r, response: draft, feedback, feedbackMeta })
                    )
                  }
                >
                  Evaluate with Gemini
                </button>
              ) : (
                <button
                  className="outline"
                  disabled={!draft.trim()}
                  onClick={() => {
                    reveal(true)
                    update({ ...r, response: draft })
                  }}
                >
                  Check answer
                </button>
              )}
            </>
          )}
        </>
      )}
      {r.feedback && (
        <div className="stack">
          <strong>Proposed mark · {r.feedback.correct ? 'Correct' : 'Needs review'}</strong>
          {r.feedbackMeta && <Tag meta={r.feedbackMeta} />}
          {(
            [
              ['Met', r.feedback.criteriaMet],
              ['Gaps', r.feedback.gaps],
              ['Misconceptions', r.feedback.misconceptions],
            ] as const
          ).map(([k, items]) => (
            <div key={k}>
              {k} · <Notation text={items.join(' / ') || 'None flagged'} />
            </div>
          ))}
          <p>
            <Notation text={r.feedback.followUp} />
          </p>
          <p>
            <Notation text={r.feedback.confidenceGuidance} />
          </p>
          {pending && (
            <div className="row">
              <button className="primary" onClick={() => mark(r.feedback!.correct)}>
                Confirm mark
              </button>
              <button onClick={() => mark(!r.feedback!.correct)}>Override mark</button>
            </div>
          )}
        </div>
      )}
      {hint && (
        <aside>
          {hint.meta && <Tag meta={hint.meta} />}
          <Notation text={hint.text} />
        </aside>
      )}
      {marked && (
        <strong role="status">
          {r.correct ? 'Correct' : 'Incorrect'} · {r.response}
        </strong>
      )}
      {revealed && (
        <div className="solution">
          <strong>Solution</strong>
          <p>
            {q.type === 'multiple_choice' ? (
              <Notation text={q.options[q.correctIndex] + ' — '} />
            ) : (
              ''
            )}
            <Notation text={q.answer} />
          </p>
          {!marked && !pending && (
            <div className="row">
              <button className="outline" onClick={() => mark(true)}>
                I got it
              </button>
              <button className="outline" onClick={() => mark(false)}>
                Needs review
              </button>
            </div>
          )}
        </div>
      )}
      {!pending && (
        <div className="row">
          {!r.correct && (
            <button className="outline" disabled={job.busy} onClick={getHint}>
              {r.misses >= 2 ? 'Review prerequisites' : r.hints ? 'Another hint' : 'Give a hint'}
            </button>
          )}
          {!revealed && (
            <button
              onClick={() => {
                reveal(true)
                update({ ...r, response: draft, hints: r.hints + 1 })
              }}
            >
              Reveal solution
            </button>
          )}
          {marked && !r.correct && !review && (
            <button
              onClick={() => {
                update({ misses: r.misses, hints: r.hints + 1 })
                write('')
                reveal(false)
                if (q.hints?.[r.hints]) show({ text: q.hints[r.hints] })
              }}
            >
              Try again
            </button>
          )}
          {marked && review && (
            <button className="primary" onClick={() => record?.(r, confidence)}>
              Schedule next review
            </button>
          )}
        </div>
      )}
      {job.status}
    </div>
  )
}
