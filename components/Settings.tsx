'use client'
import { Install } from './Install'
import { useState } from 'react'
import { useApp, pref, defaults, themes, download } from '@/lib/store'
import { model, paid } from '@/lib/ai/models'
import { KeyCenter, Ladder, Modes } from './Models'
export function Settings() {
  const { p, tier } = useApp()
  const [intervals, edit] = useState(p.intervals.join(', ')),
    id = model(p.symbol).modelId || p.custom
  const rates = p.rates[id] ?? []
  return (
    <div className="page">
      <h1>
        Settings<i>.</i>
      </h1>
      <Install />
      <div className="columns">
        <section className="stack">
          <h2>Engine room</h2>
          <KeyCenter />
          <hr />
          <h3>Lesson defaults</h3>
          <Modes advanced />
          <label>
            <input
              type="checkbox"
              checked={p.thoughts}
              onChange={() => pref({ thoughts: !p.thoughts })}
            />
            Show thought summaries
          </label>
          <small>
            Only when returned by Google. Thinking tokens count toward maxOutputTokens and are
            billed at the output rate.
          </small>
          <label>
            <input
              type="checkbox"
              disabled={!paid(tier)}
              checked={p.auto && paid(tier)}
              onChange={() => pref({ auto: !p.auto })}
            />{' '}
            Auto-route by task · paid
          </label>
          <h3>Reference pricing / {id}</h3>
          <small>
            USD per million tokens. Check AI Studio for current rates. Changes apply to new calls.
          </small>
          {['Input', 'Output'].map((s, i) => (
            <label key={s}>
              {s}
              <input
                type="number"
                step=".001"
                min={0}
                value={rates[i] ?? ''}
                onChange={(e) => {
                  const next = rates.slice()
                  if (e.target.value === '') delete next[i]
                  else next[i] = Math.max(+e.target.value, 0)
                  pref({ rates: { ...p.rates, [id]: next } })
                }}
              />
            </label>
          ))}
          <hr />
          <h2>Reading preferences</h2>
          <div className="row">
            {themes.map((theme) => (
              <button
                className={theme === p.theme ? 'primary' : 'outline'}
                key={theme}
                onClick={() => pref({ theme })}
              >
                {theme}
              </button>
            ))}
          </div>
          {(
            [
              ['motion', 'Reduced motion'],
              ['contrast', 'High contrast'],
              ['clean', 'Clean language'],
              ['focus', 'Focus mode'],
            ] as const
          ).map(([key, label]) => (
            <label key={key}>
              <input type="checkbox" checked={p[key]} onChange={() => pref({ [key]: !p[key] })} />
              {label}
            </label>
          ))}
          {(
            [
              ['font', 'Font size', 16, 28],
              ['width', 'Reading width', 440, 900],
              ['intensity', 'Dithering', 0, 100],
            ] as const
          ).map(([key, label, min, max]) => (
            <label key={key}>
              {label}{' '}
              <input
                type="range"
                min={min}
                max={max}
                value={p[key]}
                onChange={(e) => pref({ [key]: +e.target.value })}
              />{' '}
              {p[key]}
            </label>
          ))}
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault()
              const days = intervals.split(',').map(Number)
              if (days.every((d, i) => d > 0 && d <= 3650 && (!i || d > days[i - 1])))
                pref({ intervals: days })
              else alert('Enter increasing intervals in days, separated by commas.')
            }}
          >
            <label>
              Review intervals in days
              <input value={intervals} onChange={(e) => edit(e.target.value)} />
            </label>
            <button className="outline">Save schedule</button>
            <small>Current schedule · {p.intervals.join(' → ')}</small>
          </form>
          <div className="row">
            <button onClick={() => download('settings.json', p)}>Export settings</button>
            <button
              onClick={() => {
                if (confirm('Reset preferences? Your key and library will stay.')) {
                  pref(defaults)
                  edit(defaults.intervals.join(', '))
                }
              }}
            >
              Reset settings
            </button>
          </div>
        </section>
        <section className="stack">
          <h2>Engines</h2>
          <Ladder full />
        </section>
      </div>
    </div>
  )
}
