import type { Study } from './schemas'

export function findStudy(s: Study, needle: string) {
  const hit = (value: string) => value.toLowerCase().includes(needle)
  if (!needle || [s.title, s.topic, s.subject, s.collection].some(hit))
    return { group: 'Saved lesson' }
  if (hit(s.notes)) return { group: 'Notes' }
  if (hit(s.description)) return { group: 'Step 1', step: 0 }
  const step = s.blocks.findIndex((b) => hit(b.text) || ('answer' in b && hit(b.answer)))
  if (step >= 0) return { group: 'Step ' + (step + 1), step }
  const reply = s.extras.find((e) => hit(e.request) || hit(e.block.text))
  if (reply) return { group: 'Reply · ' + (reply.index + 1), step: reply.index }
  if ([...s.saved, ...s.highlights].some(hit)) return { group: 'Highlights' }
  return null
}
