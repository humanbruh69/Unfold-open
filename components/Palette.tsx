'use client'
import * as Dialog from '@radix-ui/react-dialog'
import { usePathname, useRouter } from 'next/navigation'
import { useRef, useState, useEffect } from 'react'
import { Search, CornerDownLeft, X } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/lib/db'
import { openDrawer, pref, themes, useApp } from '@/lib/store'
export default function Palette() {
  const [open, toggle] = useState(false),
    [q, type] = useState(''),
    [index, point] = useState(0)
  const path = usePathname(),
    router = useRouter(),
    ref = useRef<HTMLDivElement>(null)
  const focus = useApp((s) => s.p.focus)
  const lessons =
    useLiveQuery(() => (open ? db.lessons.orderBy('viewed').reverse().toArray() : []), [open]) ?? []
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        if (!open && document.querySelector('[role=dialog]')) return
        toggle(!open)
        point(0)
        type('')
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [open])
  useEffect(() => {
    ref.current?.children[index]?.scrollIntoView({ block: 'nearest' })
  }, [index])
  const jump = (label: string, href: string, group = 'Go to') => ({
    label,
    group,
    run: () => router.push(href),
  })
  const commands = [
    ...[
      'Workspace',
      'Homepage',
      'Discover',
      'Learn',
      'Passport',
      'Atlas',
      'Lab',
      'Library',
      'Recall',
      'Observatory',
      'Settings',
    ].map((s) =>
      jump(s, s === 'Homepage' ? '/' : s === 'Workspace' ? '/app' : '/' + s.toLowerCase())
    ),
    jump('Saved labs', '/library?tab=labs', 'Library'),
    jump('Sources', '/library?tab=sources', 'Library'),
    jump('Cross-questioning', '/cross'),
    jump('Create a lab with Gemini', '/lab'),
    jump('Pre-made previews', '/lab/tools'),
    ...[
      ['Carbon in 3D', '3d'],
      ['Curve lab', 'curves'],
      ['Free fall', 'free-fall'],
      ['Wave explorer', 'wave'],
      ['Coordinate geometry', 'geometry'],
    ].map(([name, id]) => jump(name, '/lab/' + id, 'Experiment')),
    { label: 'Engine key', group: 'Settings', run: () => openDrawer('key') },
    { label: 'Switch engine', group: 'Settings', run: () => openDrawer('models') },
    ...(path.startsWith('/learn/')
      ? [
          {
            label: focus ? 'Exit focus mode' : 'Focus mode',
            group: 'Reading',
            run: () => pref({ focus: !focus }),
          },
        ]
      : []),
    ...themes.map((theme) => ({ label: theme, group: 'Theme', run: () => pref({ theme }) })),
    ...lessons.map((l) => jump(l.title, '/learn/' + l.id, 'Saved lesson')),
  ].filter((c) => (c.label + ' ' + c.group).toLowerCase().includes(q.trim().toLowerCase()))
  if (q.trim())
    commands.push(
      jump(
        'Learn about “' + q.trim() + '”',
        '/learn?topic=' + encodeURIComponent(q.trim()),
        'Compose'
      )
    )
  const active = Math.min(index, commands.length - 1)
  function execute(i: number) {
    toggle(false)
    commands[i]?.run()
  }
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(o) => {
        toggle(o)
        type('')
        point(0)
      }}
    >
      <Dialog.Trigger
        className="searchCommand"
        aria-label="Command palette"
        title="Search or jump · Ctrl / ⌘ K"
      >
        <Search size={18} />
        <kbd>⌘ K</kbd>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content aria-describedby={undefined} className="palette">
          <Dialog.Title className="sr-only">Command palette</Dialog.Title>
          <div className="paletteInput">
            <Search size={20} />
            <input
              aria-label="Search commands"
              placeholder="Find a page, lesson or theme…"
              autoComplete="off"
              maxLength={250}
              value={q}
              onChange={(e) => {
                type(e.target.value)
                point(0)
              }}
              role="combobox"
              aria-controls="commandResults"
              aria-expanded
              aria-activedescendant={'action-' + active}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing) return
                if (e.key === 'Enter') {
                  e.preventDefault()
                  execute(active)
                }
                if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                  e.preventDefault()
                  point(
                    (active + (e.key === 'ArrowDown' ? 1 : -1) + commands.length) % commands.length
                  )
                }
              }}
            />
            <Dialog.Close aria-label="Close">
              <X size={18} />
            </Dialog.Close>
          </div>
          <div ref={ref} role="listbox" id="commandResults">
            {commands.map((c, i) => (
              <button
                tabIndex={-1}
                role="option"
                id={'action-' + i}
                aria-selected={i === active}
                key={i}
                onClick={() => execute(i)}
              >
                <span className="mono">{c.group}</span>
                <strong>{c.label}</strong>
                {i === active && <CornerDownLeft size={15} />}
              </button>
            ))}
          </div>
          <div className="mono paletteFoot">↑ ↓ Select &nbsp; Enter Open &nbsp; Esc Close</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
