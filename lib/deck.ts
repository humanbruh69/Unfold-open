import { generated } from './schemas'

export const localModel = 'unfold-local-cards'
export const maxCards = 100
export type Pair = { front: string; back: string }

// A tab from a spreadsheet takes precedence over punctuation inside a question.
export function parsePairs(input: string) {
  const cards: Pair[] = []
  const invalid: number[] = []
  input.split(/\r?\n/).forEach((line, i) => {
    if (!line.trim()) return
    const separator = line.includes('\t')
      ? '\t'
      : line.includes('::')
        ? '::'
        : line.includes(' — ')
          ? ' — '
          : ':'
    const split = line.indexOf(separator)
    const front = line.slice(0, split).trim(),
      back = line.slice(split + separator.length).trim()
    if (split < 0 || !front || !back || front.length > 1000 || back.length > 4000)
      invalid.push(i + 1)
    else cards.push({ front, back })
  })
  return { cards, invalid }
}

export function createDeck(id: string, title: string, cards: Pair[], now: number) {
  return generated.parse({
    id,
    version: 1,
    title,
    topic: title,
    subject: 'Flashcards',
    difficulty: 'Self-paced',
    description:
      cards.length === 1 ? 'One card from your notes.' : cards.length + ' cards from your notes.',
    generationMeta: {
      modelId: localModel,
      requestedThinkingMode: 'None',
      resolvedThinkingLevel: 'None',
      learningMode: 'Recall',
      createdAt: now,
      latencyMs: 0,
    },
    concepts: [{ name: title, definition: 'Flashcards from your notes' }],
    objectives: ['Recall the answer before turning each card.'],
    prerequisites: [],
    relatedConcepts: [],
    references: [],
    sections: [{ title: 'Flashcards', start: 0 }],
    blocks: cards.map(({ front, back }) => ({ type: 'flashcard', text: front, answer: back })),
    position: 0,
    viewed: now,
    notes: '',
    bookmarks: [],
    highlights: [],
    collection: 'Flashcards',
    saved: [],
    extras: [],
    results: {},
    completed: false,
  })
}
