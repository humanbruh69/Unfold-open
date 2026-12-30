'use client'
import { Notation } from './Notation'
import { VisualsPanel } from './Visuals'
import { useEffect, useRef, useState } from 'react'
import { z } from 'zod'
import { useApp } from '@/lib/store'
import { connected } from '@/lib/ai/models'
import { evaluation, type Block, text } from '@/lib/schemas'
import { score, nextHint, confirmGrade, emptyResult, type Result } from '@/lib/progress'
import { Tag, useJob } from './Job'
export type Question = Extract<Block, { answer: string }>

function retryHint(q: Extract<Question, { type: 'multiple_choice' }>, index: number) {
  const clue = q.hints?.[index]
  // Some generated hints quote the answer. Keep those out of the automatic retry.
  const spoils = [q.answer, q.options[q.correctIndex]].some((answer) =>
    clue?.toLowerCase().includes(answer.toLowerCase())
  )
  return clue && !spoils
    ? clue
    : 'What condition did your choice miss? Check each remaining option against it.'
}

export function Exercise({
  q,
  prior = emptyResult,
  save,
  record,
  reminder,
  review = false,
}: {
  q: Question
  prior?: Result
  save?: (result: Result) => void
  record?: (result: Result, confidence: number) => void
  reminder?: string
  review?: boolean
}) {
  const [r, setResult] = useState(prior),
    [confidence, rate] = useState(prior.confidence ?? 3),
    [request, setRequest] = useState<Result>()
  const job = useJob(),
    ok = connected(useApp((s) => s.tier))
  const { draft = '', ...submitted } = r
  const marked = r.correct !== undefined
  const pending = !!r.feedback && !marked
  const retry = !review && !marked && q.type === 'multiple_choice' && r.misses > 0 && !!r.response
  const selfCheck = !marked && !pending && !retry && r.response !== undefined
  const answering = !marked && !pending && !selfCheck
  const localHint = q.hints?.[r.hints] && r.misses < 2
  const assisted = r.misses > 0 || r.hints > 0
  const selfRated = r.feedback
    ? r.correct !== r.feedback.correct
    : q.type !== 'multiple_choice' || !r.response

  const form = useRef<HTMLDivElement>(null)
  const previous = useRef(r)
  useEffect(() => {
    const before = previous.current
    previous.current = r
    if (before === r) return
    // Reveal the new feedback above the fixed phone controls. Typing, resuming
    // an attempt and re-rendering a saved result must leave the scroll alone.
    const selector =
      r.correct !== before.correct && marked
        ? '.answerGiven'
        : r.feedback && !before.feedback
          ? '.answerNote'
          : selfCheck && r.response !== before.response
            ? '.solution'
            : r.hint && r.hint !== before.hint
              ? 'aside.answerNote'
              : ''
    if (!selector) return
    const target = form.current?.querySelector(selector)
    if (target)
      target.scrollIntoView({
        block: target.clientHeight > window.innerHeight - 200 ? 'start' : 'nearest',
      })
  }, [r, marked, selfCheck])

  function update(value: Result) {
    const result = { ...value, confidence }
    setResult(result)
    save?.(result)
    return result
  }
  function finish(value: Result) {
    const result = update(value)
    if (!review) record?.(result, confidence)
  }
  function choose(index: number) {
    if (q.type !== 'multiple_choice') return
    const response = q.options[index]
    const correct = score(q, index)
    // An unfinished retry survives navigation. Only the final decision creates an event.
    if (!review && !correct && !r.misses) {
      update({ response, misses: 1, hints: r.hints + 1, hint: { text: retryHint(q, r.hints) } })
      return
    }
    finish(confirmGrade({ ...r, response }, correct))
  }
  function reveal() {
    if (retry) {
      // The missed attempt was counted when the learner chose it.
      finish({ ...r, correct: false, hints: r.hints + 1 })
    } else {
      update({ ...submitted, response: draft.trim(), hints: r.hints + 1 })
    }
  }
  function revise() {
    // Keep prior practice assisted. Restarting alone doesn't count as a new hint.
    update({
      misses: r.misses + Number(pending && !r.feedback?.correct),
      hints: pending ? Math.max(1, r.hints) : r.hints,
      ...(pending && { draft: r.response }),
    })
  }
  function getHint() {
    const local = q.hints?.[r.hints]
    if (local && r.misses < 2) {
      update({ ...r, hints: r.hints + 1, hint: { text: local } })
      return
    }
    setRequest(r)
    job.ask(
      'hint',
      z.object({ hint: text }),
      `Give a ${nextHint(r)}. Hint number ${r.hints + 1}. Ask one guiding question about the rule or assumption to check. Never reveal the solution. ${JSON.stringify({ q, previousChoice: r.response })}`,
      ({ hint }, meta) => {
        update({ ...r, hints: r.hints + 1, hint: { text: hint, meta } })
      }
    )
  }
  function evaluate() {
    setRequest(r)
    job.ask(
      'evaluation',
      evaluation,
      'Assess against each rubric criterion. Return a proposed mark for human review. Identify the specific reasoning that works or breaks down. Ask one short follow-up question that helps the learner revise without giving the answer. ' +
        JSON.stringify({ q, response: draft }),
      (feedback, feedbackMeta) => {
        update({ ...submitted, response: draft, feedback, feedbackMeta })
      }
    )
  }

  return (
    <div className="stack exercise" ref={form}>
      <h3>
        <Notation text={q.text} />
      </h3>
      {q.type === 'question' && <VisualsPanel figure={q.figure} table={q.table} />}
      {answering && (
        <>
          <label className="answerConfidence">
            Confidence · {confidence}/5
            <input
              type="range"
              min={1}
              max={5}
              value={confidence}
              disabled={job.busy}
              onChange={(e) => rate(+e.target.value)}
            />
          </label>
          {q.type === 'multiple_choice' ? (
            <div className="answerChoices">
              {q.options.map((o, i) => {
                const missed = retry && r.response === o && i !== q.correctIndex
                return (
                  <button
                    className="outline option"
                    key={i}
                    disabled={job.busy || missed}
                    data-missed={missed}
                    onClick={() => choose(i)}
                  >
                    <span className="mono">{String.fromCharCode(65 + i)} · </span>
                    <span>
                      <Notation text={o} />
                    </span>
                    {missed && <span className="mono">Missed</span>}
                  </button>
                )
              })}
            </div>
          ) : (
            <>
              <textarea
                aria-label="Your answer"
                placeholder={
                  q.type === 'prediction'
                    ? 'What will happen? Explain why…'
                    : 'Explain your reasoning in your own words…'
                }
                value={draft}
                disabled={job.busy}
                onChange={(e) => update({ ...r, draft: e.target.value })}
              />
              <div className="row">
                {'rubric' in q && ok && (
                  <button
                    className="primary"
                    disabled={!draft.trim() || job.busy}
                    onClick={evaluate}
                  >
                    Evaluate with Gemini
                  </button>
                )}
                <button
                  className="outline"
                  disabled={!draft.trim() || job.busy}
                  onClick={() => update({ ...submitted, response: draft.trim() })}
                >
                  Check answer
                </button>
              </div>
            </>
          )}
          {r.hint && (
            <aside className="answerNote" role="status">
              <strong className="mono">{retry ? 'Try again' : 'Hint'}</strong>
              <p>
                <Notation text={r.hint.text} />
              </p>
              {r.hint.meta && <Tag meta={r.hint.meta} />}
            </aside>
          )}
          {reminder && assisted && (
            <details className="answerNote">
              <summary>Revisit the explanation</summary>
              <Notation text={reminder} markdown />
            </details>
          )}
          <div className="row answerActions">
            {(ok || localHint) && (
              <button className="outline" disabled={job.busy} onClick={getHint}>
                {r.misses >= 2 ? 'Review prerequisites' : r.hints ? 'Another hint' : 'Give a hint'}
                {!localHint && ' · Engine'}
              </button>
            )}
            <button disabled={job.busy} onClick={reveal}>
              Reveal solution
            </button>
          </div>
        </>
      )}

      {(pending || selfCheck) && r.response && (
        <div className="answerGiven">
          <strong className="mono">Your answer</strong>
          <p>
            <Notation text={r.response} />
          </p>
        </div>
      )}
      {r.feedback && (
        <div className="answerNote">
          <strong>Proposed mark · {r.feedback.correct ? 'Correct' : 'Needs review'}</strong>
          {(
            [
              ['What works', r.feedback.criteriaMet],
              ['What’s missing', r.feedback.gaps],
              ['Check this assumption', r.feedback.misconceptions],
            ] as const
          ).map(
            ([k, items]) =>
              items.length > 0 && (
                <div key={k}>
                  <strong className="mono">{k}</strong>
                  {items.map((item, index) => (
                    <p key={index}>
                      <Notation text={item} />
                    </p>
                  ))}
                </div>
              )
          )}
          <p>
            <Notation text={r.feedback.followUp} />
          </p>
          <p>
            <Notation text={r.feedback.confidenceGuidance} />
          </p>
          {r.feedbackMeta && <Tag meta={r.feedbackMeta} />}
          {pending && (
            <div className="row answerActions">
              {!review && (
                <button className="outline" onClick={revise}>
                  Revise answer
                </button>
              )}
              <button
                className="primary"
                onClick={() => finish(confirmGrade(r, r.feedback!.correct))}
              >
                Confirm mark
              </button>
              <button onClick={() => finish(confirmGrade(r, !r.feedback!.correct))}>
                Override mark
              </button>
            </div>
          )}
        </div>
      )}
      {marked && (
        <div role="status" className="answerGiven">
          {selfRated && <span className="mono">Self-assessed</span>}
          <strong>
            {selfRated
              ? r.correct
                ? 'I got it'
                : 'Needs review'
              : r.correct
                ? 'Correct'
                : 'Incorrect'}
            {r.response && (
              <>
                {' '}
                · <Notation text={r.response} />
              </>
            )}
          </strong>
          {r.correct && assisted && (
            <p className="mono">{r.misses ? 'Corrected on retry' : 'With help'}</p>
          )}
        </div>
      )}
      {(marked || selfCheck) && (
        <div className="solution answerNote">
          <strong className="mono">Solution</strong>
          {q.type === 'multiple_choice' && (!r.correct || !r.response) && (
            <strong>
              <Notation text={q.options[q.correctIndex]} />
            </strong>
          )}
          <p>
            <Notation text={q.answer} />
          </p>
          {selfCheck && (
            <>
              {'rubric' in q && (
                <fieldset className="reasoningList">
                  <legend className="mono">Check your reasoning</legend>
                  <ul>
                    {q.rubric.map((item, i) => (
                      <li key={i}>
                        <label>
                          <input type="checkbox" />
                          <span>
                            <Notation text={item} />
                          </span>
                        </label>
                      </li>
                    ))}
                  </ul>
                </fieldset>
              )}
              <p className="answerPrompt">
                {r.response && q.type !== 'flashcard'
                  ? 'Did your reasoning explain why the answer works?'
                  : 'Could you explain this again from memory?'}
              </p>
              <div className="row">
                <button className="outline" onClick={() => finish(confirmGrade(r, true))}>
                  I got it
                </button>
                <button className="outline" onClick={() => finish(confirmGrade(r, false))}>
                  Needs review
                </button>
              </div>
            </>
          )}
        </div>
      )}
      {marked && review && (
        <button className="primary" onClick={() => record?.(r, confidence)}>
          Schedule next review
        </button>
      )}
      {marked && (!r.correct || assisted) && !review && (
        <button className="outline" onClick={revise}>
          {r.correct ? 'Practice again' : 'Try again'}
        </button>
      )}
      {(job.busy || request === r) && job.status}
    </div>
  )
}
