'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowUpRight, FileText, Paperclip, Trash2 } from 'lucide-react'
import { db } from '@/lib/db'
import { documentIndex, importFile, saveDocument } from '@/lib/documents'
import { makeSource } from '@/lib/sources'
import { TitlePrint } from './Print'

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

export function SourceLibrary() {
  const docs = useLiveQuery(documentIndex)
  const [filter, search] = useState('')
  const [active, open] = useState('')
  const [notes, write] = useState('')
  const [title, name] = useState('')
  const [busy, setBusy] = useState(false)
  const [status, notify] = useState('')
  const [deleting, confirm] = useState('')
  const matches = docs?.filter((d) => d.name.toLowerCase().includes(filter.trim().toLowerCase()))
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
        }
        search('')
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
    <div className="page">
      <TitlePrint kind="sources" />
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
          <small>PDF, EPUB, DOCX, TXT or Markdown · 20 MB each</small>
        </div>
        <details>
          <summary>+ Save notes</summary>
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
        </details>
        <small>
          Only the extracted text stays in this browser, outside your Library backup. Keep your
          originals. Engines can’t browse the web. They receive selected excerpts when you submit a
          request with a source attached.
        </small>
        <div role="status">{busy ? 'Turning pages…' : status}</div>
      </section>
      <section>
        <div className="between shelfHeading">
          <h2>Your shelf · {docs?.length ?? 0}</h2>
          <input
            aria-label="Search source titles"
            type="search"
            placeholder="Search titles…"
            value={filter}
            onChange={(e) => search(e.target.value)}
          />
        </div>
        {matches?.length === 0 && (
          <p>
            {docs?.length
              ? 'No matches. Try a shorter title.'
              : 'Start with the paper you’ve had open in a tab for three weeks.'}
          </p>
        )}
        {matches?.map((doc) => (
          <article key={doc.id} className="shelfRow stack">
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
