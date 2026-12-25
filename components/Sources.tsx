'use client'
import Link from 'next/link'
import { useEffect, useState, useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Paperclip, FileText, ChevronDown, X, Library } from 'lucide-react'
import { excerpts, makeSource, sourceLimit, type Source } from '@/lib/sources'
import { db } from '@/lib/db'
import { documentIndex, importFile, saveDocument } from '@/lib/documents'

type Attachment = Source & { id?: string }
export function useSources(query: string, initial?: string) {
  const [files, setFiles] = useState<Attachment[]>([])
  const [reading, setReading] = useState(!!initial)
  const [error, report] = useState('')
  const selected = useMemo(() => excerpts(files, query), [files, query])
  const full = files.length >= sourceLimit
  useEffect(() => {
    if (!initial) return
    let active = true
    db.documents
      .get(initial)
      .then((file) => {
        if (!active) return
        if (file) setFiles([file])
        else report('This source isn’t saved in this browser.')
      })
      .catch(() => {
        if (active) report('Couldn’t open this source.')
      })
      .finally(() => {
        if (active) setReading(false)
      })
    return () => {
      active = false
    }
  }, [initial])
  function attach(source: Attachment) {
    setFiles((prev) => (prev.length < sourceLimit ? [...prev, source] : prev))
    report('')
  }
  async function read(list: File[]) {
    if (!list.length || reading) return
    if (list.length + files.length > sourceLimit) {
      report('Choose up to three sources in total.')
      return
    }
    setReading(true)
    report('')
    const errors = []
    for (const file of list) {
      try {
        attach(await importFile(file))
      } catch (e) {
        errors.push((e as Error).message)
      }
    }
    report(errors.join(' '))
    setReading(false)
  }
  async function pick(id: string) {
    setReading(true)
    try {
      const file = await db.documents.get(id)
      if (file) attach(file)
      else report('This source was removed from your library.')
    } catch {
      report('Couldn’t open this source.')
    } finally {
      setReading(false)
    }
  }
  async function save(i: number) {
    setReading(true)
    report('')
    try {
      const file = await saveDocument(files[i])
      setFiles((prev) => prev.map((f, j) => (j === i ? file : f)))
    } catch {
      report('Couldn’t save to this browser. Check available space.')
    } finally {
      setReading(false)
    }
  }
  function remove(i: number) {
    setFiles((prev) => prev.filter((_, j) => i !== j))
    report('')
  }
  return { selected, full, reading, error, read, attach, remove, files, save, pick, initial }
}

type SourceState = ReturnType<typeof useSources>
function Picker({ state, disabled }: { state: SourceState; disabled: boolean }) {
  const docs = useLiveQuery(documentIndex)
  const [filter, search] = useState('')
  const matches = docs?.filter((d) => d.name.toLowerCase().includes(filter.trim().toLowerCase()))
  return (
    <div className="pickerList">
      {docs && docs.length > 4 && (
        <input
          type="search"
          aria-label="Find saved source"
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.preventDefault()
          }}
          value={filter}
          onChange={(e) => search(e.target.value)}
          placeholder="Search titles…"
        />
      )}
      {matches?.map((doc) => {
        const attached = state.files.some((f) => f.id === doc.id)
        return (
          <button
            type="button"
            key={doc.id}
            disabled={disabled || attached}
            onClick={() => state.pick(doc.id)}
          >
            <span>{doc.name}</span>
            <b>{attached ? 'Attached' : '+ Attach'}</b>
          </button>
        )
      })}
      {matches?.length === 0 && (
        <p>{docs?.length ? 'No matching titles.' : 'Save an attachment to reuse it here.'}</p>
      )}
      <Link href="/library?tab=sources">Manage saved sources →</Link>
    </div>
  )
}

export function Sources({
  state,
  busy,
  scope,
}: {
  state: ReturnType<typeof useSources>
  busy: boolean
  scope: 'lesson' | 'tutor' | 'lab' | 'cross'
}) {
  const [picking, showPicker] = useState(false)
  const [notes, write] = useState('')
  const { selected, reading, full, error } = state
  const count = selected.reduce((n, f) => n + f.passages.reduce((m, p) => m + p.text.length, 0), 0)
  const disabled = busy || reading
  return (
    <>
      <details className="sources" open={state.initial ? true : undefined}>
        <summary>
          <Paperclip size={17} />
          Sources{' '}
          {reading ? '· Reading…' : selected.length ? '· ' + selected.length + ' attached' : ''}
          <ChevronDown size={15} />
        </summary>
        <div className="sourceBody">
          <p>Engines can’t search the web. Add a source for context.</p>
          <small>
            Files are read locally. Google receives names and selected excerpts when you{' '}
            {scope === 'cross'
              ? 'start'
              : scope === 'lab'
                ? 'build or revise'
                : scope === 'tutor'
                  ? 'send a question'
                  : 'generate'}
            .{scope === 'tutor' && ' Sources stay attached until removed or you leave this lesson.'}
            {scope === 'cross' && ' Follow-ups use a summary of the evidence.'}
          </small>
          {selected.length > 0 && (
            <small>
              Save to <Link href="/library?tab=sources">Library → Sources</Link> to reuse the text
              in this browser. Other attachments are temporary.
            </small>
          )}
          {selected.map((file, i) => (
            <div key={file.id} className="sourceItem">
              <FileText size={17} />
              <span>
                {file.id} · {file.name}
              </span>
              {state.files[i].id ? (
                <small>
                  <Link
                    href={{
                      pathname: '/library',
                      query: { tab: 'sources', source: state.files[i].id },
                    }}
                    aria-label={'View ' + file.name + ' in Library'}
                  >
                    Saved
                  </Link>
                </small>
              ) : (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => state.save(i)}
                  aria-label={'Save ' + file.name + ' to Library'}
                >
                  Save
                </button>
              )}
              <button
                type="button"
                disabled={disabled}
                onClick={() => state.remove(i)}
                aria-label={'Remove ' + file.name}
              >
                <X size={17} />
              </button>
            </div>
          ))}
          {selected.length > 0 && (
            <details className="sourcePreview">
              <summary>Preview excerpts · {count.toLocaleString('en-US')} characters</summary>
              <small>
                Long documents are sampled using your question. These passages may omit details.
              </small>
              {selected.map((file) => (
                <div key={file.id}>
                  {file.passages.map((p, i) => (
                    <p key={i}>
                      <b>
                        {file.id} · {p.location}
                      </b>
                      <br />
                      {p.text}
                    </p>
                  ))}
                </div>
              ))}
            </details>
          )}
          {!full && (
            <>
              <details className="picker" onToggle={(e) => showPicker(e.currentTarget.open)}>
                <summary>
                  <Library size={17} /> Use saved sources <ChevronDown size={15} />
                </summary>
                {picking && <Picker state={state} disabled={disabled} />}
              </details>
              <label className="sourcePick">
                <Paperclip size={16} /> Attach files
                <input
                  aria-label="Attach sources"
                  type="file"
                  multiple
                  accept=".pdf,.epub,.docx,.txt,.md"
                  disabled={disabled}
                  onChange={(e) => {
                    const files = Array.from(e.target.files ?? [])
                    e.target.value = ''
                    void state.read(files)
                  }}
                />
              </label>
              <small>PDF, EPUB, DOCX, TXT or Markdown · 3 files · 20 MB each. Text only.</small>
              <details>
                <summary>Paste text</summary>
                <textarea
                  aria-label="Source text"
                  placeholder="Paste a passage or notes…"
                  maxLength={100000}
                  value={notes}
                  onChange={(e) => write(e.target.value)}
                />
                <button
                  className="outline"
                  type="button"
                  disabled={!notes.trim() || disabled}
                  onClick={() => {
                    state.attach(makeSource('Pasted notes', [{ location: '', text: notes }]))
                    write('')
                  }}
                >
                  Attach text
                </button>
              </details>
            </>
          )}
          <details>
            <summary>Privacy</summary>
            <small>
              Avoid sensitive material. Backups may contain source names and quotations in generated
              answers.
            </small>
          </details>
          {reading && <small role="status">Turning pages…</small>}
          {error && <p role="alert">{error}</p>}
        </div>
      </details>
      {scope === 'lesson' && !selected.length && (
        <small className="sourceCue">No web search. Attach sources for better context.</small>
      )}
    </>
  )
}
