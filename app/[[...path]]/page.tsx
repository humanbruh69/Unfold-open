import { OpenStarter } from '@/components/Starter'
import Deck from '@/components/Deck'
import { Library } from '@/components/Library'
import { Cross } from '@/components/Cross'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import Passport from '@/components/Passport'
import { Landing } from '@/components/Landing'
import { Dashboard } from '@/components/Dashboard'
import { Composer } from '@/components/Home'
import { Settings } from '@/components/Settings'
import { Discover } from '@/components/Collection'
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
  const topic = typeof query.topic === 'string' ? query.topic.slice(0, 1500) : ''
  switch (page) {
    case undefined:
      return <Landing />
    case 'app': {
      // Keep existing links into the former Workspace composer usable.
      if (topic || source) {
        const draft = new URLSearchParams()
        if (topic) draft.set('topic', topic)
        if (source) draft.set('source', source)
        redirect('/learn?' + draft.toString())
      }
      return <Dashboard />
    }
    case 'sources':
      redirect('/library?tab=sources' + (source ? '&source=' + encodeURIComponent(source) : ''))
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
      if (id === 'slope') return <OpenStarter />
      if (id === 'cards') return <Deck />
      return id ? (
        <Workspace id={id} />
      ) : (
        <div className="page learnPage">
          <div className="between learnTitle">
            <h1>
              Learn<i>.</i>
            </h1>
            <span className="mono">
              Predict <i>→</i> Explore <i>→</i> Explain
            </span>
          </div>
          <Composer key={JSON.stringify([topic, source])} initial={topic} source={source} />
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
