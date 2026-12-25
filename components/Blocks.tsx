'use client'
import type { Block } from '@/lib/schemas'
import { Notation, Formula } from './Notation'
import { VisualsPanel } from './Visuals'
import dynamic from 'next/dynamic'
import { FigureSequence } from './Figures'
import { CurvePanel } from './Curves'
import { Exercise } from './Exercise'
import { type ComponentProps } from 'react'
const Lab = dynamic(() => import('./Lab'), { ssr: false })
type Item<T extends Block['type']> = Extract<Block, { type: T }>
function Text({ text }: { text: string }) {
  return <Notation text={text} markdown />
}
function Heading({ text }: Item<'heading'>) {
  return (
    <h2>
      <Notation text={text} />
    </h2>
  )
}
function Explanation({ text, figure, table }: Item<'explanation'>) {
  return (
    <>
      <Text text={text} />
      <VisualsPanel figure={figure} table={table} />
    </>
  )
}
function Analogy({ text }: Item<'analogy'>) {
  return (
    <blockquote>
      <Text text={text} />
    </blockquote>
  )
}
function Equation({ text, latex }: Item<'equation'>) {
  return (
    <>
      <Formula latex={latex} display />
      <Text text={text} />
    </>
  )
}
function Comparison({ text, rows }: Item<'comparison'>) {
  return (
    <>
      <Text text={text} />
      <dl>
        {rows.map((r, i) => (
          <div className="listItem" key={i}>
            <dt>{r.label}</dt>
            <dd>{r.detail}</dd>
          </div>
        ))}
      </dl>
    </>
  )
}
function Timeline({ text, rows }: Item<'timeline'>) {
  return (
    <>
      <Text text={text} />
      <ol>
        {rows.map((r, i) => (
          <li key={i}>
            <b>{r.label}</b> {r.detail}
          </li>
        ))}
      </ol>
    </>
  )
}
function Simulation(b: Item<'simulation'>) {
  return (
    <>
      <Text text={b.text} />
      <Lab id={b.simulationId} initial={b.initial} />
    </>
  )
}
function Misconception({ text }: Item<'misconception'>) {
  return (
    <aside>
      <Text text={text} />
    </aside>
  )
}
function Experiment({ text }: Item<'experiment'>) {
  return (
    <section>
      <Text text={text} />
    </section>
  )
}
function Counterexample({ text }: Item<'counterexample'>) {
  return (
    <blockquote>
      <Text text={text} />
    </blockquote>
  )
}
function Connection({ text }: Item<'connection'>) {
  return (
    <aside>
      <Text text={text} />
    </aside>
  )
}
function Reflection({ text }: Item<'reflection'>) {
  return (
    <>
      <Text text={text} />
      <small>Record your response in Notes.</small>
    </>
  )
}
function Summary({ text }: Item<'summary'>) {
  return (
    <section>
      <Text text={text} />
    </section>
  )
}
function Source({ text }: Item<'source'>) {
  return (
    <aside>
      Unverified AI reference · Verify independently.
      <Text text={text} />
    </aside>
  )
}
function Uncertainty({ text }: Item<'uncertainty'>) {
  return (
    <aside>
      <Text text={text} />
    </aside>
  )
}
type Props = Omit<ComponentProps<typeof Exercise>, 'q'>
function Prediction({ q, ...p }: Props & { q: Item<'prediction'> }) {
  return <Exercise q={q} {...p} />
}
function Question({ q, ...p }: Props & { q: Item<'question'> }) {
  return <Exercise q={q} {...p} />
}
function MultipleChoice({ q, ...p }: Props & { q: Item<'multiple_choice'> }) {
  return <Exercise q={q} {...p} />
}
function ShortAnswer({ q, ...p }: Props & { q: Item<'short_answer'> }) {
  return <Exercise q={q} {...p} />
}
function TeachBack({ q, ...p }: Props & { q: Item<'teach_back'> }) {
  return <Exercise q={q} {...p} />
}
function Flashcard({ q, ...p }: Props & { q: Item<'flashcard'> }) {
  return <Exercise q={q} {...p} />
}
export function Render({ b, ...p }: Props & { b: Block }) {
  switch (b.type) {
    case 'heading':
      return <Heading {...b} />
    case 'explanation':
      return <Explanation {...b} />
    case 'analogy':
      return <Analogy {...b} />
    case 'equation':
      return <Equation {...b} />
    case 'diagram':
    case 'breakdown':
      return <FigureSequence b={b} prior={p.prior} save={p.save} />
    case 'curve':
      return <CurvePanel example={b} prior={p.prior} save={p.save} />
    case 'comparison':
      return <Comparison {...b} />
    case 'timeline':
      return <Timeline {...b} />
    case 'simulation':
      return <Simulation {...b} />
    case 'misconception':
      return <Misconception {...b} />
    case 'experiment':
      return <Experiment {...b} />
    case 'counterexample':
      return <Counterexample {...b} />
    case 'connection':
      return <Connection {...b} />
    case 'reflection':
      return <Reflection {...b} />
    case 'summary':
      return <Summary {...b} />
    case 'source':
      return <Source {...b} />
    case 'uncertainty':
      return <Uncertainty {...b} />
    case 'prediction':
      return <Prediction q={b} {...p} />
    case 'question':
      return <Question q={b} {...p} />
    case 'multiple_choice':
      return <MultipleChoice q={b} {...p} />
    case 'short_answer':
      return <ShortAnswer q={b} {...p} />
    case 'teach_back':
      return <TeachBack q={b} {...p} />
    case 'flashcard':
      return <Flashcard q={b} {...p} />
  }
}
