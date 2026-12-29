import type { Depth } from './depth'
import { create } from 'zustand'
import { type Tier, type Mode, type Level, model, paid } from './ai/models'
import { db, sanitize } from './db'
export const themes = ['Paper', 'Terminal', 'Blueprint', 'Void', 'Newsprint', 'Solar', 'Monolith']
export const defaults = {
  theme: 'Paper',
  motion: false,
  contrast: false,
  font: 19,
  width: 680,
  intensity: 100,
  clean: true,
  focus: false,
  symbol: 'He',
  custom: '',
  thinking: 'Standard' as Mode,
  learning: 'First Principles',
  depth: 'Standard' as Depth,
  dynamicDiscovery: false,
  thoughts: false,
  auto: false,
  intervals: [1, 3, 7, 14, 30],
  rates: { 'gemini-3.1-pro-preview': [2, 12] } as Record<string, number[]>,
}
export type Prefs = typeof defaults
export type Drawer = '' | 'key' | 'models' | 'locked' | 'menu'
export const useApp = create<{
  p: Prefs
  tier: Tier
  drawer: Drawer
  remember: boolean
  models: Record<string, { input?: number; output?: number }>
  notice: string
  adaptive: Level
  lessonDraft: string
  cardDraft: { title: string; cards: import('./deck').Pair[]; paste: string }
  labDraft: string
  ready: boolean
}>(() => ({
  p: defaults,
  tier: 'unconfigured',
  drawer: '',
  remember: true,
  models: {},
  notice: '',
  adaptive: 'medium',
  lessonDraft: '',
  cardDraft: { title: '', cards: [{ front: '', back: '' }], paste: '' },
  labDraft: '',
  ready: false,
}))
export const set = useApp.setState
export const get = useApp.getState
export const openDrawer = (drawer: Drawer) => set({ drawer })
export function pref(change: Partial<Prefs>) {
  const p = { ...get().p, ...change }
  set({ p })
  void db.settings
    .put(p, 'preferences')
    .catch(() => set({ notice: 'Cannot save preferences. Check browser storage.' }))
}
export function restrict() {
  if (model(get().p.symbol).tier === 'paid' && !paid(get().tier))
    pref({ symbol: 'He', auto: false })
}
let secret = ''
export const key = () => secret
export function storeKey(value: string, remember: boolean) {
  secret = value
  set({ remember: value ? remember : true })
  try {
    if (!value) {
      localStorage.removeItem('unfold.key')
      sessionStorage.removeItem('unfold.key')
      return
    }
    const target = remember ? localStorage : sessionStorage
    const other = remember ? sessionStorage : localStorage
    other.removeItem('unfold.key')
    if (target.getItem('unfold.key') !== value) target.setItem('unfold.key', value)
  } catch {
    set({
      notice: value
        ? 'Browser storage unavailable. Your key may not be saved. Check browser permissions.'
        : 'Could not clear key storage. Clear this site’s data in your browser.',
    })
  }
}
export function download(name: string, content: unknown) {
  const data = sanitize(
    typeof content === 'string' ? content : JSON.stringify(content, null, 2),
    secret
  )
  const url = URL.createObjectURL(new Blob([data], { type: 'text/plain' }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'unfold-' + name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
