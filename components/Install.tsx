'use client'
import Link from 'next/link'
import { useEffect, useState } from 'react'
type PromptEvent = Event & { prompt: () => Promise<void> }
let promptEvent: PromptEvent | undefined
export function useInstall() {
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      const build =
        (process.env.NEXT_PUBLIC_READER_BUILD ||
          Array.from(document.scripts)
            .find((s) => s.src.includes('/app/layout-'))
            ?.src.split('/')
            .pop()) ??
        'v1'
      void navigator.serviceWorker
        .register('/sw.js?build=' + encodeURIComponent(build), { updateViaCache: 'none' })
        .catch(() => {})
    }
    function capture(event: Event) {
      event.preventDefault()
      promptEvent = event as PromptEvent
      window.dispatchEvent(new Event('unfold-install'))
    }
    window.addEventListener('beforeinstallprompt', capture)
    return () => window.removeEventListener('beforeinstallprompt', capture)
  }, [])
}
export function Install() {
  const [available, show] = useState(false)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const refresh = () => show(!!promptEvent)
    refresh()
    window.addEventListener('unfold-install', refresh)
    if ('serviceWorker' in navigator) void navigator.serviceWorker.ready.then(() => setReady(true))
    return () => window.removeEventListener('unfold-install', refresh)
  }, [])
  return (
    <details>
      <summary>Install UNFOLD &amp; read offline</summary>
      {available ? (
        <button
          className="outline"
          onClick={() => {
            void promptEvent?.prompt()
            promptEvent = undefined
            show(false)
          }}
        >
          Install UNFOLD
        </button>
      ) : (
        <p>
          Choose Install app in your browser menu. On iPhone, open Share in Safari and choose Add to
          Home Screen.
        </p>
      )}
      <p>
        {ready
          ? 'Offline reader ready on this device.'
          : 'Connect to the internet to set up offline reading.'}{' '}
        Lessons stay in this browser.
      </p>
      {ready && <Link href="/offline">Open offline reader →</Link>}
    </details>
  )
}
