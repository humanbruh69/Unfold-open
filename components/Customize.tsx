'use client'
import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { set } from '@/lib/store'

export function Customize({ idea }: { idea: string }) {
  return (
    <Link className="row customize" href="/lab" onClick={() => set({ labDraft: idea })}>
      Customize in Lab <ArrowUpRight size={16} />
    </Link>
  )
}
