'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowUpRight, FileText, Paperclip, Trash2 } from 'lucide-react'
import { db } from '@/lib/db'
import { type documentIndex, importFile, saveDocument } from '@/lib/documents'
import { makeSource } from '@/lib/sources'

function Reader({ id, name }: { id: string; name: string }) {
  const doc = useLiveQuery(() => db.documents.get(id), [id])
  const [filter, find] = useState('')
  const [page, go] = useState(0)
  const [title, rename] = useState(name)
  const [error, report] = useState('')
  if (!doc) return <p>Turning pages…</p>
  const needle = filter.trim().toLowerCase()
  const parts = needle
    ? doc.passages.filter((p) => p.text.toLowerCase().includes(needle))
    : doc.passages
  const count = Math.ceil(parts.length / 4)
  return (
    <div className="stack docReader">
      <form
        className="row"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!title.trim()) return
          try {
            await db.documents.update(id, { name: title.trim() })
            report('')
          } catch {
            report('Couldn’t rename this source.')
          }
        }}
      >
        <input
          aria-label="Source title"
          maxLength={180}
          value={title}
          onChange={(e) => rename(e.target.value)}
        />
        <button disabled={!title.trim() || title.trim() === name}>Rename</button>
      </form>
      {error && <p role="alert">{error}</p>}
      <input
        type="search"
        placeholder="Find in extracted text…"
        aria-label="Find in extracted text"
        value={filter}
        onChange={(e) => {
          find(e.target.value)
          go(0)
        }}
      />
      <div className="between">
        <button onClick={() => go(page - 1)} disabled={!page}>
          ← Prev
        </button>
        <small>{count ? page + 1 + ' / ' + count : 'No matches'}</small>
        <button onClick={() => go(page + 1)} disabled={page + 1 >= count}>
          Next →
        </button>
      </div>
      <div className="docText" key={filter + page}>
        {parts.slice(page * 4, page * 4 + 4).map((p, i) => (
          <p key={i}>
            <b className="mono">{p.location}</b>
            <br />
            {p.text}
          </p>
        ))}
      </div>
    </div>
  )
}

export function SourceLibrary({
  docs,
  searching,
  clearSearch,
  active,
}: {
  docs?: Awaited<ReturnType<typeof documentIndex>>
  searching: boolean
  clearSearch: () => void
  active: string | null
}) {
  const selected = useRef<HTMLElement>(null)
  const found = docs?.some((doc) => doc.id === active)
  useEffect(() => {
    if (found) selected.current?.scrollIntoView({ block: 'nearest' })
  }, [active, found])
  function open(id: string) {
    const url = '/library?tab=sources' + (id ? '&source=' + encodeURIComponent(id) : '')
    window.history.replaceState(null, '', url)
  }
  const [editing, edit] = useState(false)
  const [notes, write] = useState('')
  const [title, name] = useState('')
  const [busy, setBusy] = useState(false)
  const [status, notify] = useState('')
  const [deleting, confirm] = useState('')
  async function add(files?: File[]) {
    if (busy || files?.length === 0) return
    setBusy(true)
    notify('')
    const messages = []
    for (const file of files ?? [null]) {
      try {
        const source = file
          ? await importFile(file)
          : makeSource(title, [{ text: notes, location: '' }])
        const saved = await saveDocument(source)
        messages.push('On the shelf · ' + saved.name)
        if (!file) {
          name('')
          write('')
          edit(false)
        }
        clearSearch()
      } catch (e) {
        messages.push(
          e instanceof Error && e.name === 'Error'
            ? e.message
            : 'Couldn’t save to this browser. Check available space.'
        )
      }
    }
    notify(messages.join(' / '))
    setBusy(false)
  }
  return (
    <div className="stack">
      <section className="shelfIntro stack">
        <div className="row">
          <label className="sourcePick">
            <Paperclip size={17} />
            Add files
            <input
              aria-label="Add files to library"
              type="file"
              multiple
              accept=".pdf,.epub,.docx,.txt,.md"
              disabled={busy}
              onChange={(e) => {
                const files = Array.from(e.target.files ?? [])
                e.target.value = ''
                void add(files)
              }}
            />
          </label>
          <button className="outline" aria-expanded={editing} onClick={() => edit(!editing)}>
            {editing ? 'Hide notes' : '+ Save notes'}
          </button>
        </div>
        {editing && (
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault()
              void add()
            }}
          >
            <input
              value={title}
              onChange={(e) => name(e.target.value)}
              placeholder="Give your notes a title"
              aria-label="Note title"
              maxLength={180}
              required
            />
            <textarea
              value={notes}
              onChange={(e) => write(e.target.value)}
              placeholder="Paste a passage or your own notes…"
              aria-label="Note text"
              maxLength={100000}
              required
            />
            <button className="outline" disabled={busy || !notes.trim() || !title.trim()}>
              Save notes
            </button>
          </form>
        )}
        <small>
          PDF, EPUB, DOCX, TXT or Markdown · 20 MB each
          <br />
          Saved in this browser only. Backups exclude source text.
        </small>
        <div role="status">{busy ? 'Turning pages…' : status}</div>
      </section>
      <section>
        {active && found === false && !searching && (
          <p role="status">This source isn’t saved in this browser.</p>
        )}
        {docs?.length === 0 && (
          <p>
            {searching
              ? 'No matching source titles.'
              : 'Start with the paper you’ve had open in a tab for three weeks.'}
          </p>
        )}
        {docs?.map((doc) => (
          <article
            key={doc.id}
            ref={doc.id === active ? selected : null}
            className="shelfRow stack"
          >
            <div className="between">
              <button
                className="docName"
                aria-expanded={active === doc.id}
                onClick={() => open(active === doc.id ? '' : doc.id)}
              >
                <FileText size={20} />
                <span>{doc.name}</span>
              </button>
              <button aria-label={'Delete ' + doc.name} onClick={() => confirm(doc.id)}>
                <Trash2 size={17} />
              </button>
            </div>
            {deleting === doc.id && (
              <div className="row">
                Delete this saved text? Existing attachments and answers will remain.
                <button className="outline" onClick={() => confirm('')}>
                  Cancel
                </button>
                <button
                  className="primary"
                  onClick={async () => {
                    try {
                      await db.documents.delete(doc.id)
                      if (active === doc.id) open('')
                      notify('Removed · ' + doc.name)
                      confirm('')
                    } catch {
                      notify('Couldn’t delete this source.')
                    }
                  }}
                >
                  Delete source
                </button>
              </div>
            )}
            <div className="row shelfActions">
              <button onClick={() => open(active === doc.id ? '' : doc.id)}>
                {active === doc.id ? 'Close text' : 'View text'}
              </button>
              {[
                ['learn', 'Lesson'],
                ['lab', 'Lab'],
                ['cross', 'Cross-question me'],
              ].map(([route, label]) => (
                <Link key={route} href={'/' + route + '?source=' + doc.id}>
                  {label} <ArrowUpRight size={14} />
                </Link>
              ))}
            </div>
            {active === doc.id && <Reader id={doc.id} name={doc.name} />}
          </article>
        ))}
      </section>
    </div>
  )
}
