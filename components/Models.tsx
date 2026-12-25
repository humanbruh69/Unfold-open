'use client'
import { useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  Eye,
  EyeOff,
  KeyRound,
  LockKeyhole,
  MoveUpRight,
  Info,
  Check,
  Brain,
  CircleHelp,
} from 'lucide-react'
import { useApp, set, openDrawer, pref, restrict, key, storeKey } from '@/lib/store'
import { validate, probe, wipe, billing } from '@/lib/ai/client'
import {
  paid,
  connected,
  transition,
  MODEL_REGISTRY,
  model,
  resolveThinkingLevel,
  thinking,
  type Mode,
} from '@/lib/ai/models'
import { modes } from '@/lib/ai/skills'
import { useJob } from './Job'
export function Badge() {
  const { p, tier } = useApp()
  const ok = connected(tier)
  const status = paid(tier)
    ? 'Gemini paid'
    : ok
      ? 'Gemini free'
      : tier === 'validating'
        ? 'Starting…'
        : tier === 'invalid'
          ? 'Fix engine'
          : 'Add engine'
  const engine = model(p.symbol)
  const name = p.auto && paid(tier) ? 'Auto' : engine.name
  return (
    <button
      className="badge mono"
      aria-haspopup="dialog"
      aria-label={status + ' · Engine and thinking mode · ' + name + ' · ' + p.thinking}
      title={status + ' · Change engine and thinking mode'}
      onClick={() => openDrawer(ok ? 'models' : 'key')}
    >
      <span className={ok ? 'online' : ''} />
      {ok ? (
        <strong className="engineSummary">
          {name}
          <b>
            <Brain size={14} />
            {p.thinking}
          </b>
        </strong>
      ) : (
        <strong className="engineSetup">
          {status}
          <small>
            {name} · {p.thinking}
          </small>
        </strong>
      )}
      <ChevronDown size={14} />
    </button>
  )
}

const modeHint: Record<Mode, string> = {
  Reflex: 'Get the main idea in a few lines.',
  Standard: 'Get a structured explanation, an analogy and a quick check.',
  Deep: 'Work through the reasoning and equations step by step.',
  Overthink: 'Check assumptions, exceptions and possible mistakes.',
  Dialectic: 'Compare the strongest arguments on both sides.',
  Research: 'Examine the evidence, its limits and open questions. No web search.',
  Adaptive: 'Adjust depth as you answer questions and use hints.',
}

function ThinkingPicker() {
  const { p, adaptive } = useApp()
  const engine = model(p.symbol)
  const resolution = resolveThinkingLevel(engine.modelId || p.custom, p.thinking, adaptive)
  return (
    <div className="engineField">
      <label>
        <span>
          <Brain size={16} /> Thinking mode
        </span>
        <select
          aria-label="Thinking mode"
          value={p.thinking}
          onChange={(e) => pref({ thinking: e.target.value as Mode })}
        >
          {Object.keys(thinking).map((mode) => (
            <option key={mode}>{mode}</option>
          ))}
        </select>
      </label>
      <small>{modeHint[p.thinking]}</small>
      {resolution.clamped && (
        <small>
          This engine uses {resolution.level} instead of {resolution.target} reasoning.
        </small>
      )}
      {['high', 'xhigh'].includes(resolution.target) && (
        <small>Deeper reasoning can take longer and cost more.</small>
      )}
    </div>
  )
}

export function EngineControls() {
  const { p, tier, models, drawer } = useApp()
  const engine = model(p.symbol)
  const id = engine.modelId || p.custom
  const automatic = p.auto && paid(tier)
  const ok = connected(tier)
  return (
    <div className="stack engineControls">
      <div className="engineField">
        <label>
          <span>
            Engine{' '}
            {ok && <small className="mono">{paid(tier) ? 'Gemini paid' : 'Gemini free'}</small>}
          </span>
          <select
            aria-label="Engine"
            value={p.symbol}
            onChange={(e) => {
              const next = model(e.target.value)
              if (next.tier === 'paid' && !paid(tier)) {
                openDrawer('locked')
                return
              }
              pref({ symbol: next.symbol })
            }}
          >
            {(['free', 'paid'] as const).map((group) => (
              <optgroup key={group} label={group === 'free' ? 'Free' : 'Paid'}>
                {MODEL_REGISTRY.filter((m) => m.tier === group).map((m) => (
                  <option key={m.symbol} value={m.symbol} disabled={!ok && m.tier === 'paid'}>
                    {m.name} · {m.profile}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        {engine.symbol === 'U' && paid(tier) ? (
          <>
            <input
              aria-label="Custom engine ID"
              list="quickEngineIds"
              placeholder="gemini-…"
              value={p.custom}
              onChange={(e) => pref({ custom: e.target.value.trim() })}
            />
            <datalist id="quickEngineIds">
              {Object.keys(models)
                .filter((key) => key.startsWith('gemini-'))
                .map((key) => (
                  <option key={key}>{key}</option>
                ))}
            </datalist>
          </>
        ) : (
          <small>{id}</small>
        )}
        {engine.symbol === 'U' && !/^gemini-[\w.-]+$/.test(id) && (
          <small role="status">Enter a valid Gemini engine ID before generating.</small>
        )}
        {ok && id && !models[id] && (
          <small role="status">Your key didn’t list this engine. It may be unavailable.</small>
        )}
        {automatic && (
          <label>
            <input type="checkbox" checked onChange={() => pref({ auto: false })} />
            Auto-routing may override this engine.
          </label>
        )}
      </div>
      <ThinkingPicker />
      {!ok && drawer === 'models' && (
        <button className="primary" onClick={() => openDrawer('key')}>
          Add engine <ArrowRight size={17} />
        </button>
      )}
      {ok && (
        <div className="between">
          <button className="outline" onClick={() => openDrawer('key')}>
            <KeyRound size={16} /> Manage key
          </button>
          <button className="primary" onClick={() => openDrawer('')}>
            Done <Check size={17} />
          </button>
        </div>
      )}
    </div>
  )
}
export function KeyForm() {
  const { remember, tier, notice, ready } = useApp()
  const [value, input] = useState(''),
    [visible, show] = useState(false)
  const ok = connected(tier)

  const [privacy, togglePrivacy] = useState(false)
  return (
    <form
      className="keyForm"
      onSubmit={async (e) => {
        e.preventDefault()
        await validate(value, remember)
        input('')
        show(false)
      }}
    >
      <div className="between">
        <h2>
          <KeyRound size={24} strokeWidth={2.2} />
          {ok ? 'Replace engine key' : 'Add a key to start the engine'}
        </h2>
        <a
          className="getKey"
          href="https://aistudio.google.com/apikey"
          target="_blank"
          rel="noreferrer"
        >
          Get Gemini key <ArrowUpRight size={16} />
        </a>
      </div>
      <div className="keyEntry">
        <div className="mask">
          <input
            aria-label="Gemini API key"
            value={value}
            type={visible ? 'text' : 'password'}
            placeholder="Gemini API key"
            autoComplete="off"
            spellCheck={false}
            required
            onChange={(e) => input(e.target.value)}
          />
          <button
            type="button"
            aria-label={visible ? 'Hide key' : 'Show key'}
            onClick={() => show(!visible)}
          >
            {visible ? <EyeOff /> : <Eye />}
          </button>
        </div>
        <button className="primary" disabled={!ready || tier === 'validating'}>
          {tier === 'validating' ? 'Starting…' : ok ? 'Update engine' : 'Start engine'}{' '}
          <ArrowRight size={20} />
        </button>
      </div>
      <div className="row storage">
        {['Session only', 'Remember in browser'].map((s, i) => (
          <label key={s}>
            <input
              type="radio"
              name="key-storage"
              disabled={tier === 'validating'}
              checked={remember === !!i}
              onChange={() => {
                if (ok) storeKey(key(), !!i)
                else set({ remember: !!i })
              }}
            />
            {s}
          </label>
        ))}
        <button
          type="button"
          aria-label="Key privacy and storage"
          aria-expanded={privacy}
          onClick={() => togglePrivacy(!privacy)}
        >
          <Info size={15} />
        </button>
      </div>
      {privacy && <Privacy />}
      {remember && (
        <small>
          Your key stays in this browser after you close the tab. Choose Session only on shared
          devices.
        </small>
      )}
      {!ok && key() && (
        <button type="button" onClick={wipe}>
          Wipe stored key
        </button>
      )}
      {ok && (
        <div className="row">
          <button type="button" onClick={() => input(key())}>
            Load current key
          </button>
          <button type="button" onClick={() => validate(key(), remember)}>
            Refresh engines
          </button>
          <button
            type="button"
            onClick={() => {
              wipe()
              input('')
            }}
          >
            Wipe key
          </button>
        </div>
      )}
      {notice && <p role="status">{notice}</p>}
    </form>
  )
}
export function Privacy() {
  return (
    <div className="fine">
      Your browser sends requests directly to Google. Free-tier inputs and outputs may be used to
      improve Google’s AI. Billing-enabled projects use Google’s paid data terms. Avoid sensitive
      data. Session keys expire with this tab. Remembered keys persist on this device.
    </div>
  )
}
export function Billing() {
  const { tier } = useApp(),
    job = useJob()
  return (
    <div className="stack">
      <span className="mono">Key status / {tier}</span>
      <p>
        Google’s engine list does not report billing status. Verification sends a one-token output
        test to gemini-4-neon and may incur a small charge.
      </p>
      <div className="row">
        <button className="outline" disabled={job.busy} onClick={() => job.run(probe)}>
          Verify Paid Access
        </button>
        <a href={billing} target="_blank" rel="noreferrer">
          Billing guide →
        </a>
      </div>
      {job.status}
      <label>
        <input
          type="checkbox"
          checked={paid(tier)}
          onChange={(e) => {
            if (!connected(tier)) {
              openDrawer('key')
              return
            }
            set({ tier: transition(e.target.checked ? 'declare' : 'deny'), notice: '' })
            restrict()
          }}
        />{' '}
        I have billing enabled on this key
      </label>
    </div>
  )
}
export function Locked() {
  const tier = useApp((s) => s.tier)
  if (paid(tier))
    return (
      <div className="stack">
        <h2>Paid engines unlocked</h2>
        <button className="outline" onClick={() => openDrawer('models')}>
          Select an engine →
        </button>
        <Billing />
      </div>
    )
  return (
    <div className="stack">
      <LockKeyhole />
      <h2>Requires a billing-enabled Gemini API key</h2>
      <div className="row">
        {['He', 'H'].map((s) => (
          <button
            key={s}
            className="outline"
            onClick={() => {
              pref({ symbol: s })
              openDrawer('')
            }}
          >
            Use {model(s).name}
          </button>
        ))}
      </div>
      <Billing />
    </div>
  )
}
export function Ladder({ full = false }: { full?: boolean }) {
  const { p, tier, models, drawer } = useApp()
  function choose(m: (typeof MODEL_REGISTRY)[number]) {
    if (m.tier === 'paid' && !paid(tier)) {
      openDrawer('locked')
      return
    }
    if (m.symbol === 'U' && !p.custom) {
      if (!full) openDrawer('models')
      document.getElementById('custom')?.focus()
      return
    }
    pref({ symbol: m.symbol })
    if (drawer === 'models') openDrawer('')
  }
  return (
    <div className={full ? 'stack matrix' : 'ladder'}>
      {!full && (
        <button className="between mono ladderHeader" onClick={() => openDrawer('models')}>
          Engines
          <MoveUpRight size={16} />
        </button>
      )}
      <div className="tiers">
        {['free', 'paid'].map((t) => (
          <div key={t} className="tier">
            <div className="mono">
              {t === 'paid' && !paid(tier) && <LockKeyhole size={12} />}
              {t}
            </div>
            <div className="tiles">
              {MODEL_REGISTRY.filter((m) => m.tier === t).map((m) => (
                <button
                  key={m.symbol}
                  className={
                    'tile ' +
                    (p.symbol === m.symbol ? 'selected ' : '') +
                    (m.tier === 'paid' && !paid(tier) ? 'locked' : '')
                  }
                  title={m.name + ' · ' + (m.modelId || 'Custom')}
                  onClick={() => choose(m)}
                  aria-label={m.name + ' ' + m.tier}
                >
                  <span>{m.atomic}</span>
                  {m.symbol}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      {full && (
        <>
          <label className="stack">
            Custom engine ID
            <input
              id="custom"
              disabled={!paid(tier)}
              list="ids"
              placeholder="gemini-…"
              value={p.custom}
              onChange={(e) => pref({ custom: e.target.value.trim() })}
            />
          </label>
          <datalist id="ids">
            {Object.keys(models)
              .filter((id) => id.startsWith('gemini-'))
              .map((id) => (
                <option key={id}>{id}</option>
              ))}
          </datalist>
          <small>
            Choose a text engine, then select U. Limits are input / output tokens reported for your
            key. Check compatibility with Google before generating.
          </small>
          {MODEL_REGISTRY.map((m) => {
            const id = m.modelId || p.custom,
              cap = models[id]
            return (
              <button key={m.symbol} className="modelRow" onClick={() => choose(m)}>
                <strong>
                  {m.symbol} · {m.name} {p.symbol === m.symbol && <Check size={16} />}
                </strong>
                <div>
                  {id || 'Custom ID'} ·{' '}
                  {m.classification === 'unfold_ui_alias' ? 'UNFOLD alias' : 'Gemini engine'}
                </div>
                <div>
                  {m.profile} / {m.description}
                </div>
                <small>
                  {m.supportedThinkingLevels.join(' · ')} (default {m.defaultThinkingLevel})<br />
                  {cap
                    ? [cap.input ?? '?', cap.output ?? '?'].join(' / ')
                    : 'Limits unavailable'} · {m.pricing}
                </small>
              </button>
            )
          })}
        </>
      )}
    </div>
  )
}
const styles: Record<string, string> = {
  'First Principles': 'From basics',
  Feynman: 'Plain language',
  Visual: 'Visual',
  Exam: 'Practice questions',
}
export function Modes({
  showDuration = true,
  advanced = false,
}: {
  showDuration?: boolean
  advanced?: boolean
}) {
  const { p } = useApp()
  const l = modes.find((m) => m.name === p.learning) ?? modes[0]
  const choices = advanced
    ? modes
    : modes.filter((mode) => Object.hasOwn(styles, mode.name) || mode.name === l.name)
  return (
    <div className="modes stack">
      <div className="row">
        <label className="pick">
          Style
          <select
            aria-label="Learning mode"
            value={p.learning}
            onChange={(e) => pref({ learning: e.target.value })}
          >
            {choices.map((mode) => (
              <option key={mode.name} value={mode.name}>
                {advanced ? mode.name : (styles[mode.name] ?? mode.name)}
              </option>
            ))}
          </select>
        </label>
        {showDuration && (
          <label className="pick">
            Length
            <select
              aria-label="Session duration"
              value={p.minutes}
              onChange={(e) => pref({ minutes: +e.target.value })}
            >
              {[5, 10, 15, 30, 45, 60].map((n) => (
                <option key={n} value={n}>
                  {n} min
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <small>
        {l.name === 'First Principles'
          ? 'Start with the basic facts, then build the explanation one step at a time.'
          : l.description + ' ' + l.progression}
      </small>
      {advanced && <ThinkingPicker />}
    </div>
  )
}
export function KeyCenter({ quick = false }: { quick?: boolean }) {
  const tier = useApp((s) => s.tier)
  return (
    <div className="stack">
      {quick && !connected(tier) && <EngineControls />}
      <KeyForm />
      <Privacy />
      <hr />
      <Billing />
      {(!quick || connected(tier)) && (
        <button className="outline" onClick={() => openDrawer('models')}>
          <CircleHelp size={17} /> Engine and thinking mode
        </button>
      )}
    </div>
  )
}
