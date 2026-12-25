'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useLiveQuery } from 'dexie-react-hooks'
import { z } from 'zod'
import { Scan } from 'lucide-react'
import { Drawer } from './Shell'
import { db } from '@/lib/db'
import { type Meta, text } from '@/lib/schemas'
import { Tag, useJob } from './Job'
import { connected } from '@/lib/ai/models'
import { useApp } from '@/lib/store'
const regions = [
  ['Frontal lobe', 24, 39],
  ['Parietal lobe', 55, 26],
  ['Occipital lobe', 80, 49],
  ['Temporal lobe', 43, 56],
  ['Cerebellum', 70, 70],
  ['Brainstem', 58, 80],
] as const
export function Regions() {
  const [selected, select] = useState<number>(),
    [hover, point] = useState<number>()
  return (
    <>
      {regions.map(([name, left, top], i) => (
        <button
          key={name}
          aria-label={name}
          className="pin"
          style={{ left: left + '%', top: top + '%' }}
          onMouseEnter={() => point(i)}
          onFocus={() => point(i)}
          onBlur={() => point(undefined)}
          onMouseLeave={() => point(undefined)}
          onClick={() => select(i)}
        >
          <span />
        </button>
      ))}
      <figcaption className="mono">
        Fig. 01 <span />
        {hover === undefined ? 'Human brain' : regions[hover][0]}
      </figcaption>
      <button className="exploreBrain mono" onClick={() => select(0)}>
        <Scan size={16} /> Explore
      </button>
      {selected !== undefined && (
        <Drawer title="Human brain / lateral view" close={() => select(undefined)}>
          <section className="stack regionPlate">
            <div className="brainMap">
              <img src="/brain.png" alt="Brain viewed from the left" />
              {regions.map(([name, x, y], i) => (
                <button
                  key={name}
                  className="pin"
                  aria-pressed={selected === i}
                  aria-label={name}
                  onClick={() => select(i)}
                  style={{ left: (x - 8) / 0.84 + '%', top: (y - 9) / 0.8 + '%' }}
                >
                  <span />
                </button>
              ))}
            </div>
            <div className="row">
              {regions.map(([name], i) => (
                <button
                  key={name}
                  className={i === selected ? 'active' : ''}
                  onClick={() => select(i)}
                >
                  {name}
                </button>
              ))}
            </div>
            <hr />
            <Region key={selected} index={selected} />
          </section>
        </Drawer>
      )}
    </>
  )
}
function Region({ index }: { index: number }) {
  const name = regions[index][0],
    job = useJob(),
    ok = connected(useApp((s) => s.tier))
  const info = useLiveQuery(() => db.settings.get('anatomy.' + name), [name]) as
    { summary: string; question: string; meta: Meta } | undefined
  return (
    <>
      <span className="mono">Region 0{index + 1} / 06</span>
      <h2>{name}</h2>
      {info && (
        <>
          <Tag meta={info.meta} />
          <p>{info.summary}</p>
          <blockquote>{info.question}</blockquote>
        </>
      )}
      <div className="row">
        <button
          className="primary"
          disabled={job.busy}
          onClick={() =>
            job.ask(
              'anatomy',
              z.object({ summary: text, question: text }),
              'Explain the ' +
                name +
                ' in the human brain in under 80 words. Describe an everyday example, interactions with other regions and an important limitation. Include one open question.',
              (d, meta) => db.settings.put({ ...d, meta }, 'anatomy.' + name)
            )
          }
        >
          {ok ? (info ? 'Refresh explanation' : 'Explain with Gemini') : 'Add engine'}
        </button>
        <Link
          href={
            '/learn?topic=' +
            encodeURIComponent(info?.question ?? 'The ' + name + ' in the human brain')
          }
        >
          Study this region →
        </Link>
      </div>
      {job.status}
    </>
  )
}
