'use client'
import { sourcePrompt } from '@/lib/sources'
import { Sources, useSources } from './Sources'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  ArrowRight,
  ArrowUpRight,
  PanelsTopLeft,
  Plus,
  Trash2,
  ArrowLeft,
  Sparkles,
} from 'lucide-react'
import { db, uid, sanitize } from '@/lib/db'
import { connected, model, labModels } from '@/lib/ai/models'
import { openDrawer, useApp, key, set } from '@/lib/store'
import { type SavedLab } from '@/lib/schemas'
import { labDesign, defaultsFor, builderInstructions } from '@/lib/simulations/studio'
import { Experiment } from './Experiment'
import { Tag, useJob } from './Job'

export function Studio({ id, source }: { id?: string; source?: string }) {
  const initial = useApp((s) => (id ? '' : s.labDraft))
  const labs = useLiveQuery(() => db.labs.orderBy('updated').reverse().toArray())
  const lab = labs?.find((l) => l.id === id)
  if (id && !lab)
    return (
      <div className="page">
        <Link href="/lab">← Lab</Link>
        <h1>{labs ? 'Lab unavailable.' : 'Opening…'}</h1>
        {labs && (
          <p>
            This experiment isn’t saved in this browser. Import your backup in Library to restore
            it.
          </p>
        )}
      </div>
    )
  return <Builder source={source} key={id} lab={lab} labs={labs ?? []} initial={initial} />
}
function Builder({
  lab,
  labs,
  initial,
  source,
}: {
  source?: string
  lab?: SavedLab
  labs: SavedLab[]
  initial: string
}) {
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [])
  const router = useRouter(),
    job = useJob()
  const [request, write] = useState(initial),
    [dimension, view] = useState('Auto')
  const sources = useSources(request, source)
  const [values, adjust] = useState(() => (lab ? defaultsFor(lab.design) : {}))
  const { tier, models, p, ready } = useApp(),
    ok = connected(tier)
  const [chosen, choose] = useState('')
  const options = labModels(models, tier)
  const preferred = model(p.symbol).modelId || p.custom
  const selected = [chosen, preferred].find((m) => options.includes(m)) ?? options[0]
  const previous = lab?.previous && labs.find((l) => l.id === lab.previous)
  const changes = lab?.design.controls.some((c) => c.value !== values[c.id])
  const [saveError, report] = useState(false)
  async function saveSettings() {
    if (!lab) return
    try {
      const design = labDesign.parse({
        ...lab.design,
        controls: lab.design.controls.map((c) => ({ ...c, value: values[c.id] })),
      })
      await db.labs.update(lab.id, { design, updated: Date.now() })
      report(false)
    } catch {
      report(true)
    }
  }
  function build() {
    if (!ok) {
      openDrawer('key')
      return
    }
    if (!selected || !request.trim() || job.busy || sources.reading) return
    const prompt = sanitize(request.trim(), key())
    const context = lab ? { previous: lab.design, controls: values } : undefined
    void job.ask(
      'lab design',
      labDesign.refine((d) => dimension === 'Auto' || d.dimension === dimension, {
        message: 'Use the requested ' + dimension + ' view',
      }),
      builderInstructions +
        '\n' +
        (lab
          ? 'Revise the existing lab, preserving unrelated behavior. Use current slider settings when appropriate.'
          : 'Create a new original experiment.') +
        '\nRequested view: ' +
        dimension +
        '\nUser data: ' +
        JSON.stringify({ request: prompt, context }) +
        sourcePrompt(sources.selected, true),
      async (design, meta) => {
        const id = uid()
        await db.labs.add({ id, updated: Date.now(), prompt, design, meta, previous: lab?.id })
        if (!lab) set({ labDraft: '' })
        router.push('/lab/' + id)
      },
      selected
    )
  }
  const composer = (
    <section className="studioComposer">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          build()
        }}
      >
        <label htmlFor="idea">
          {lab ? 'What would you change?' : 'What do you want to build?'}
        </label>
        <textarea
          id="idea"
          rows={lab ? 2 : 4}
          value={request}
          maxLength={2000}
          required={ok}
          disabled={job.busy}
          placeholder={
            lab
              ? 'Describe a change to the model or its controls…'
              : 'Drop a ball from 10 m. Let me dial gravity down to zero and track its speed.'
          }
          onChange={(e) => {
            write(e.target.value)
            if (!lab) set({ labDraft: e.target.value })
          }}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
              e.preventDefault()
              build()
            }
          }}
        />
        <Sources state={sources} scope="lab" busy={job.busy} />
        <div className="studioChoices">
          <div role="group" aria-label="View" className="modelTabs">
            {['Auto', '2D', '3D'].map((v) => (
              <button
                type="button"
                key={v}
                aria-pressed={dimension === v}
                disabled={job.busy}
                onClick={() => view(v)}
              >
                {v}
              </button>
            ))}
          </div>
          <button
            className="primary"
            disabled={
              job.busy ||
              sources.reading ||
              !ready ||
              tier === 'validating' ||
              (ok && (!selected || !request.trim()))
            }
          >
            {job.busy ? 'Assembling…' : !ok ? 'Add engine' : lab ? 'Create revision' : 'Create lab'}{' '}
            <ArrowRight size={17} />
          </button>
        </div>
      </form>
      {ok && selected ? (
        <div className="studioModel">
          <label>
            <Sparkles size={15} />
            <select
              aria-label="Lab engine"
              value={selected}
              disabled={job.busy}
              onChange={(e) => choose(e.target.value)}
            >
              {options.map((id) => (
                <option key={id} value={id}>
                  {id}
                </option>
              ))}
            </select>
          </label>
          <small>Uses your Gemini quota</small>
        </div>
      ) : ok ? (
        <p role="alert">
          No compatible text engine is listed for this key and access level.{' '}
          <Link href="/settings">Check Settings →</Link>
        </p>
      ) : (
        <small>Add a key to start the engine. Run saved labs without a key.</small>
      )}
      {job.status}
    </section>
  )
  return (
    <div className="page studio">
      {lab ? (
        <>
          <div className="between studioBar">
            <Link className="row" href="/lab">
              <ArrowLeft size={17} />
              My labs
            </Link>
            <Link className="outline" href="/lab">
              <Plus size={16} />
              New lab
            </Link>
          </div>
          <div className="labTitle">
            <Tag meta={lab.meta} />
            <h1>
              {lab.design.title}
              <i>.</i>
            </h1>
            <p>{lab.design.description}</p>
          </div>
          <Experiment design={lab.design} values={values} adjust={adjust} />
          <div className="between studioBar">
            <details>
              <summary>Prompt &amp; formulas</summary>
              <p>{lab.prompt}</p>
              <ul>
                {lab.design.controls.map((c) => (
                  <li key={c.id}>
                    {c.label} = {c.id}
                  </li>
                ))}
                {lab.design.variables?.map((v) => (
                  <li key={v.id}>
                    {v.id} = {v.formula}
                  </li>
                ))}
                {lab.design.readings.map((r, i) => (
                  <li key={i}>
                    {r.label} = {r.formula}
                  </li>
                ))}
              </ul>
              <small>Gemini generated this model. Check the assumptions and results.</small>
            </details>
            {changes ? (
              <button className="outline" onClick={saveSettings}>
                Save settings
              </button>
            ) : (
              <small>Saved on this device</small>
            )}
          </div>
          {saveError && (
            <p role="alert">
              Couldn’t save these settings. Check the model range and available storage.
            </p>
          )}
          {composer}
          {previous && (
            <Link className="row" href={'/lab/' + previous.id}>
              <ArrowLeft size={16} />
              Previous version · {previous.design.title}
            </Link>
          )}
        </>
      ) : (
        <>
          <div className="between studioHead">
            <h1>
              Lab<i>.</i>
            </h1>
            <Link className="outline" href="/lab/tools">
              <PanelsTopLeft size={17} />
              Pre-made previews
            </Link>
          </div>
          <p>
            Pick a law of physics. Mess with it. Describe an experiment and put your prediction to
            the test.
          </p>
          {composer}
          {labs.length > 0 && (
            <section className="ownLabs">
              <h2>
                My labs <small>{labs.length}</small>
              </h2>
              {labs.map((item) => (
                <div className="ownLab" key={item.id}>
                  <Link href={'/lab/' + item.id}>
                    <span className="mono">
                      {item.design.dimension}
                      {item.previous ? ' · Revision' : ''}
                    </span>
                    <strong>{item.design.title}</strong>
                    <ArrowUpRight size={19} />
                  </Link>
                  <button
                    aria-label={'Delete ' + item.design.title}
                    onClick={() => {
                      if (confirm('Delete this saved lab from this browser?'))
                        void db.labs.delete(item.id)
                    }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </section>
          )}
        </>
      )}
    </div>
  )
}
