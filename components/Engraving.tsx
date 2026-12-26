import * as React from 'react'
const ink = 'currentColor',
  paper = 'var(--paper)',
  accent = 'var(--accent)'
const repeat = (n: number, draw: (k: number) => React.ReactNode) =>
  Array.from({ length: n }, (_, i) => <React.Fragment key={i}>{draw(i)}</React.Fragment>)
const motifs = [
  ['quantum', /\b(quantum|qubits?|wave particle|particle physics|quantisation|quantization)\b/],
  [
    'astrophysics',
    /\b(astro ?physics|astrophysical|cosmology|black holes?|stellar|galactic|cosmic|exoplanets?|space science)\b/,
  ],
  [
    'ai',
    /\b(ai|a i|artificial intelligence|machine learning|deep learning|neural networks?|nlp|natural language processing|computer vision|llms?|generative ai|reinforcement learning)\b/,
  ],
  [
    'zoology',
    /\b(zoology|zoological|animals?|wildlife|entomology|ornithology|ethology|marine biology|mammalogy|herpetology|ichthyology)\b/,
  ],
  ['botany', /\b(botany|botanical|plants?|horticulture|photosynthesis|flora)\b/],
  [
    'cooking',
    /\b(cooking|cookery|culinary|gastronomy|baking|cuisine|food science|recipes?|pastry)\b/,
  ],
  [
    'psychology',
    /\b(psycholog\w*|neuropsychology|perception|cognition|cognitive science|behaviou?ral science)\b/,
  ],
  ['history', /\b(histor\w*|prehistory|archaeolog\w*|archeolog\w*|antiquity)\b/],
  ['engineering', /\b(engineering|mechanics|robotics|electronics|aerospace|mechatronics)\b/],
  [
    'computing',
    /\b(computers?|computing|cs|software|coding|programming|code|algorithms?|data structures?|informatics|cybersecurity|data science|databases?)\b/,
  ],
] as const

// Width on the quadratic leaf outline at the tip of each vein.
function leafWidth(y: number) {
  const t = (100 - Math.sqrt(10000 - 92 * (y - 2))) / 46
  return (116 * t * (1 - t)).toFixed(2)
}

function motif(label: string) {
  const normalized = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
  return motifs.find(([, re]) => re.test(normalized))?.[0]
}
function engraving(kind: ReturnType<typeof motif>) {
  switch (kind) {
    case 'computing':
      return (
        <g transform="translate(50 47) rotate(-12)">
          {repeat(4, (i) => (
            <g transform={`rotate(${i * 90})`}>
              {repeat(9, (j) => (
                <path d={`M${j * 6 - 24} -29v-11h2v11`} fill={ink} />
              ))}
            </g>
          ))}
          <rect x="-31" y="-31" width="62" height="62" rx="4" strokeWidth="2" fill={paper} />
          {repeat(6, (i) => (
            <rect x={-27 + i * 2} y={-27 + i * 2} width={54 - i * 4} height={54 - i * 4} />
          ))}
          <rect x="-15" y="-15" width="30" height="30" fill={accent} />
          <path d="M-6 -6l-6 6 6 6M6 -6l6 6-6 6M2 -10l-4 20" strokeWidth="2.4" />
        </g>
      )
    case 'engineering':
      return (
        <g transform="translate(50 47)">
          {repeat(16, (i) => (
            <g transform={`rotate(${i * 22.5})`}>
              <path d="M-7 -36L-5 -44H5L7 -36" fill={ink} />
              <path d="M0 -43V-37" stroke={paper} />
            </g>
          ))}
          {repeat(5, (i) => (
            <circle r={37 - i * 2} />
          ))}
          {repeat(8, (i) => (
            <g transform={`rotate(${i * 45})`}>
              <path d="M-6 -28L-3 -12H3L6 -28Z" fill={ink} />
              <circle cy="-23" r="2" fill={paper} />
            </g>
          ))}
          <circle r="14" fill={accent} />
          <path d="M-8 0L-4 -7H4L8 0L4 7H-4Z" fill={paper} strokeWidth="2" />
        </g>
      )
    case 'psychology':
      return (
        <g>
          {repeat(11, (i) => (
            <path
              transform={`translate(${i * 2.7} 0)`}
              d="M19 88V72C-12 34 16 1 40 7Q62 10 60 34L69 49L60 51L59 62Q61 72 45 70V88"
              fill={paper}
            />
          ))}
          {repeat(6, (i) => (
            <circle cx="57" cy="34" r={5 + i * 2.5} />
          ))}
          <circle cx="57" cy="34" r="8" fill={accent} />
        </g>
      )
    case 'astrophysics':
      return (
        <g transform="translate(50 47) rotate(-19)">
          {repeat(9, (i) => (
            <path d={`M-48 0Q0 ${-12 - i * 2} 48 0Q0 ${12 + i * 2} -48 0Z`} />
          ))}
          <circle r="26" fill={ink} />
          {repeat(7, (i) => (
            <path
              d={`M-46 0C-15 0 -35 ${-23 - i * 3} 0 ${-23 - i * 2}S15 0 46 0`}
              stroke={i === 0 ? accent : ink}
              strokeWidth={i === 0 ? 3 : 1}
            />
          ))}
          {repeat(6, (i) => (
            <path
              d={`M-46 0Q0 ${i * 4 - 4} 46 0`}
              stroke={i === 2 ? accent : paper}
              strokeWidth="1.6"
            />
          ))}
          <circle cx="36" cy="-20" r="3" fill={accent} />
        </g>
      )
    case 'quantum':
      return (
        <g>
          {repeat(13, (i) => (
            <path
              transform={`translate(0 ${i * 1.25 - 7.5})`}
              d={`M2 47C20 47 21 ${25 + i * 3} 32 47S44 ${99 - i * 6} 50 47S61 ${-5 + i * 6} 69 47S82 ${69 - i * 3} 98 47`}
            />
          ))}
          <path d="M2 47H98M50 4V90" strokeDasharray="2 3" />
          <path
            d="M7 47C30 47 35 7 50 7S70 47 93 47M7 47C30 47 35 87 50 87S70 47 93 47"
            strokeDasharray="3 2"
          />
          <circle cx="50" cy="47" r="8" fill={accent} />
        </g>
      )
    case 'zoology':
      return (
        <g>
          {[-1, 1].map((side) => (
            <g key={side} transform={`translate(50 49) scale(${side} 1)`}>
              {repeat(9, (i) => (
                <g transform={`scale(${1 - i * 0.087})`}>
                  <path d="M2 2C14 -27 50 -54 45 -21Q43 8 2 2ZM2 3Q40 -4 32 21C20 47 7 38 2 3Z" />
                </g>
              ))}
              <path d="M0 -9Q0 -24 10 -33M1 3L43 -30M2 4L20 34" />
              <circle cx="10" cy="-33" r="2" fill={ink} />
              <circle cx="27" cy="-14" r="6" fill={accent} />
              <circle cx="20" cy="18" r="4" fill={ink} />
            </g>
          ))}
          <ellipse cx="50" cy="52" rx="3" ry="19" fill={ink} />
        </g>
      )
    case 'botany':
      return (
        <g transform="rotate(32 50 47)">
          <path d="M50 79Q-8 52 50 2Q108 52 50 79Z" strokeWidth="1.7" />
          {repeat(15, (i) => (
            <g transform={`translate(50 ${19 + i * 4})`}>
              {[-1, 1].map((side) => (
                <path
                  key={side}
                  transform={`scale(${side} 1)`}
                  d={`M0 0Q9 -4 ${leafWidth(6 + i * 4)} -13`}
                />
              ))}
            </g>
          ))}
          <path d="M50 93V6" strokeWidth="2" />
          <circle cx="50" cy="49" r="8" fill={accent} />
        </g>
      )
    case 'ai':
      return (
        <g>
          {[3, 5, 4, 2].map((n, i, counts) => (
            <g key={i}>
              {repeat(n, (j) => (
                <g>
                  {repeat(counts[i + 1] ?? 0, (k) => (
                    <line
                      x1={10 + i * 27}
                      y1={47 + (j - (n - 1) / 2) * 19}
                      x2={37 + i * 27}
                      y2={47 + (k - (counts[i + 1] - 1) / 2) * 19}
                    />
                  ))}
                </g>
              ))}
            </g>
          ))}
          {[3, 5, 4, 2].map((n, i) => (
            <g key={i}>
              {repeat(n, (j) => (
                <circle
                  cx={10 + i * 27}
                  cy={47 + (j - (n - 1) / 2) * 19}
                  r="5"
                  fill={j === Math.floor(n / 2) ? accent : paper}
                  strokeWidth="2"
                />
              ))}
            </g>
          ))}
        </g>
      )
    case 'history':
      return (
        <g>
          <path d="M4 32L50 5L96 32ZM16 28L50 10L84 28Z" strokeWidth="1.5" />
          <circle cx="50" cy="21" r="6" fill={accent} />
          {repeat(5, (i) => (
            <g transform={`translate(${18 + i * 16} 0)`}>
              <path d="M-7 38H7L5 43H-5ZM-5 72H5L7 77H-7Z" fill={ink} />
              {repeat(5, (j) => (
                <path d={`M${j * 2 - 4} 43v29`} />
              ))}
            </g>
          ))}
          {repeat(3, (i) => (
            <path
              d={`M7 ${32 + i * 3}H93M${10 - i * 3} ${78 + i * 4}H${90 + i * 3}`}
              strokeWidth="1.7"
            />
          ))}
        </g>
      )
    case 'cooking':
      return (
        <g>
          {repeat(3, (i) => (
            <path
              transform={`translate(${i * 13} 0)`}
              d="M35 30C48 19 24 16 38 4Q30 13 40 19Q46 26 35 30"
              fill={ink}
            />
          ))}
          <path d="M7 47Q50 115 93 47Z" fill={paper} />
          {repeat(9, (i) => (
            <path
              d={`M${8 + i * 3} ${47 + i * 3.8}Q50 ${73 + i * 1.8} ${92 - i * 3} ${47 + i * 3.8}`}
            />
          ))}
          <ellipse cx="50" cy="46" rx="44" ry="12" fill={paper} strokeWidth="2" />
          <ellipse cx="50" cy="47" rx="38" ry="8" fill={ink} />
          <ellipse cx="47" cy="47" rx="13" ry="7" fill={accent} />
          <path d="M34 82H66" strokeWidth="5" />
        </g>
      )
  }
}

function plate(s: string) {
  if (/neuro|brain|nerv/.test(s))
    return (
      <g transform="translate(50 46)">
        {repeat(9, (i) => (
          <g transform={`rotate(${40 * i})`}>
            {repeat(4, (j) => (
              <path
                transform={`rotate(${j * 6 - 9})`}
                d="M0 0q-7-12 0-18t0-23m0 18-6-9-3-1m11 1 5-7m-9 9-1-9"
              />
            ))}
            <circle cx="0" cy="-41" r="1.7" fill={ink} />
          </g>
        ))}
        <circle r="12" fill={ink} />
        <circle r="6" fill={paper} />
        <circle r="4" fill={accent} stroke="none" />
      </g>
    )
  if (/mathem|geometry|algebra/.test(s))
    return (
      <g>
        {repeat(21, (i) => (
          <path
            d="M50 5 95 82H5Z"
            transform={`rotate(${i * 2.8} 50 52) translate(50,52) scale(${1 - i * 0.04}) translate(-50,-52)`}
          />
        ))}
        <circle cx="50" cy="52" r="5" fill={accent} />
      </g>
    )
  if (/cinema|film/.test(s))
    return (
      <g transform="rotate(-14 50 48)">
        {repeat(3, (i) => (
          <g transform={`translate(${i * 5},${-i * 6})`}>
            <rect x="6" y="28" width="76" height="57" fill={paper} />
            {repeat(12, (k) => (
              <path d={`M${9 + k * 6} 33h4m-4 47h4`} strokeWidth="3" />
            ))}
          </g>
        ))}
        <rect x="22" y="25" width="64" height="39" fill={ink} />
        {repeat(24, (i) => (
          <path d={`M${22 + i * 2.75} 26v37`} stroke={paper} strokeWidth=".55" />
        ))}
        <path d="M47 32 68 44 47 57Z" fill={accent} />
      </g>
    )
  if (/philos|ethic|logic/.test(s))
    return (
      <g>
        {repeat(19, (i) => (
          <path
            d={`M${32 - i * 0.9} 85Q${62 - i} 71 ${33 - i} 47C${-12 + i * 0.7} -7 ${102 - i * 1.4} -9 ${81 - i * 1.4} 36L${89 - i} 48H${81 - i}L${78 - i} 62H${62 - i}V85Z`}
          />
        ))}
        <circle cx="50" cy="32" r="9" fill={accent} />
      </g>
    )
  if (/biology|genetic/.test(s))
    return (
      <g transform="rotate(30 50 47)">
        {repeat(42, (i) => {
          const dx = (21 * Math.sin(i * 0.15)).toFixed(1)
          return <path d={`M${50 - Number(dx)} ${6 + i * 2}h${2 * Number(dx)}`} strokeWidth="1.3" />
        })}
        <path d="M50 6 C122 47 -22 47 50 88 M50 6 C-22 47 122 47 50 88" strokeWidth="2" />
        <circle cx="50" cy="47" r="4" fill={accent} />
      </g>
    )
  if (/astronom|space|planet/.test(s))
    return (
      <g transform="rotate(-22 50 48)">
        <circle cx="50" cy="48" r="31" />
        {repeat(15, (i) => (
          <ellipse cx="50" cy="48" rx="31" ry={i * 2} />
        ))}
        <ellipse cx="50" cy="48" rx="49" ry="9" stroke={accent} strokeWidth="3" />
        <circle cx="90" cy="17" r="4" fill={ink} />
      </g>
    )
  if (/lingu|language/.test(s))
    return (
      <g>
        {repeat(40, (i) => {
          const h = Math.round(32 * Math.cos(i * 0.45) * Math.sin(i * 0.13))
          return (
            <path
              d={`M${10 + i * 2} ${48 - h}v${h * 2}`}
              stroke={i > 20 && i < 30 ? accent : ink}
              strokeWidth="1.6"
            />
          )
        })}
      </g>
    )
  if (/art|design/.test(s))
    return (
      <g>
        {repeat(30, (i) => (
          <rect x="19" y="16" width="62" height="62" transform={`rotate(${i * 3} 50 47)`} />
        ))}
        <circle cx="50" cy="47" r="16" fill={accent} />
      </g>
    )
  if (/physics|gravity|vacuum/.test(s))
    return (
      <g>
        {repeat(14, (i) => (
          <ellipse cx="50" cy="47" rx="44" ry="14" transform={`rotate(${i * 13} 50 47)`} />
        ))}
        <circle cx="50" cy="47" r="9" fill={accent} />
        <circle cx="91" cy="42" r="4" fill={ink} />
      </g>
    )
  return (
    <g>
      {repeat(23, (i) => (
        <ellipse cx="50" cy="47" rx={i * 1.75} ry="38" transform={`rotate(${i * 5} 50 47)`} />
      ))}
      <circle cx="50" cy="47" r="4" fill={accent} />
    </g>
  )
}
export function Engraving({ subject, topic }: { subject: string; topic?: string }) {
  const kind = motif(subject) ?? (topic ? motif(topic) : undefined)
  return (
    <svg
      className="engraving"
      data-motif={kind}
      viewBox="0 0 100 94"
      fill="none"
      stroke="currentColor"
      strokeWidth=".9"
      aria-hidden="true"
    >
      {engraving(kind) ?? plate(subject.toLowerCase())}
    </svg>
  )
}
