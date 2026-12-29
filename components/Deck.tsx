'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { ArrowRight, Plus, Trash2, ClipboardPaste, Layers } from 'lucide-react'
import { createDeck, maxCards, parsePairs, type Pair } from '@/lib/deck'
import { saveStudy, uid } from '@/lib/db'
import { useApp, set } from '@/lib/store'

export function DeckLink() {
  return (
    <Link className="deckLink" href="/learn/cards">
      <Layers size={23} />
      <span>
        <strong>Make flashcards</strong>
        <small>Use your own notes · No key needed</small>
      </span>
      <ArrowRight size={19} />
    </Link>
  )
}

export default function Deck() {
  const router = useRouter()
  const { title, cards, paste } = useApp((s) => s.cardDraft)
  const update = (change: Partial<{ title: string; cards: Pair[]; paste: string }>) =>
    set({ cardDraft: { title, cards, paste, ...change } })
  const [error, report] = useState(''),
    [busy, saving] = useState(false)
  const panel = useRef<HTMLDetailsElement>(null)
  const blank = { front: '', back: '' }
  function changeCard(i: number, patch: Partial<Pair>) {
    update({ cards: cards.map((card, n) => (n === i ? { ...card, ...patch } : card)) })
  }
  function append(added: Pair[]) {
    const existing = cards.filter((c) => c.front.trim() || c.back.trim())
    if (existing.length + added.length > maxCards)
      return report('Keep this set to 100 cards or fewer.')
    update({ cards: [...existing, ...added], paste: '' })
    report('')
    if (panel.current) panel.current.open = false
    requestAnimationFrame(() => document.getElementById('front-' + existing.length)?.focus())
  }
  async function save() {
    if (busy) return
    if (paste.trim()) {
      if (panel.current) panel.current.open = true
      return report('Import the pasted notes or clear them before saving.')
    }
    if (!title.trim() || cards.some((c) => !c.front.trim() || !c.back.trim()))
      return report('Give the set a title and fill in both sides of each card.')
    saving(true)
    try {
      const deck = createDeck(uid(), title, cards, Date.now())
      await saveStudy(deck)
      set({ cardDraft: { title: '', cards: [blank], paste: '' } })
      router.replace('/learn/' + deck.id)
    } catch {
      saving(false)
      report('Couldn’t save these cards. Check your browser storage and try again.')
    }
  }
  return (
    <div className="page deckEditor">
      <Link href="/learn" className="mono">
        ← Learn
      </Link>
      <h1>
        Flashcards<i>.</i>
      </h1>
      <p>Write a pair or paste a list. Saved to Library and Recall on this device.</p>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        <label>
          Set title
          <input
            value={title}
            placeholder="e.g. Cell biology"
            onChange={(e) => update({ title: e.target.value })}
            required
            maxLength={120}
          />
        </label>
        <details ref={panel} className="cardImport">
          <summary>
            <ClipboardPaste size={17} /> Paste multiple cards
          </summary>
          <div className="stack">
            <small>
              One pair per line. Separate the two sides with a colon, a double colon or a tab from a
              spreadsheet.
            </small>
            <textarea
              aria-label="Paste cards"
              placeholder={'Nucleus :: Stores genetic material\nRibosome :: Builds proteins'}
              value={paste}
              onChange={(e) => update({ paste: e.target.value })}
            />
            <div className="row">
              <button
                type="button"
                className="outline"
                disabled={!paste.trim()}
                onClick={() => {
                  const { cards: added, invalid } = parsePairs(paste)
                  if (invalid.length)
                    return report(
                      'Check both sides on line ' +
                        invalid.slice(0, 5).join(', ') +
                        '. Nothing was imported.'
                    )
                  append(added)
                }}
              >
                Import cards
              </button>
              <button
                type="button"
                onClick={() => {
                  update({ paste: '' })
                  report('')
                }}
              >
                Clear
              </button>
            </div>
          </div>
        </details>
        {error && <p role="alert">{error}</p>}
        {cards.map(({ front, back }, i) => (
          <div className="cardFields" key={i}>
            <div className="between">
              <span className="mono">Card {String(i + 1).padStart(2, '0')}</span>
              {cards.length > 1 && (
                <button
                  type="button"
                  aria-label={'Remove card ' + (i + 1)}
                  onClick={() => update({ cards: cards.filter((_, n) => n !== i) })}
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>
            <label>
              Front
              <textarea
                required
                id={'front-' + i}
                maxLength={1000}
                rows={2}
                placeholder="Question or term"
                value={front}
                onChange={(e) => changeCard(i, { front: e.target.value })}
              />
            </label>
            <label>
              Back
              <textarea
                required
                maxLength={4000}
                rows={2}
                placeholder="Answer or definition"
                value={back}
                onChange={(e) => changeCard(i, { back: e.target.value })}
              />
            </label>
          </div>
        ))}
        <div className="between cardSave">
          <button
            type="button"
            disabled={busy || cards.length >= maxCards}
            onClick={() => {
              update({ cards: [...cards, blank] })
              requestAnimationFrame(() => document.getElementById('front-' + cards.length)?.focus())
            }}
          >
            <Plus size={17} /> Add card
          </button>
          <button className="primary" disabled={busy}>
            Save & study <ArrowRight size={17} />
          </button>
        </div>
      </form>
    </div>
  )
}
