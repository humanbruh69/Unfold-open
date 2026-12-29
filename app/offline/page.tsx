/* eslint-disable @next/next/no-html-link-for-pages -- Full navigations let the offline worker serve the cached reader without RSC requests. */
'use client'
import { Suspense, useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/lib/db'
import Workspace from '@/components/Workspace'

export default function Offline() {
  const [id, open] = useState('')
  const lessons = useLiveQuery(() => db.lessons.orderBy('viewed').reverse().toArray())
  useEffect(() => {
    const url = new URL(location.href)
    open(
      url.searchParams.get('lesson') || url.pathname.match(/^\/learn\/([0-9a-f-]{36})$/i)?.[1] || ''
    )
  }, [])
  return (
    <div className="page">
      <div className="between">
        <strong>Offline reader</strong>
        {id && <a href="/offline">All saved lessons</a>}
      </div>
      {id ? (
        <Suspense fallback={<p>Opening…</p>}>
          <Workspace id={id} />
        </Suspense>
      ) : (
        <>
          <h1>
            Saved lessons<i>.</i>
          </h1>
          <p>Read on this device. New engine responses need a connection.</p>
          {lessons?.length === 0 && <p>No lessons saved in this browser yet.</p>}
          {lessons?.map((l) => (
            <a className="listItem" key={l.id} href={'/offline?lesson=' + encodeURIComponent(l.id)}>
              {l.title} →
            </a>
          ))}
        </>
      )}
    </div>
  )
}
