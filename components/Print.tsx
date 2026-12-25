import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'

// A fan of pages and a question mark printed in offset layers.
function Plate({ book = false }: { book?: boolean }) {
  return (
    <svg className="printPlate" viewBox="0 0 210 160" aria-hidden="true">
      {book ? (
        <g stroke="currentColor" strokeWidth="1.6" fill="var(--paper)">
          <circle cx="105" cy="81" r="65" fill="var(--accent)" stroke="none" />
          {[-1, 1].map((side) => (
            <g key={side} transform={'translate(105 0) scale(' + side + ' 1)'}>
              <path d="M0 142 Q39 111 98 138 V47 Q35 28 0 59Z" fill="currentColor" />
              {Array.from({ length: 16 }, (_, i) => (
                <path
                  key={i}
                  d={`M0 138 Q34 ${100 - i * 2} ${94 - i * 4} ${129 - i * 2} v-87 Q34 ${15 - i} 0 51 Z`}
                />
              ))}
            </g>
          ))}
        </g>
      ) : (
        <g transform="rotate(11 105 80)">
          {Array.from({ length: 36 }, (_, i) => (
            <path
              key={i}
              d="M105 2V18"
              stroke="currentColor"
              strokeWidth="1.3"
              transform={`rotate(${10 * i} 105 80)`}
            />
          ))}
          {Array.from({ length: 8 }, (_, i) => (
            <g
              key={i}
              transform={`translate(${i * 2 - 8} ${7 - 2 * i})`}
              stroke="currentColor"
              strokeWidth="1.5"
              fill={i === 7 ? 'var(--accent)' : 'var(--paper)'}
            >
              <path d="M62 62 Q64 27 105 27 C154 27 158 68 131 82 Q117 89 117 98 H89 Q89 80 104 71 C124 58 105 43 95 55 L92 64Z" />
              <circle cx="103" cy="120" r="15" />
            </g>
          ))}
        </g>
      )}
    </svg>
  )
}

export function TitlePrint({ kind }: { kind: 'sources' | 'cross' }) {
  const book = kind === 'sources'
  return (
    <div className="printHeading">
      <div>
        <strong className="mono">{book ? '01 / Bring receipts' : '02 / Defend your take'}</strong>
        <h1>
          {book ? 'Source Library' : 'Cross-questioning'}
          <i>.</i>
        </h1>
        <p>
          {book
            ? 'Give your engine something to read. Save a book or paper once. Use it in lessons, labs and questions.'
            : 'Five rounds. No multiple choice. The engine follows your reasoning and pushes harder when you nail it.'}
        </p>
      </div>
      <Plate book={book} />
    </div>
  )
}
export function Campaign() {
  return (
    <section className="campaign" aria-label="Read it. Defend it.">
      <Link href="/sources">
        <div className="between mono">
          <span>01 / Source Library</span>
          <ArrowUpRight />
        </div>
        <Plate book />
        <h2>
          READ IT<span>.</span>
        </h2>
        <p>
          Bring the textbook. The paper. Your 2 AM notes. Give your engine evidence to work with.
        </p>
      </Link>
      <Link href="/cross">
        <div className="between mono">
          <span>02 / Cross-questioning</span>
          <ArrowUpRight />
        </div>
        <Plate />
        <h2>
          DEFEND IT<span>.</span>
        </h2>
        <p>
          Close the book. Five questions. Each one built on what you just said. How far does your
          explanation hold up?
        </p>
      </Link>
    </section>
  )
}
