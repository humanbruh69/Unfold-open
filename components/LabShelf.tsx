import { CarbonFeature } from './CarbonView'
import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { labs } from '@/lib/simulations'

function Sketch({ id }: { id: string }) {
  const dot = (x: number, y: number) => (
    <circle cx={x} cy={y} r="6" fill="var(--accent)" strokeWidth="1.5" />
  )
  return (
    <svg viewBox="0 0 240 110" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden>
      {id === 'wave' ? (
        Array.from({ length: 13 }, (_, i) => (
          <path
            key={i}
            d="M-180 55 Q-150 -21 -120 55 T-60 55 T0 55 T60 55 T120 55 T180 55 T240 55 T300 55"
            transform={`translate(${i * 3 - 18} 0)`}
            stroke={i === 6 ? 'var(--accent)' : undefined}
            strokeWidth={i === 6 ? 3 : 1}
          />
        ))
      ) : id === 'geometry' ? (
        <>
          <path d="M22 88H221 M65 8V99 M65 88L173 19H65Z" strokeDasharray="4 4" />
          <path d="M36 106L195 5 M65 88H173V19Z M162 88V77H173" />
          {dot(65, 88)}
          {dot(173, 19)}
        </>
      ) : id === 'free-fall' ? (
        <>
          <path d="M31 94H212 M120 8V94" strokeDasharray="4 3" />
          {Array.from({ length: 6 }, (_, i) => (
            <circle
              key={i}
              cx="120"
              cy={11 + i * i * 2.8}
              r="12"
              fill={i === 5 ? 'var(--accent)' : 'var(--paper)'}
              opacity={0.16 + i * 0.168}
            />
          ))}
          <path d="M157 12V78l6-7m-6 7-6-7" strokeWidth="2" />
        </>
      ) : (
        <>
          <path d="M10 57H230 M120 7V103" strokeDasharray="3 3" />
          {Array.from({ length: 7 }, (_, i) => (
            <path
              key={i}
              d={`M${34 + i * 9} 12Q120 ${172 - i * 9} ${206 - i * 9} 12`}
              stroke={i === 3 ? 'var(--accent)' : undefined}
              strokeWidth={i === 3 ? 3 : 1.1}
            />
          ))}
          {dot(120, 78.5)}
        </>
      )}
    </svg>
  )
}

export function LabShelf() {
  return (
    <>
      <div className="labShelf">
        {Object.entries({ curves: 'Curve lab', ...labs }).map(([id, name], i) => (
          <Link key={id} href={'/lab/' + id}>
            <div className={'sketch sketch-' + id}>
              <span className="mono">0{i + 1}</span>
              <Sketch id={id} />
            </div>
            <div className="between">
              {name}
              <ArrowUpRight size={19} />
            </div>
          </Link>
        ))}
      </div>
      <CarbonFeature />
    </>
  )
}
