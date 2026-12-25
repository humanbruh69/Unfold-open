import { db, uid } from './db'
import { readSource, type Source } from './sources'

// Fetch only names and keys when opening the picker, even with large books on the shelf.
export async function documentIndex() {
  const keys = await db.documents.orderBy('[name+id]').keys()
  return keys.map((key: unknown) => {
    if (!Array.isArray(key) || typeof key[0] !== 'string' || typeof key[1] !== 'string')
      throw new Error('Invalid source index')
    const [name, id] = key
    return { name, id }
  })
}
export async function saveDocument(source: Source) {
  return db.transaction('rw', db.documents, async () => {
    const existing = await db.documents
      .where('name')
      .equals(source.name)
      .filter(
        (d) =>
          d.passages.length === source.passages.length &&
          d.passages.every(
            (p, i) =>
              p.location === source.passages[i].location && p.text === source.passages[i].text
          )
      )
      .first()
    if (existing) return existing
    const record = { name: source.name, passages: source.passages, id: uid() }
    await db.documents.add(record)
    return record
  })
}
export async function importFile(file: File) {
  try {
    return await readSource(file)
  } catch (e) {
    const detail =
      e instanceof Error &&
      /^(Choose |Too much |No readable |File exceeds |More than |Book is |Unreadable )/.test(
        e.message
      )
        ? e.message
        : 'Couldn’t read the file. Try an unlocked copy or paste its text.'
    throw new Error(file.name + ' — ' + detail)
  }
}
