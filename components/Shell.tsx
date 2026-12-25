'use client'
import { useEffect, useState, type ReactNode } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import Palette from './Palette'
import {
  Files,
  MessagesSquare,
  Menu,
  ArrowUpRight,
  X,
  Settings,
  ChartNoAxesCombined,
  Layers,
  BookOpen,
  FlaskConical,
  Orbit,
  BookUser,
  Library,
  LayoutDashboard,
  ArrowUpLeft,
  PanelLeft,
  Compass,
} from 'lucide-react'
import { MotionConfig } from 'motion/react'
import { defaults, useApp, set, openDrawer } from '@/lib/store'
import { connected, model } from '@/lib/ai/models'
import { validate } from '@/lib/ai/client'
import { db } from '@/lib/db'
import { Badge, KeyCenter, Ladder, Locked } from './Models'
const pages = [
  ['Workspace', '/app', LayoutDashboard],
  ['Learn', '/learn', BookOpen],
  ['Discover', '/discover', Compass],
  ['Lab', '/lab', FlaskConical],
  ['Library', '/library', Library],
  ['Source Library', '/sources', Files],
  ['Cross-questioning', '/cross', MessagesSquare],
  ['Passport', '/passport', BookUser],
  ['Atlas', '/atlas', Orbit],
  ['Recall', '/recall', Layers],
  ['Observatory', '/observatory', ChartNoAxesCombined],
  ['Settings', '/settings', Settings],
] as const

function Brand({ home = false }: { home?: boolean }) {
  return (
    <Link
      href={home ? '/' : '/app'}
      className="brand"
      aria-label={home ? 'Unfold home' : 'Unfold workspace'}
    >
      <svg width="39" height="36" viewBox="0 0 40 36" fill="currentColor" aria-hidden>
        {[0, 1, 2].map((i) => (
          <path key={i} d={`M${i * 12} 6 l10 -5 v28 l-10 5 Z`} />
        ))}
      </svg>
      UNFOLD<i>.</i>
    </Link>
  )
}

function Navigation({ path }: { path: string }) {
  return (
    <nav className="deskLinks" aria-label="App navigation">
      {pages.map(([label, href, Icon], i) => (
        <div key={href}>
          {i === 4 && <div className="mono groupName">My learning</div>}
          <Link
            href={href}
            aria-current={path.split('/')[1] === href.slice(1) ? 'page' : undefined}
            onClick={() => openDrawer('')}
          >
            <Icon size={18} />
            {label}
          </Link>
        </div>
      ))}
      <Link className="goHome" href="/" onClick={() => openDrawer('')}>
        <ArrowUpLeft size={18} />
        Homepage
      </Link>
    </nav>
  )
}

const titles = {
  key: 'Engine access',
  models: 'Choose an engine',
  locked: 'Paid engines',
  menu: 'Navigation',
  '': '',
}
let init: Promise<void> | undefined
async function boot() {
  try {
    const p = await db.settings.get('preferences')
    set({ p: { ...defaults, ...p }, ready: true })
    const saved = localStorage.getItem('unfold.key')
    const value = sessionStorage.getItem('unfold.key') || saved
    if (value) await validate(value, !sessionStorage.getItem('unfold.key'))
  } catch {
    set({ ready: true, notice: 'Browser storage unavailable. Enable IndexedDB to save lessons.' })
  }
}
export function Drawer({
  title,
  children,
  close,
}: {
  title: string
  children: ReactNode
  close: () => void
}) {
  return (
    <Dialog.Root
      open
      onOpenChange={(o) => {
        if (!o) close()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="drawer" aria-describedby={undefined}>
          <div className="between">
            <Dialog.Title className="mono">{title}</Dialog.Title>
            <Dialog.Close aria-label="Close">
              <X />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname(),
    { p, drawer, tier } = useApp()
  useEffect(() => {
    init ??= boot()
  }, [])
  useEffect(() => {
    const r = document.documentElement
    r.dataset.theme = p.theme
    r.dataset.motion = p.motion ? 'off' : 'on'
    r.dataset.contrast = String(p.contrast)
    r.style.setProperty('--text', p.font + 'px')
    r.style.setProperty('--measure', p.width + 'px')
  }, [p])
  const [collapsed, collapse] = useState(false)
  const current = pages.find(([, href]) => path.split('/')[1] === href.slice(1))
  return (
    <MotionConfig reducedMotion={p.motion ? 'always' : 'user'}>
      {path === '/' ? (
        <>
          <header className="frontBar">
            <div className="wrap between">
              <Brand home />
              <nav aria-label="Homepage">
                <a href="#how">How it works</a>
                <a href="#labs">Interactive labs</a>
                <a href="#faq">FAQ</a>
              </nav>
              <Link className="enterApp" href="/app">
                Open app <ArrowUpRight size={18} />
              </Link>
            </div>
          </header>
          <main className="wrap routeIn">{children}</main>
          <footer className="wrap between">
            <Brand home />
            <span>Stay nosy. Ask better questions.</span>
            <Link href="/app">Open app →</Link>
          </footer>
        </>
      ) : (
        <div className={'appFrame' + (collapsed ? ' collapsed' : '')}>
          <aside className="sidebar">
            <Brand />
            <Navigation path={path} />
          </aside>
          <div className="appBody">
            <header className="deskBar">
              <button aria-label="Menu" className="openMenu" onClick={() => openDrawer('menu')}>
                <Menu size={21} />
              </button>
              <button
                className="collapseNav"
                aria-label={collapsed ? 'Show sidebar' : 'Hide sidebar'}
                aria-expanded={!collapsed}
                onClick={() => collapse(!collapsed)}
              >
                <PanelLeft size={19} />
              </button>
              <Brand />
              <div className="crumb">
                <Link href="/app">Unfold</Link>
                <span>/</span>
                {current?.[0]}
              </div>
              <div className="rightNav">
                <Palette />
                {connected(tier) && (
                  <button
                    className="miniModel"
                    title="Switch engine"
                    onClick={() => openDrawer('models')}
                  >
                    {model(p.symbol).symbol}
                  </button>
                )}
                <Badge />
              </div>
            </header>
            <main className="deskMain">
              <div key={path} className="routeIn">
                {children}
              </div>
            </main>
          </div>
          <nav className="phoneDock" aria-label="Quick navigation">
            {[pages[0], pages[2], pages[1], pages[3], pages[4]].map(([label, href, Icon]) => (
              <Link
                key={href}
                href={href}
                aria-current={current?.[1] === href ? 'page' : undefined}
              >
                <Icon size={20} />
                {label === 'Workspace' ? 'Desk' : label}
              </Link>
            ))}
          </nav>
        </div>
      )}
      {drawer && (
        <Drawer key={drawer} title={titles[drawer]} close={() => openDrawer('')}>
          {drawer === 'menu' ? (
            <Navigation path={path} />
          ) : drawer === 'models' ? (
            <Ladder full />
          ) : drawer === 'locked' ? (
            <Locked />
          ) : (
            <KeyCenter />
          )}
        </Drawer>
      )}
    </MotionConfig>
  )
}
