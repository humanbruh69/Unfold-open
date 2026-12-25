import { SourceLibrary } from '@/components/SourceLibrary'
import { Cross } from '@/components/Cross'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import Passport from '@/components/Passport'
import { Landing } from '@/components/Landing'
import { Dashboard } from '@/components/Dashboard'
import { Composer } from '@/components/Home'
import { Settings } from '@/components/Settings'
import { Discover, Library } from '@/components/Collection'
import { Recall } from '@/components/Recall'
import { Atlas, Observatory, Workspace, Lab, Curves, CarbonLab } from '@/components/Heavy'
import { labs, type Sim } from '@/lib/simulations'
import { Studio } from '@/components/Studio'
import { LabShelf } from '@/components/LabShelf'
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ path?: string[] }>
  searchParams: Promise<{ topic?: string; source?: string; lesson?: string; run?: string }>
}) {
  const [page, id, more] = (await params).path ?? []
  if (more || (id && !['learn', 'lab'].includes(page))) notFound()
  const query = await searchParams
  const source = typeof query.source === 'string' ? query.source : undefined
  switch (page) {
    case undefined:
      return <Landing />
    case 'app': {
      const topic = String((await searchParams).topic ?? '').slice(0, 1500)
      return <Dashboard source={source} key={JSON.stringify([source, topic])} initial={topic} />
    }
    case 'sources':
      return <SourceLibrary />
    case 'cross':
      return (
        <Cross
          key={JSON.stringify(query)}
          lesson={typeof query.lesson === 'string' ? query.lesson : undefined}
          run={typeof query.run === 'string' ? query.run : undefined}
          source={source}
        />
      )
    case 'passport':
      return <Passport />
    case 'settings':
      return <Settings />
    case 'library':
      return <Library />
    case 'discover':
      return <Discover />
    case 'recall':
      return <Recall />
    case 'observatory':
      return <Observatory />
    case 'atlas':
      return <Atlas />
    case 'learn':
      return id ? (
        <Workspace id={id} />
      ) : (
        <div className="page">
          <h1>
            Learn<i>.</i>
          </h1>
          <Composer
            key={String((await searchParams).topic ?? '')}
            initial={String((await searchParams).topic ?? '')}
          />
        </div>
      )
    case 'lab':
      if (id === '3d') return <CarbonLab />
      if (id === 'curves') return <Curves />
      if (id === 'tools')
        return (
          <div className="page">
            <Link href="/lab">← Create a lab</Link>
            <h1>
              Pre-made previews<i>.</i>
            </h1>
            <LabShelf />
          </div>
        )
      if (!id || /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(id)) {
        return <Studio key={id ?? source} source={id ? undefined : source} id={id} />
      }
      if (!Object.hasOwn(labs, id)) notFound()
      return (
        <div className="page">
          <Link href="/lab">← All labs</Link>
          <h1>
            {labs[id as Sim]}
            <i>.</i>
          </h1>
          <Lab id={id as Sim} />
        </div>
      )
    default:
      notFound()
  }
}
