'use client'
import { ArrowRight, Check, CircleDashed, RotateCcw } from 'lucide-react'
import type { Study } from '@/lib/schemas'
import { lessonChecks, nextCheck, purpose } from '@/lib/understanding'
import { Notation } from './Notation'

type Props = { lesson: Study; go: (index: number) => void }
export function Checkpoints({ lesson, go }: Props) {
  const checks = lessonChecks(lesson)
  const first = nextCheck(lesson)
  const answered = checks.filter((c) => c.result?.correct !== undefined)
  const self = checks.filter((c) => c.status === 'Self-checked').length
  if (!checks.length) return null
  return (
    <section className="checkpoints" aria-label="Practice results">
      <div className="between">
        <h3>{first ? 'What to revisit' : 'Practice complete'}</h3>
        <span className="mono">
          {answered.length} / {checks.length} checked
        </span>
      </div>
      <p>
        {first
          ? first.status === 'With help'
            ? 'Try the question again from memory. Recall will bring it back for another pass.'
            : first.status === 'Needs review'
              ? 'Find where your reasoning changed, then try that step again.'
              : 'Answer the open questions to find out what stuck.'
          : 'Give it some time. Try these questions again in Recall without looking at the lesson.'}
      </p>
      {first && (
        <button className="outline fixFirst" onClick={() => go(first.index)}>
          Revisit step {first.index + 1} <ArrowRight size={16} />
        </button>
      )}
      {checks.map(({ key, index, block, status, revisit, result }) => (
        <button key={key} className="checkRow" onClick={() => go(index)}>
          <span className="mono">{String(index + 1).padStart(2, '0')}</span>
          <span>
            <small>{purpose(block, index)}</small>
            <span className="checkQuestion">
              <Notation text={block.text} />
            </span>
          </span>
          <span className="checkStatus">
            {!revisit ? (
              <Check size={16} />
            ) : result?.correct === undefined ? (
              <CircleDashed size={16} />
            ) : (
              <RotateCcw size={15} />
            )}{' '}
            {status}
          </span>
        </button>
      ))}
      {self > 0 && <small>Self-checked answers use your own assessment.</small>}
    </section>
  )
}
